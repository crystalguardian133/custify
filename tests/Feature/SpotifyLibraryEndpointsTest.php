<?php

use App\Models\User;
use App\Services\SpotifyApiException;
use App\Services\SpotifyService;

beforeEach(function (): void {
    config()->set('app.key', 'base64:'.base64_encode(random_bytes(32)));
});

it('returns spotify status and reason for library contains errors', function (int $status, ?string $reason): void {
    $user = User::factory()->create([
        'spotify_access_token' => 'token',
        'spotify_refresh_token' => 'refresh',
        'spotify_token_expires_at' => now()->addHour(),
        'spotify_product' => 'premium',
    ]);

    $this->mock(SpotifyService::class, function ($mock) use ($status, $reason): void {
        $mock->shouldReceive('apiGet')
            ->once()
            ->withArgs(function ($u, string $path, array $query): bool {
                return $path === '/me/library/contains'
                    && $query['uris'] === 'spotify:playlist:playlist123';
            })
            ->andThrow(new SpotifyApiException(
                status: $status,
                spotifyMessage: 'Forbidden',
                reason: $reason,
                url: 'https://api.spotify.com/v1/me/library/contains?uris=spotify:playlist:playlist123',
                message: 'Spotify API error: Forbidden',
            ));
    });

    $response = $this->actingAs($user)->getJson('/spotify/library/contains?uris='.urlencode('spotify:playlist:playlist123'));

    $response->assertStatus($status)
        ->assertJson([
            'message' => 'Forbidden',
            'reason' => $reason,
            'spotify_status' => $status,
        ]);
})->with([
    [403, 'INSUFFICIENT_CLIENT_SCOPE'],
    [404, null],
]);

it('checks playlist save state via the library contains endpoint', function (): void {
    $user = User::factory()->create([
        'spotify_access_token' => 'token',
        'spotify_refresh_token' => 'refresh',
        'spotify_token_expires_at' => now()->addHour(),
        'spotify_product' => 'premium',
    ]);

    $this->mock(SpotifyService::class, function ($mock): void {
        $mock->shouldReceive('apiGet')
            ->once()
            ->withArgs(function ($u, string $path, array $query): bool {
                return $path === '/me/library/contains'
                    && $query['uris'] === 'spotify:playlist:playlist123';
            })
            ->andReturn([true]);
    });

    $response = $this->actingAs($user)->getJson('/spotify/library/contains?uris='.urlencode('spotify:playlist:playlist123'));

    $response->assertOk()->assertExactJson([true]);
});

it('saves and removes playlist via library endpoint using playlist uri', function (): void {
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
                return $path === '/me/library'
                    && $payload === []
                    && $query['uris'] === 'spotify:playlist:playlist123';
            })
            ->andReturn([]);

        $mock->shouldReceive('apiDelete')
            ->once()
            ->withArgs(function ($u, string $path, array $payload, array $query): bool {
                return $path === '/me/library'
                    && $payload === []
                    && $query['uris'] === 'spotify:playlist:playlist123';
            })
            ->andReturn([]);
    });

    $this->actingAs($user)->putJson('/spotify/library?uris='.urlencode('spotify:playlist:playlist123'))
        ->assertOk()
        ->assertJson(['ok' => true]);

    $this->actingAs($user)->deleteJson('/spotify/library?uris='.urlencode('spotify:playlist:playlist123'))
        ->assertOk()
        ->assertJson(['ok' => true]);
});
