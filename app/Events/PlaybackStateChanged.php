<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class PlaybackStateChanged implements ShouldBroadcastNow
{
    use Dispatchable, SerializesModels;

    /**
     * @param  array<string, mixed>|null  $state
     */
    public function __construct(public int $userId, public ?array $state, public int $serverTimeMs) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('spotify.'.$this->userId)];
    }

    public function broadcastAs(): string
    {
        return 'playback.state';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return ['state' => $this->state, 'server_time_ms' => $this->serverTimeMs];
    }
}
