<?php

use App\Models\User;
use App\Services\SpotifyService;

beforeEach(function (): void {
    config()->set('app.key', 'base64:'.base64_encode(random_bytes(32)));
});

it('forwards context uri and offset when starting playlist playback', function (): void {
    $user = User::factory()->create([
        'spotify_access_token' => 'token',
        'spotify_refresh_token' => 'refresh',
        'spotify_token_expires_at' => now()->addHour(),
        'spotify_product' => 'premium',
    ]);

    $this->mock(SpotifyService::class, function ($mock): void {
        $mock->shouldReceive('apiPut')
            ->once()
            ->withArgs(function ($u, string $path, array $payload, array $query): bool {
                return $path === '/me/player/play'
                    && ($payload['context_uri'] ?? null) === 'spotify:playlist:abc123'
                    && ($payload['offset']['uri'] ?? null) === 'spotify:track:t2'
                    && $query === [];
            })
            ->andReturn([]);
    });

    $response = $this->actingAs($user)->postJson('/spotify/player/play', [
        'context_uri' => 'spotify:playlist:abc123',
        'offset' => ['uri' => 'spotify:track:t2'],
    ]);

    $response->assertOk()->assertJson(['ok' => true]);
});
