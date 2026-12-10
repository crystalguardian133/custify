<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class DevicesChanged implements ShouldBroadcastNow
{
    use Dispatchable, SerializesModels;

    /**
     * @param  array<int, mixed>  $devices
     */
    public function __construct(public int $userId, public array $devices) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('spotify.'.$this->userId)];
    }

    public function broadcastAs(): string
    {
        return 'playback.devices';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return ['devices' => $this->devices];
    }
}
