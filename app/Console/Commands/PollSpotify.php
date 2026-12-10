<?php

namespace App\Console\Commands;

use App\Events\DevicesChanged;
use App\Events\PlaybackStateChanged;
use App\Events\QueueUpdated;
use App\Events\SpotifyRateLimited;
use App\Models\User;
use App\Services\SpotifyRateLimitedException;
use App\Services\SpotifyService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Throwable;

class PollSpotify extends Command
{
    protected $signature = 'spotify:poll {--once : Poll once and exit} {--max-runtime=3600 : Seconds before exiting (supervisor restarts it)}';

    protected $description = 'Poll Spotify playback state and broadcast only changes over Reverb';

    public function handle(SpotifyService $spotify): int
    {
        $lock = Cache::lock('spotify:poll:lock', 120);
        if (! $lock->get()) {
            $this->warn('Another spotify:poll instance is running. Exiting.');

            return self::SUCCESS;
        }

        $maxRuntime = max(30, (int) $this->option('max-runtime'));
        $startedAt = time();

        try {
            do {
                $nextWake = 5;
                $users = User::query()
                    ->whereNotNull('spotify_access_token')
                    ->where('spotify_product', 'premium')
                    ->get();

                foreach ($users as $user) {
                    $userNext = $this->pollUser($spotify, $user);
                    $nextWake = min($nextWake, $userNext);
                }

                if ($this->option('once')) {
                    return self::SUCCESS;
                }

                $sleep = max(1, min(30, $nextWake));
                sleep($sleep);
            } while ((time() - $startedAt) < $maxRuntime);
        } finally {
            $lock->release();
        }

        return self::SUCCESS;
    }

    private function pollUser(SpotifyService $spotify, User $user): int
    {
        $userId = (int) $user->id;
        $playingInterval = max(3, (int) config('spotify.poll_playing_interval', 5));
        $idleInterval = max(3, (int) config('spotify.poll_idle_interval', 20));
        $heartbeatTtl = max(10, (int) config('spotify.heartbeat_ttl', 30));

        $blockedUntil = $spotify->blockUntil($userId);
        if ($blockedUntil !== null) {
            $remaining = $blockedUntil - time();

            return max(1, min($remaining, 30));
        }

        $forceKey = $this->forceKey($userId);
        $force = Cache::pull($forceKey, false) === true;

        $wantsDevices = true;
        $wantsQueue = true;

        $lastState = Cache::get($this->lastStateKey($userId));
        $isPlaying = is_array($lastState) && (bool) ($lastState['is_playing'] ?? false);
        $interval = $isPlaying ? $playingInterval : $idleInterval;
        $unchanged = (int) Cache::get($this->unchangedKey($userId), 0);

        try {
            $playback = $spotify->apiGet($user, '/me/player', [], ['priority' => 'low', 'cache_ttl' => 0]);
            $playback = is_array($playback) && $playback !== [] ? $playback : null;
            $playbackHash = $this->hash($playback);
            $knownPlayback = cache()->get($this->playbackKey($userId));

            if ($playbackHash !== $knownPlayback) {
                cache()->put($this->playbackKey($userId), $playbackHash, now()->addMinutes(10));
                Cache::put($this->unchangedKey($userId), 0, 120);
                event(new PlaybackStateChanged($userId, $playback, (int) (microtime(true) * 1000)));
            } else {
                Cache::put($this->unchangedKey($userId), min(20, $unchanged + 1), 120);
            }

            $this->storeLastState($userId, $playback);

            if ($wantsDevices) {
                $this->pollDevicesOnly($spotify, $user);
            }

            // Queue is on-demand (subscribe/open) only. If subscribed, fetch sparingly.
            if ($wantsQueue) {
                $this->pollQueueOnly($spotify, $user);
            }
        } catch (SpotifyRateLimitedException $e) {
            $retryAfter = $e->retryAfterSeconds;
            $until = time() + $retryAfter;
            Log::warning('Spotify poller hit rate limit', ['user_id' => $userId, 'retry_after' => $retryAfter]);
            // storeBlock already called in service; ensure cache exists.
            Cache::put('spotify:block:'.$userId, $until, $retryAfter + 60);
            event(new SpotifyRateLimited($userId, $retryAfter, $until * 1000));
            if ($retryAfter > 120) {
                Cache::put($this->needsHeartbeatAfterBlockKey($userId), $until, $retryAfter + 3600);

                return min($retryAfter, 300);
            }
            $jitter = (int) ceil($retryAfter * 0.1);

            return $retryAfter + random_int(0, max(1, $jitter));
        } catch (Throwable $e) {
            report($e);
        }

        $lastState = Cache::get($this->lastStateKey($userId));
        $isPlaying = is_array($lastState) && (bool) ($lastState['is_playing'] ?? false);
        $interval = $isPlaying ? $playingInterval : $idleInterval;
        $unchanged = (int) Cache::get($this->unchangedKey($userId), 0);
        if ($isPlaying && $unchanged >= 3) {
            $interval = min(15, $playingInterval + $unchanged);
        }

        return max(3, $interval);
    }

    private function pollDevicesOnly(SpotifyService $spotify, User $user): void
    {
        try {
            $devicesResponse = $spotify->apiGet($user, '/me/player/devices', [], ['priority' => 'low', 'cache_ttl' => 0]);
            $devices = is_array($devicesResponse) ? ($devicesResponse['devices'] ?? []) : [];
            $devicesHash = $this->hash($devices);
            $knownDevices = cache()->get($this->devicesKey((int) $user->id));
            if ($devicesHash !== $knownDevices) {
                cache()->put($this->devicesKey((int) $user->id), $devicesHash, now()->addMinutes(10));
                event(new DevicesChanged((int) $user->id, is_array($devices) ? $devices : []));
            }
        } catch (SpotifyRateLimitedException $e) {
            throw $e;
        } catch (Throwable $e) {
            report($e);
        }
    }

    private function pollQueueOnly(SpotifyService $spotify, User $user): void
    {
        try {
            $queue = $spotify->apiGet($user, '/me/player/queue', [], ['priority' => 'low', 'cache_ttl' => 0]);
            $hash = $this->hash($queue);
            $key = 'spotify.poll.queue.'.((int) $user->id);
            $known = cache()->get($key);
            if ($hash !== $known) {
                cache()->put($key, $hash, now()->addMinutes(10));
                event(new QueueUpdated((int) $user->id, is_array($queue) ? $queue : []));
            }
        } catch (SpotifyRateLimitedException $e) {
            throw $e;
        } catch (Throwable $e) {
            report($e);
        }
    }

    private function storeLastState(int $userId, ?array $playback): void
    {
        $state = [
            'is_playing' => (bool) ($playback['is_playing'] ?? false),
            'progress_ms' => (int) ($playback['progress_ms'] ?? 0),
            'duration_ms' => (int) data_get($playback, 'item.duration_ms', 0),
            'track_id' => data_get($playback, 'item.id'),
            'ts' => (int) (microtime(true) * 1000),
        ];
        Cache::put($this->lastStateKey($userId), $state, 120);
    }

    private function playbackKey(int $userId): string
    {
        return 'spotify.poll.playback.'.$userId;
    }

    private function devicesKey(int $userId): string
    {
        return 'spotify.poll.devices.'.$userId;
    }

    private function heartbeatKey(int $userId): string
    {
        return 'spotify:heartbeat:'.$userId;
    }

    private function sdkRelayKey(int $userId): string
    {
        return 'spotify:sdk_relay:'.$userId;
    }

    private function forceKey(int $userId): string
    {
        return 'spotify:force_refresh:'.$userId;
    }

    private function subsKey(int $userId): string
    {
        return 'spotify:subs:'.$userId;
    }

    private function lastStateKey(int $userId): string
    {
        return 'spotify:last_state:'.$userId;
    }

    private function unchangedKey(int $userId): string
    {
        return 'spotify:unchanged:'.$userId;
    }

    private function needsHeartbeatAfterBlockKey(int $userId): string
    {
        return 'spotify:needs_heartbeat_after_block:'.$userId;
    }

    private function hash(mixed $value): string
    {
        return sha1((string) json_encode($value));
    }
}
