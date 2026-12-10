<?php

namespace App\Http\Controllers;

use App\Events\PlaybackStateChanged;
use App\Services\SpotifyApiException;
use App\Services\SpotifyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class SpotifyController extends Controller
{
    public function premiumRequired(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if (! $user) {
            return redirect()->route('home');
        }

        if ($user->spotify_product === 'premium') {
            return redirect()->route('dashboard');
        }

        return Inertia::render('spotify/premium-required', [
            'spotify' => [
                'product' => $user->spotify_product,
                'displayName' => $user->name,
            ],
        ]);
    }

    public function dashboard(Request $request, SpotifyService $spotify): Response|RedirectResponse
    {
        $user = $request->user();

        if ($user && $user->spotify_product !== 'premium') {
            return redirect()->route('premium.required');
        }

        $profile = null;
        $playback = null;
        $devices = [];
        $playlists = [];
        $topTracks = [];
        $recentlyPlayed = [];
        $error = null;

        if ($user && $user->spotify_access_token) {
            $errors = [];
            $load = function (string $label, callable $fn) use (&$errors) {
                try {
                    return $fn();
                } catch (Throwable $e) {
                    report($e);
                    $errors[] = $label.': '.$e->getMessage();

                    return null;
                }
            };

            $profile = $load('profile', fn () => $spotify->apiGet($user, '/me', [], ['cache_ttl' => 600, 'priority' => 'low']));
            $playbackResponse = $load('playback', fn () => $spotify->apiGet($user, '/me/player', [], ['cache_ttl' => 0, 'priority' => 'high']));
            $playback = is_array($playbackResponse) && $playbackResponse !== [] ? $playbackResponse : null;
            $devicesResponse = $load('devices', fn () => $spotify->apiGet($user, '/me/player/devices', [], ['cache_ttl' => 0, 'priority' => 'high']));
            $devices = is_array($devicesResponse) ? ($devicesResponse['devices'] ?? []) : [];
            $playlists = $load('playlists', fn () => $spotify->apiGet($user, '/me/playlists', ['limit' => 12], ['cache_ttl' => 300, 'priority' => 'low'])) ?? [];
            $topTracks = $load('top tracks', fn () => $spotify->apiGet($user, '/me/top/tracks', ['limit' => 10, 'time_range' => 'short_term'], ['cache_ttl' => 300, 'priority' => 'low'])) ?? [];
            $recentlyPlayed = $load('recently played', fn () => $spotify->apiGet($user, '/me/player/recently-played', ['limit' => 10], ['cache_ttl' => 60, 'priority' => 'low'])) ?? [];

            if ($errors !== []) {
                $joined = implode(' | ', array_unique($errors));
                if (str_contains(strtolower($joined), 'insufficient client scope')) {
                    $error = 'Spotify permissions are missing for this login. Reconnect Spotify to grant the updated permissions.';
                } else {
                    $error = 'Some Spotify data could not load: '.$joined;
                }
            }
        }

        return Inertia::render('dashboard', [
            'spotify' => [
                'connected' => (bool) ($user?->spotify_access_token),
                'is_premium' => ($user?->spotify_product === 'premium'),
                'profile' => $profile,
                'playback' => $playback,
                'devices' => $devices,
                'playlists' => $playlists['items'] ?? [],
                'topTracks' => $topTracks['items'] ?? [],
                'recentlyPlayed' => $recentlyPlayed['items'] ?? [],
                'error' => $error,
            ],
            'appearance' => SettingsController::resolved(is_array($user?->preferences) ? $user->preferences : null),
        ]);
    }

    public function state(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        if ($user->spotify_product !== 'premium') {
            return response()->json(['message' => 'Spotify Premium is required.'], 403);
        }

        try {
            $playback = $spotify->apiGet($user, '/me/player');
            $devices = $spotify->apiGet($user, '/me/player/devices');

            return response()->json([
                'playback' => $playback === [] ? null : $playback,
                'devices' => $devices['devices'] ?? [],
            ]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function devices(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        if ($user->spotify_product !== 'premium') {
            return response()->json(['message' => 'Spotify Premium is required.'], 403);
        }

        try {
            $devices = $spotify->apiGet($user, '/me/player/devices');

            return response()->json(['devices' => $devices['devices'] ?? []]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function token(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        if ($user->spotify_product !== 'premium') {
            return response()->json(['message' => 'Spotify Premium is required.'], 403);
        }

        try {
            return response()->json([
                'access_token' => $spotify->accessTokenForPlayback($user),
            ]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function search(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $data = $request->validate([
            'q' => ['required', 'string', 'max:100'],
        ]);

        try {
            $result = $spotify->apiGet($user, '/search', [
                'q' => $data['q'],
                'type' => 'track,artist,album,playlist',
                'limit' => 8,
            ], ['cache_ttl' => 60, 'priority' => 'low']);

            return response()->json($result);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function play(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        if ($user->spotify_product !== 'premium') {
            return response()->json(['message' => 'Spotify Premium is required for playback control.'], 403);
        }

        $data = $request->validate([
            'uri' => ['nullable', 'string'],
            'uris' => ['nullable', 'array'],
            'uris.*' => ['string'],
            'context_uri' => ['nullable', 'string'],
            'offset' => ['nullable', 'array'],
            'offset.uri' => ['nullable', 'string'],
            'offset.position' => ['nullable', 'integer', 'min:0'],
            'position_ms' => ['nullable', 'integer', 'min:0'],
            'device_id' => ['nullable', 'string'],
        ]);

        $payload = [];
        if (is_string($data['context_uri'] ?? null) && $data['context_uri'] !== '') {
            $payload['context_uri'] = $data['context_uri'];
        } elseif (is_array($data['uris'] ?? null) && $data['uris'] !== []) {
            $payload['uris'] = array_values($data['uris']);
        } elseif (is_string($data['uri'] ?? null) && $data['uri'] !== '') {
            $payload['uris'] = [$data['uri']];
        }

        if (isset($data['offset']) && is_array($data['offset'])) {
            $offset = [];
            if (is_string($data['offset']['uri'] ?? null) && $data['offset']['uri'] !== '') {
                $offset['uri'] = $data['offset']['uri'];
            } elseif (isset($data['offset']['position'])) {
                $offset['position'] = (int) $data['offset']['position'];
            }
            if ($offset !== []) {
                $payload['offset'] = $offset;
            }
        }

        if (isset($data['position_ms'])) {
            $payload['position_ms'] = (int) $data['position_ms'];
        }

        $query = [];
        if (is_string($data['device_id'] ?? null) && $data['device_id'] !== '') {
            $query['device_id'] = $data['device_id'];
        }

        try {
            $spotify->apiPut($user, '/me/player/play', $payload, $query);

            return response()->json(['ok' => true]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function pause(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        if ($user->spotify_product !== 'premium') {
            return response()->json(['message' => 'Spotify Premium is required for playback control.'], 403);
        }

        $data = $request->validate([
            'device_id' => ['nullable', 'string'],
        ]);

        $query = [];
        if (is_string($data['device_id'] ?? null) && $data['device_id'] !== '') {
            $query['device_id'] = $data['device_id'];
        }

        try {
            $spotify->apiPut($user, '/me/player/pause', [], $query);

            return response()->json(['ok' => true]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function next(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        if ($user->spotify_product !== 'premium') {
            return response()->json(['message' => 'Spotify Premium is required for playback control.'], 403);
        }

        $data = $request->validate([
            'device_id' => ['nullable', 'string'],
        ]);

        $query = [];
        if (is_string($data['device_id'] ?? null) && $data['device_id'] !== '') {
            $query['device_id'] = $data['device_id'];
        }

        try {
            $spotify->apiPost($user, '/me/player/next', [], $query);

            return response()->json(['ok' => true]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function previous(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        if ($user->spotify_product !== 'premium') {
            return response()->json(['message' => 'Spotify Premium is required for playback control.'], 403);
        }

        $data = $request->validate([
            'device_id' => ['nullable', 'string'],
        ]);

        $query = [];
        if (is_string($data['device_id'] ?? null) && $data['device_id'] !== '') {
            $query['device_id'] = $data['device_id'];
        }

        try {
            $spotify->apiPost($user, '/me/player/previous', [], $query);

            return response()->json(['ok' => true]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function transfer(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        if ($user->spotify_product !== 'premium') {
            return response()->json(['message' => 'Spotify Premium is required for playback control.'], 403);
        }

        $data = $request->validate([
            'device_id' => ['required', 'string'],
            'play' => ['nullable', 'boolean'],
        ]);

        try {
            $spotify->apiPut($user, '/me/player', [
                'device_ids' => [$data['device_id']],
                'play' => (bool) ($data['play'] ?? true),
            ]);

            return response()->json(['ok' => true]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function volume(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        if ($user->spotify_product !== 'premium') {
            return response()->json(['message' => 'Spotify Premium is required for playback control.'], 403);
        }

        $data = $request->validate([
            'volume_percent' => ['required', 'integer', 'min:0', 'max:100'],
            'device_id' => ['nullable', 'string'],
        ]);

        $query = ['volume_percent' => (int) $data['volume_percent']];
        if (is_string($data['device_id'] ?? null) && $data['device_id'] !== '') {
            $query['device_id'] = $data['device_id'];
        }

        try {
            $spotify->apiPut($user, '/me/player/volume', [], $query);

            return response()->json(['ok' => true]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function seek(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        if ($user->spotify_product !== 'premium') {
            return response()->json(['message' => 'Spotify Premium is required for playback control.'], 403);
        }

        $data = $request->validate([
            'position_ms' => ['required', 'integer', 'min:0'],
            'device_id' => ['nullable', 'string'],
        ]);

        $query = ['position_ms' => (int) $data['position_ms']];
        if (is_string($data['device_id'] ?? null) && $data['device_id'] !== '') {
            $query['device_id'] = $data['device_id'];
        }

        try {
            $spotify->apiPut($user, '/me/player/seek', [], $query);

            return response()->json(['ok' => true]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function shuffle(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        if ($user->spotify_product !== 'premium') {
            return response()->json(['message' => 'Spotify Premium is required for playback control.'], 403);
        }

        $data = $request->validate([
            'state' => ['required', 'boolean'],
            'device_id' => ['nullable', 'string'],
        ]);

        $query = ['state' => $data['state'] ? 'true' : 'false'];
        if (is_string($data['device_id'] ?? null) && $data['device_id'] !== '') {
            $query['device_id'] = $data['device_id'];
        }

        try {
            $spotify->apiPut($user, '/me/player/shuffle', [], $query);

            return response()->json(['ok' => true]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function repeat(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        if ($user->spotify_product !== 'premium') {
            return response()->json(['message' => 'Spotify Premium is required for playback control.'], 403);
        }

        $data = $request->validate([
            'state' => ['required', 'string', 'in:track,context,off'],
            'device_id' => ['nullable', 'string'],
        ]);

        $query = ['state' => $data['state']];
        if (is_string($data['device_id'] ?? null) && $data['device_id'] !== '') {
            $query['device_id'] = $data['device_id'];
        }

        try {
            $spotify->apiPut($user, '/me/player/repeat', [], $query);

            return response()->json(['ok' => true]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function queue(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        if ($user->spotify_product !== 'premium') {
            return response()->json(['message' => 'Spotify Premium is required.'], 403);
        }

        try {
            $queue = $spotify->apiGet($user, '/me/player/queue');

            return response()->json($queue);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function addToQueue(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        if ($user->spotify_product !== 'premium') {
            return response()->json(['message' => 'Spotify Premium is required for playback control.'], 403);
        }

        $data = $request->validate([
            'uri' => ['required', 'string'],
            'device_id' => ['nullable', 'string'],
        ]);

        $query = ['uri' => $data['uri']];
        if (is_string($data['device_id'] ?? null) && $data['device_id'] !== '') {
            $query['device_id'] = $data['device_id'];
        }

        try {
            $spotify->apiPost($user, '/me/player/queue', [], $query);
            // Force a refresh soon (coalesced by poller/clients) and nudge queue subscribers.
            Cache::put('spotify:force_refresh:'.$user->id, true, 10);

            return response()->json(['ok' => true]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function heartbeat(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        $ttl = max(10, (int) config('spotify.heartbeat_ttl', 30));
        Cache::put('spotify:heartbeat:'.$user->id, time(), $ttl);
        $blockedUntil = app(SpotifyService::class)->blockUntil((int) $user->id);

        return response()->json(['ok' => true, 'blocked_until' => $blockedUntil]);
    }

    public function subscribe(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        $data = $request->validate([
            'topics' => ['required', 'array'],
            'topics.*' => ['string', 'in:devices,queue'],
        ]);
        $topics = array_values(array_unique($data['topics']));
        Cache::put('spotify:subs:'.$user->id, $topics, 120);
        Cache::put('spotify:force_refresh:'.$user->id, true, 10);

        return response()->json(['ok' => true, 'topics' => $topics]);
    }

    public function unsubscribe(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        Cache::forget('spotify:subs:'.$user->id);

        return response()->json(['ok' => true]);
    }

    public function sdkState(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        $data = $request->validate([
            'track_id' => ['nullable', 'string', 'max:200'],
            'is_playing' => ['required', 'boolean'],
            'position' => ['nullable', 'integer', 'min:0'],
            'duration' => ['nullable', 'integer', 'min:0'],
            'timestamp' => ['nullable', 'integer', 'min:0'],
            'shuffle' => ['nullable', 'boolean'],
            'repeat' => ['nullable', 'string', 'max:20'],
            'context_uri' => ['nullable', 'string', 'max:200'],
            'device_id' => ['nullable', 'string', 'max:200'],
            'device_name' => ['nullable', 'string', 'max:200'],
        ]);

        $last = Cache::get('spotify:sdk_relay:last:'.$user->id);
        $now = time();
        if (is_array($last) && isset($last['ts']) && is_numeric($last['ts']) && ($now - (int) $last['ts']) < 1) {
            // at most once per second
            $sameTrack = (($last['track_id'] ?? null) === ($data['track_id'] ?? null));
            $samePlay = (($last['is_playing'] ?? null) === ($data['is_playing'] ?? null));
            if ($sameTrack && $samePlay) {
                return response()->json(['ok' => true, 'ignored' => true]);
            }
        }

        $payload = $data + ['ts' => $now];
        Cache::put('spotify:sdk_relay:'.$user->id, $payload, max(5, (int) config('spotify.sdk_relay_ttl', 20)));
        Cache::put('spotify:sdk_relay:last:'.$user->id, $payload, 30);

        // Also keep a lightweight "last state" so poller can back off.
        Cache::put('spotify:last_state:'.$user->id, [
            'is_playing' => (bool) $data['is_playing'],
            'progress_ms' => (int) ($data['position'] ?? 0),
            'duration_ms' => (int) ($data['duration'] ?? 0),
            'track_id' => $data['track_id'] ?? null,
            'ts' => (int) (microtime(true) * 1000),
        ], 120);

        // Relay as playback.state for other clients.
        $state = [
            'is_playing' => (bool) $data['is_playing'],
            'progress_ms' => (int) ($data['position'] ?? 0),
            'timestamp' => (int) ($data['timestamp'] ?? (int) (microtime(true) * 1000)),
            'device' => [
                'id' => $data['device_id'] ?? null,
                'name' => $data['device_name'] ?? 'This web player',
                'is_active' => true,
                'type' => 'Computer',
            ],
            'item' => isset($data['track_id']) ? [
                'id' => $data['track_id'],
                'duration_ms' => (int) ($data['duration'] ?? 0),
                'uri' => isset($data['track_id']) ? 'spotify:track:'.$data['track_id'] : null,
            ] : null,
            'context' => isset($data['context_uri']) ? ['uri' => $data['context_uri']] : null,
            'repeat_state' => $data['repeat'] ?? 'off',
            'shuffle_state' => (bool) ($data['shuffle'] ?? false),
        ];
        event(new PlaybackStateChanged((int) $user->id, $state, (int) (microtime(true) * 1000)));

        return response()->json(['ok' => true]);
    }

    public function collection(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $data = $request->validate([
            'type' => ['required', 'string', 'in:playlist,album,liked'],
            'id' => ['nullable', 'string', 'max:120'],
        ]);
        $type = $data['type'];
        $id = $data['id'] ?? null;
        if ($type !== 'liked' && ! $id) {
            return response()->json(['message' => 'Missing id.'], 422);
        }

        try {
            if ($type === 'liked') {
                $profile = $spotify->apiGet($user, '/me');
                $tracks = $spotify->apiGet($user, '/me/tracks', ['limit' => 1, 'offset' => 0, 'fields' => 'total,limit,offset']);

                return response()->json([
                    'type' => 'liked',
                    'id' => 'liked',
                    'name' => 'Liked Songs',
                    'description' => null,
                    'images' => [],
                    'owner' => ['display_name' => $profile['display_name'] ?? 'You', 'id' => $profile['id'] ?? null],
                    'public' => false,
                    'collaborative' => false,
                    'followers' => null,
                    'tracks' => ['total' => $tracks['total'] ?? 0],
                    'uri' => null,
                    'external_urls' => [],
                ]);
            }

            if ($type === 'playlist') {
                $playlist = $spotify->apiGet($user, '/playlists/'.rawurlencode((string) $id), [
                    'fields' => 'id,name,description,images,owner(id,display_name),public,collaborative,followers(total),items(total),tracks(total),uri,external_urls,snapshot_id,type',
                ]);
                $playlist['type'] = 'playlist';
                if (! isset($playlist['items']) && isset($playlist['tracks']) && is_array($playlist['tracks'])) {
                    $playlist['items'] = $playlist['tracks'];
                }
                if (isset($playlist['items']) && is_array($playlist['items']) && ! isset($playlist['tracks'])) {
                    $playlist['tracks'] = $playlist['items'];
                }

                return response()->json($playlist);
            }

            $album = $spotify->apiGet($user, '/albums/'.rawurlencode((string) $id), []);
            $album['type'] = 'album';

            return response()->json($album);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function collectionTracks(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        $data = $request->validate([
            'type' => ['required', 'string', 'in:playlist,album,liked'],
            'id' => ['nullable', 'string', 'max:120'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
            'offset' => ['nullable', 'integer', 'min:0'],
        ]);
        $type = $data['type'];
        $id = $data['id'] ?? null;
        $limit = (int) ($data['limit'] ?? 100);
        $offset = (int) ($data['offset'] ?? 0);
        if ($type !== 'liked' && ! $id) {
            return response()->json(['message' => 'Missing id.'], 422);
        }

        try {
            if ($type === 'liked') {
                $res = $spotify->apiGet($user, '/me/tracks', [
                    'limit' => $limit,
                    'offset' => $offset,
                ]);

                return response()->json($res);
            }
            if ($type === 'playlist') {
                $requiredScopes = ['playlist-read-private', 'playlist-read-collaborative'];
                $grantedScopes = is_string($user->spotify_scope) ? preg_split('/\s+/', trim($user->spotify_scope)) ?: [] : [];
                $missingScopes = array_values(array_diff($requiredScopes, $grantedScopes));
                if ($missingScopes !== []) {
                    return response()->json([
                        'message' => 'Spotify permissions are missing for playlist tracks. Reconnect Spotify to grant the updated permissions.',
                        'reason' => 'MISSING_SCOPES',
                        'missing_scopes' => $missingScopes,
                        'reauth_required' => true,
                    ], 403);
                }

                try {
                    $res = $spotify->apiGet($user, '/playlists/'.rawurlencode((string) $id).'/items', [
                        'limit' => $limit,
                        'offset' => $offset,
                        'fields' => 'items(added_at,item(id,name,uri,duration_ms,explicit,is_playable,is_local,artists(id,name,uri),album(id,name,images,uri),external_urls,type),track(id,name,uri,duration_ms,explicit,is_playable,is_local,artists(id,name,uri),album(id,name,images,uri),external_urls,type)),limit,next,offset,previous,total',
                    ]);
                } catch (SpotifyApiException $e) {
                    // Per Spotify Feb 2026 changes: items may only be available for the user's own playlists.
                    if ($e->status === 403 && $user->spotify_id !== null) {
                        try {
                            $playlist = $spotify->apiGet($user, '/playlists/'.rawurlencode((string) $id), [
                                'fields' => 'id,owner(id),items(total),tracks(total)',
                            ]);
                            $ownerId = is_array($playlist['owner'] ?? null) ? ($playlist['owner']['id'] ?? null) : null;
                            $isOwner = is_string($ownerId) && $ownerId !== '' && $ownerId === $user->spotify_id;
                            if (! $isOwner) {
                                return response()->json([
                                    'message' => "Tracks aren't available for this playlist.",
                                    'reason' => $e->reason ?? 'PLAYLIST_ITEMS_UNAVAILABLE',
                                    'spotify_status' => $e->status,
                                    'playlist_items_unavailable' => true,
                                ], 403);
                            }
                        } catch (Throwable $inner) {
                            // Fall through to original error response.
                        }
                    }

                    throw $e;
                }

                // Normalize Feb 2026 field rename: item -> track (keep both for frontend compatibility).
                if (isset($res['items']) && is_array($res['items'])) {
                    $res['items'] = array_map(function ($entry) {
                        if (! is_array($entry)) {
                            return $entry;
                        }
                        if (! isset($entry['track']) && isset($entry['item'])) {
                            $entry['track'] = $entry['item'];
                        }
                        if (! isset($entry['item']) && isset($entry['track'])) {
                            $entry['item'] = $entry['track'];
                        }

                        return $entry;
                    }, $res['items']);
                }

                return response()->json($res);
            }
            $res = $spotify->apiGet($user, '/albums/'.rawurlencode((string) $id).'/tracks', [
                'limit' => $limit,
                'offset' => $offset,
            ]);

            return response()->json($res);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function tracksContains(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        $ids = (string) $request->query('ids', '');
        $ids = trim($ids);
        if ($ids === '') {
            return response()->json([]);
        }
        try {
            $res = $spotify->apiGet($user, '/me/tracks/contains', ['ids' => $ids]);

            return response()->json($res);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function saveTracks(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        $data = $request->validate(['ids' => ['required', 'array', 'min:1', 'max:50'], 'ids.*' => ['string']]);
        try {
            $spotify->apiPut($user, '/me/tracks', ['ids' => array_values($data['ids'])], []);

            return response()->json(['ok' => true]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function removeTracks(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        $data = $request->validate(['ids' => ['required', 'array', 'min:1', 'max:50'], 'ids.*' => ['string']]);
        try {
            $spotify->apiDelete($user, '/me/tracks', ['ids' => array_values($data['ids'])], []);

            return response()->json(['ok' => true]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function libraryContains(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $data = $request->validate([
            'uris' => ['required', 'string', 'max:4000'],
        ]);

        try {
            $res = $spotify->apiGet($user, '/me/library/contains', [
                'uris' => $data['uris'],
            ]);

            return response()->json(is_array($res) ? $res : []);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function saveLibraryItems(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $data = $request->validate([
            'uris' => ['required', 'string', 'max:4000'],
        ]);

        try {
            $spotify->apiPut($user, '/me/library', [], [
                'uris' => $data['uris'],
            ]);

            return response()->json(['ok' => true]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function removeLibraryItems(Request $request, SpotifyService $spotify): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $data = $request->validate([
            'uris' => ['required', 'string', 'max:4000'],
        ]);

        try {
            $spotify->apiDelete($user, '/me/library', [], [
                'uris' => $data['uris'],
            ]);

            return response()->json(['ok' => true]);
        } catch (Throwable $e) {
            report($e);

            return $this->spotifyErrorResponse($e);
        }
    }

    public function debugUsage(Request $request, SpotifyService $spotify): JsonResponse
    {
        if (! app()->environment('local')) {
            abort(404);
        }
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        return response()->json($spotify->usageSummary((int) $user->id));
    }
}
