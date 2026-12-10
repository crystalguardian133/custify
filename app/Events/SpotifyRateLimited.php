<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class SpotifyRateLimited implements ShouldBroadcastNow
{
    use Dispatchable, SerializesModels;

    public function __construct(public int $userId, public int $retryAfterS, public int $untilMs) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('spotify.'.$this->userId)];
    }

    public function broadcastAs(): string
    {
        return 'rate.limited';
    }

    public function broadcastWith(): array
    {
        return ['retry_after_s' => $this->retryAfterS, 'until_ms' => $this->untilMs];
    }
}
