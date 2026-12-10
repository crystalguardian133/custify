<?php

namespace App\Services;

use App\Models\Setting;
use App\Models\User;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class SpotifyService
{
    private const API_BASE = 'https://api.spotify.com/v1';

    private const AUTH_BASE = 'https://accounts.spotify.com';

    /**
     * @return array<int, string>
     */
    public function scopes(): array
    {
        return [
            'user-read-email',
            'user-read-private',
            'user-read-playback-state',
            'user-modify-playback-state',
            'user-read-currently-playing',
            'user-read-recently-played',
            'playlist-read-private',
            'playlist-read-collaborative',
            'user-library-read',
            'user-top-read',
            'user-follow-read',
            'streaming',
        ];
    }

    public function authorizeUrl(string $state, string $codeChallenge): string
    {
        $query = http_build_query([
            'client_id' => $this->clientId(),
            'response_type' => 'code',
            'redirect_uri' => $this->redirectUri(),
            'scope' => implode(' ', $this->scopes()),
            'state' => $state,
            'code_challenge_method' => 'S256',
            'code_challenge' => $codeChallenge,
            'show_dialog' => 'true',
        ]);

        return self::AUTH_BASE.'/authorize?'.$query;
    }

    /**
     * @return array<string, mixed>
     */
    public function exchangeCode(string $code, string $codeVerifier, ?string $redirectUri = null): array
    {
        $response = Http::asForm()->post(self::AUTH_BASE.'/api/token', [
            'client_id' => $this->clientId(),
            'grant_type' => 'authorization_code',
            'code' => $code,
            'redirect_uri' => $redirectUri !== null && $redirectUri !== '' ? $redirectUri : $this->redirectUri(),
            'code_verifier' => $codeVerifier,
        ]);

        return $this->parseTokenResponse($response);
    }

    /**
     * @return array<string, mixed>
     */
    public function refreshToken(User $user): array
    {
        $refreshToken = $user->spotify_refresh_token;

        if (! is_string($refreshToken) || $refreshToken === '') {
            throw new RuntimeException('Missing Spotify refresh token.');
        }

        $response = Http::asForm()->post(self::AUTH_BASE.'/api/token', [
            'client_id' => $this->clientId(),
            'grant_type' => 'refresh_token',
            'refresh_token' => $refreshToken,
        ]);

        $data = $this->parseTokenResponse($response);

        $user->forceFill([
            'spotify_access_token' => $data['access_token'] ?? $user->spotify_access_token,
            'spotify_refresh_token' => $data['refresh_token'] ?? $user->spotify_refresh_token,
            'spotify_token_expires_at' => now()->addSeconds((int) ($data['expires_in'] ?? 3600) - 30),
            'spotify_scope' => $data['scope'] ?? $user->spotify_scope,
        ])->save();

        return $data;
    }

    /**
     * @return array<string, mixed>
     */
    public function getProfile(string $accessToken): array
    {
        $response = Http::withToken($accessToken)
            ->acceptJson()
            ->get(self::API_BASE.'/me');

        if ($response->failed()) {
            throw new RuntimeException('Failed to fetch Spotify profile: '.$response->body());
        }

        /** @var array<string, mixed> $json */
        $json = $response->json() ?? [];

        return $json;
    }

    /**
     * @param  array<string, mixed>  $query
     * @return array<string, mixed>
     */
    public function apiGet(User $user, string $path, array $query = [], array $options = []): array
    {
        $this->assertNotBlocked($user);
        $cacheTtl = (int) ($options['cache_ttl'] ?? 0);
        $cacheKey = $this->responseCacheKey($user, $path, $query);
        $budgetPriority = (string) ($options['priority'] ?? 'low'); // low|high

        if ($cacheTtl > 0) {
            $cached = Cache::get($cacheKey);
            if (is_array($cached)) {
                return $cached;
            }
        }

        if ($budgetPriority !== 'high' && ! $this->budgetAllows($user->id, false)) {
            $stale = Cache::get($cacheKey.':stale');
            if (is_array($stale)) {
                return $stale;
            }
            throw new RuntimeException('Spotify request budget reached locally; please retry shortly.');
        }

        $singleFlightKey = 'spotify:singleflight:'.sha1($user->id.'|'.$path.'|'.json_encode($query));
        $lock = Cache::lock($singleFlightKey, 10);

        if ($cacheTtl > 0) {
            $acquired = $lock->get();
            if (! $acquired) {
                // another identical request is in flight; wait briefly for cache
                for ($i = 0; $i < 10; $i++) {
                    usleep(100000);
                    $cached = Cache::get($cacheKey);
                    if (is_array($cached)) {
                        return $cached;
                    }
                }
                // fall through to try once more without waiting forever
            }
        } else {
            $lock = null;
        }

        try {
            $this->assertNotBlocked($user);
            $etagKey = $cacheKey.':etag';
            $etag = $cacheTtl > 0 ? Cache::get($etagKey) : null;
            $request = $this->request($user);
            if (is_string($etag) && $etag !== '') {
                $request = $request->withHeaders(['If-None-Match' => $etag]);
            }
            $this->recordCall($user->id, $path);
            $started = microtime(true);
            $response = $request->get(self::API_BASE.$path, $query);
            $this->logCall('GET', $path, $response->status(), $started);

            if ($response->status() === 304) {
                $cached = Cache::get($cacheKey);
                if (is_array($cached)) {
                    return $cached;
                }
            }

            $parsed = $this->parseApiResponse($response, $user);
            if ($cacheTtl > 0) {
                Cache::put($cacheKey, $parsed, $cacheTtl);
                Cache::put($cacheKey.':stale', $parsed, max($cacheTtl, 300));
                $respEtag = $response->header('ETag');
                if (is_string($respEtag) && $respEtag !== '') {
                    Cache::put($etagKey, $respEtag, $cacheTtl);
                }
            }

            return $parsed;
        } finally {
            try {
                $lock?->release();
            } catch (\Throwable $e) { /* ignore */
            }
        }
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function apiPut(User $user, string $path, array $payload = [], array $query = []): array
    {
        $this->assertNotBlocked($user);
        $this->recordCall($user->id, $path);
        $started = microtime(true);
        $request = $this->request($user)->withQueryParameters($query);
        $response = $payload === []
            ? $request->send('PUT', self::API_BASE.$path)
            : $request->put(self::API_BASE.$path, $payload);
        $this->logCall('PUT', $path, $response->status(), $started);

        return $this->parseApiResponse($response, $user);
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function apiPost(User $user, string $path, array $payload = [], array $query = []): array
    {
        $this->assertNotBlocked($user);
        $this->recordCall($user->id, $path);
        $started = microtime(true);
        $request = $this->request($user)->withQueryParameters($query);
        $response = $payload === []
            ? $request->send('POST', self::API_BASE.$path)
            : $request->post(self::API_BASE.$path, $payload);
        $this->logCall('POST', $path, $response->status(), $started);

        return $this->parseApiResponse($response, $user);
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function apiDelete(User $user, string $path, array $payload = [], array $query = []): array
    {
        $this->assertNotBlocked($user);
        $this->recordCall($user->id, $path);
        $started = microtime(true);
        $request = $this->request($user)->withQueryParameters($query);
        $response = $payload === []
            ? $request->send('DELETE', self::API_BASE.$path)
            : $request->withBody(json_encode($payload), 'application/json')->send('DELETE', self::API_BASE.$path);
        $this->logCall('DELETE', $path, $response->status(), $started);

        return $this->parseApiResponse($response, $user);
    }

    public function getValidAccessToken(User $user): string
    {
        $this->ensureFreshToken($user);
        $user->refresh();
        $token = $user->spotify_access_token;
        if (! is_string($token) || $token === '') {
            throw new RuntimeException('Missing Spotify access token.');
        }

        return $token;
    }

    public function accessTokenForPlayback(User $user): string
    {
        return $this->getValidAccessToken($user);
    }

    private function request(User $user): PendingRequest
    {
        $this->ensureFreshToken($user);

        $token = $user->spotify_access_token;
        if (! is_string($token) || $token === '') {
            throw new RuntimeException('Missing Spotify access token.');
        }

        return Http::withToken($token)
            ->acceptJson()
            ->timeout(15);
    }

    private function ensureFreshToken(User $user): void
    {
        $token = $user->spotify_access_token;
        $expiresAt = $user->spotify_token_expires_at;

        if (is_string($token) && $token !== '' && $expiresAt !== null && $expiresAt->isFuture()) {
            return;
        }

        $this->refreshToken($user->fresh() ?? $user);
        $user->refresh();
    }

    /**
     * @return array<string, mixed>
     */
    private function parseTokenResponse(Response $response): array
    {
        if ($response->failed()) {
            $body = $response->body();
            $error = $response->json('error');
            $description = $response->json('error_description');
            $detail = is_string($description) && $description !== ''
                ? $description
                : (is_string($error) && $error !== '' ? $error : $body);

            throw new RuntimeException('Spotify token request failed: '.$detail);
        }

        /** @var array<string, mixed> $json */
        $json = $response->json() ?? [];

        return $json;
    }

    /**
     * @return array<string, mixed>
     */
    private function parseApiResponse(Response $response, ?User $user = null): array
    {
        if ($response->status() === 204) {
            return [];
        }

        if ($response->failed()) {
            $json = $response->json();
            $reason = is_array($json) ? data_get($json, 'error.reason') : null;
            $reason = is_string($reason) && $reason !== '' ? $reason : null;
            $message = is_array($json) ? data_get($json, 'error.message') : null;
            $message = is_string($message) && $message !== '' ? $message : trim((string) $response->body());
            $url = (string) $response->effectiveUri();

            Log::warning('spotify.api_error', [
                'url' => $url,
                'status' => $response->status(),
                'reason' => $reason,
                'message' => $message,
                'body' => is_array($json) ? $json : mb_substr((string) $response->body(), 0, 500),
                'user_id' => $user?->id,
            ]);

            if ($response->status() === 429) {
                $retryAfter = (int) ($response->header('Retry-After') ?: 60);
                $retryAfter = max(1, $retryAfter);
                if ($user) {
                    $this->storeBlock($user->id, $retryAfter, 'spotify_429');
                }
                throw new SpotifyRateLimitedException($retryAfter);
            }

            if ($response->status() === 404 && $reason === 'NO_ACTIVE_DEVICE') {
                $message = 'No active Spotify device found. Open Spotify on another device, or wait for this web player to connect, then try again.';
            } elseif ($response->status() === 403 && $reason === 'PREMIUM_REQUIRED') {
                $message = 'Spotify Premium is required for playback control.';
            }

            throw new SpotifyApiException(
                status: $response->status(),
                spotifyMessage: $message,
                reason: $reason,
                url: $url,
                message: 'Spotify API error: '.$message,
            );
        }

        /** @var array<string, mixed>|list<mixed>|null $json */
        $json = $response->json();

        if (is_array($json)) {
            /** @var array<string, mixed> $json */
            return $json;
        }

        return ['ok' => true];
    }

    public function configuredClientId(): ?string
    {
        $value = Setting::get('spotify_client_id');

        if (! is_string($value) || $value === '') {
            $value = config('services.spotify.client_id');
        }

        if (! is_string($value)) {
            return null;
        }

        $value = trim($value);
        $value = trim($value, " \t\n\r\0\x0B\"'");

        return $value !== '' ? $value : null;
    }

    private function clientId(): string
    {
        $value = $this->configuredClientId();

        if (! is_string($value) || $value === '') {
            throw new RuntimeException('Spotify client ID is not configured.');
        }

        return $value;
    }

    public function redirectUri(): string
    {
        $configured = config('services.spotify.redirect_uri');
        if (is_string($configured) && $configured !== '') {
            return rtrim($configured, '/');
        }

        $stored = Setting::get('spotify_redirect_uri');
        if (is_string($stored) && $stored !== '') {
            return rtrim($stored, '/');
        }

        return $this->detectRedirectUri();
    }

    public function detectRedirectUri(): string
    {
        $request = request();
        if ($request !== null) {
            $forwardedHost = $request->header('X-Forwarded-Host');
            $host = is_string($forwardedHost) && $forwardedHost !== ''
                ? trim(explode(',', $forwardedHost)[0])
                : $request->getHost();

            $forwardedProto = $request->header('X-Forwarded-Proto');
            $proto = is_string($forwardedProto) && $forwardedProto !== ''
                ? trim(explode(',', $forwardedProto)[0])
                : $request->getScheme();

            if ($host !== '') {
                return rtrim($proto.'://'.$host.'/auth/spotify/callback', '/');
            }
        }

        return rtrim(url('/auth/spotify/callback'), '/');
    }

    public function isBlocked(int $userId): bool
    {
        return $this->blockUntil($userId) !== null;
    }

    public function blockUntil(int $userId): ?int
    {
        $cacheKey = $this->blockCacheKey($userId);
        $until = Cache::get($cacheKey);
        if (is_numeric($until) && (int) $until > time()) {
            return (int) $until;
        }

        try {
            $row = DB::table('spotify_blocks')->where('user_id', $userId)->first();
            if ($row && isset($row->blocked_until)) {
                $ts = strtotime((string) $row->blocked_until);
                if ($ts !== false && $ts > time()) {
                    Cache::put($cacheKey, $ts, max(1, $ts - time()));

                    return $ts;
                }
            }
        } catch (\Throwable $e) {
            // table may not exist during migrations; ignore
        }

        return null;
    }

    public function storeBlock(int $userId, int $retryAfterSeconds, string $reason = 'spotify_429'): void
    {
        $retryAfterSeconds = max(1, $retryAfterSeconds);
        $until = time() + $retryAfterSeconds;
        Cache::put($this->blockCacheKey($userId), $until, $retryAfterSeconds + 60);
        try {
            DB::table('spotify_blocks')->updateOrInsert(
                ['user_id' => $userId],
                [
                    'blocked_until' => date('Y-m-d H:i:s', $until),
                    'retry_after_seconds' => $retryAfterSeconds,
                    'reason' => $reason,
                    'updated_at' => now(),
                    'created_at' => now(),
                ],
            );
        } catch (\Throwable $e) {
            // ignore persistence failure; cache block still active
        }
    }

    public function clearBlock(int $userId): void
    {
        Cache::forget($this->blockCacheKey($userId));
        try {
            DB::table('spotify_blocks')->where('user_id', $userId)->delete();
        } catch (\Throwable $e) {
            // ignore
        }
    }

    public function assertNotBlocked(User $user): void
    {
        $until = $this->blockUntil((int) $user->id);
        if ($until !== null) {
            $retryAfter = max(1, $until - time());
            throw new SpotifyRateLimitedException($retryAfter);
        }
    }

    public function budgetAllows(int $userId, bool $highPriority): bool
    {
        return true;
    }

    public function recordCall(int $userId, string $path): void
    {
        $window = intdiv(time(), 30);
        $key = 'spotify:budget:'.$userId.':'.$window;
        if (! Cache::has($key)) {
            Cache::put($key, 1, 40);
        } else {
            try {
                Cache::increment($key);
            } catch (\Throwable $e) {
                Cache::put($key, ((int) Cache::get($key, 0)) + 1, 40);
            }
        }
        $count = (int) Cache::get($key, 0);
        $limit = max(1, (int) config('spotify.budget_30s', 12));
        if ($count >= $limit) {
            Log::warning('Spotify budget hit', ['user_id' => $userId, 'count' => $count, 'limit' => $limit, 'path' => $path]);
        }
        $debugKey = 'spotify:usage:'.$userId;
        $events = Cache::get($debugKey, []);
        if (! is_array($events)) {
            $events = [];
        }
        $events[] = ['t' => microtime(true), 'path' => $path];
        $cutoff = microtime(true) - 1800;
        $events = array_values(array_filter($events, fn ($e) => is_array($e) && (($e['t'] ?? 0) >= $cutoff)));
        Cache::put($debugKey, $events, 1900);
    }

    public function usageSummary(int $userId): array
    {
        $events = Cache::get('spotify:usage:'.$userId, []);
        if (! is_array($events)) {
            $events = [];
        }
        $now = microtime(true);
        $count = fn (int $sec) => count(array_filter($events, fn ($e) => is_array($e) && (($e['t'] ?? 0) >= ($now - $sec))));
        $byEndpoint = [];
        foreach ($events as $e) {
            if (! is_array($e)) {
                continue;
            }
            $p = (string) ($e['path'] ?? 'unknown');
            $byEndpoint[$p] = ($byEndpoint[$p] ?? 0) + 1;
        }

        return [
            'last_1m' => $count(60),
            'last_5m' => $count(300),
            'last_30m' => $count(1800),
            'active_block_until' => $this->blockUntil($userId),
            'by_endpoint_30m' => $byEndpoint,
        ];
    }

    private function responseCacheKey(User $user, string $path, array $query): string
    {
        return 'spotify:resp:'.$user->id.':'.sha1($path.'|'.json_encode($query));
    }

    private function blockCacheKey(int $userId): string
    {
        return 'spotify:block:'.$userId;
    }

    private function logCall(string $method, string $path, int $status, float $started): void
    {
        Log::debug('Spotify API call', [
            'method' => $method,
            'path' => $path,
            'status' => $status,
            'latency_ms' => (int) ((microtime(true) - $started) * 1000),
        ]);
    }
}
