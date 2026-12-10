<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class SpotifyRateCleared implements ShouldBroadcastNow
{
    use Dispatchable, SerializesModels;

    public function __construct(public int $userId) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('spotify.'.$this->userId)];
    }

    public function broadcastAs(): string
    {
        return 'rate.cleared';
    }

    public function broadcastWith(): array
    {
        return ['ok' => true];
    }
}
