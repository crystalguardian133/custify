<?php

use App\Models\User;
use App\Services\SpotifyApiException;
use App\Services\SpotifyService;

beforeEach(function (): void {
    config()->set('app.key', 'base64:'.base64_encode(random_bytes(32)));
});

it('loads playlist items using the playlist items endpoint and normalizes item field', function (): void {
    $user = User::factory()->create([
        'spotify_access_token' => 'token',
        'spotify_refresh_token' => 'refresh',
        'spotify_token_expires_at' => now()->addHour(),
        'spotify_product' => 'premium',
        'spotify_id' => 'user1',
        'spotify_scope' => 'playlist-read-private playlist-read-collaborative user-read-private',
    ]);

    $this->mock(SpotifyService::class, function ($mock): void {
        $mock->shouldReceive('apiGet')
            ->once()
            ->withArgs(function ($u, string $path, array $query): bool {
                return $path === '/playlists/abc123/items'
                    && $query['limit'] === 100
                    && $query['offset'] === 0
                    && str_contains($query['fields'], 'items(')
                    && str_contains($query['fields'], 'item(');
            })
            ->andReturn([
                'items' => [
                    [
                        'added_at' => '2026-01-01T00:00:00Z',
                        'item' => [
                            'id' => 't1',
                            'name' => 'Song',
                            'uri' => 'spotify:track:t1',
                            'duration_ms' => 1000,
                            'artists' => [['id' => 'a1', 'name' => 'Artist']],
                            'album' => ['id' => 'al1', 'name' => 'Album', 'images' => []],
                        ],
                    ],
                ],
                'limit' => 100,
                'offset' => 0,
                'total' => 1,
            ]);
    });

    $response = $this->actingAs($user)->getJson('/spotify/collection/tracks?type=playlist&id=abc123&limit=100&offset=0');

    $response->assertOk();
    $response->assertJsonPath('total', 1);
    $response->assertJsonPath('items.0.track.id', 't1');
    $response->assertJsonPath('items.0.item.id', 't1');
});

it('returns real spotify status and reason when playlist items request fails', function (): void {
    $user = User::factory()->create([
        'spotify_access_token' => 'token',
        'spotify_refresh_token' => 'refresh',
        'spotify_token_expires_at' => now()->addHour(),
        'spotify_product' => 'premium',
        'spotify_id' => 'user1',
        'spotify_scope' => 'playlist-read-private playlist-read-collaborative',
    ]);

    $this->mock(SpotifyService::class, function ($mock): void {
        $mock->shouldReceive('apiGet')
            ->once()
            ->withArgs(fn ($u, string $path): bool => $path === '/playlists/abc123/items')
            ->andThrow(new SpotifyApiException(
                status: 403,
                spotifyMessage: 'Forbidden',
                reason: 'INSUFFICIENT_CLIENT_SCOPE',
                url: 'https://api.spotify.com/v1/playlists/abc123/items?limit=100&offset=0',
            ));

        $mock->shouldReceive('apiGet')
            ->once()
            ->withArgs(fn ($u, string $path): bool => $path === '/playlists/abc123')
            ->andReturn([
                'id' => 'abc123',
                'owner' => ['id' => 'user1'],
                'items' => ['total' => 2],
            ]);
    });

    $response = $this->actingAs($user)->getJson('/spotify/collection/tracks?type=playlist&id=abc123&limit=100&offset=0');

    $response->assertStatus(403)
        ->assertJson([
            'message' => 'Forbidden',
            'reason' => 'INSUFFICIENT_CLIENT_SCOPE',
            'spotify_status' => 403,
        ]);
});

it('returns a clear unavailable message for non-owned playlist items forbidden by spotify', function (): void {
    $user = User::factory()->create([
        'spotify_access_token' => 'token',
        'spotify_refresh_token' => 'refresh',
        'spotify_token_expires_at' => now()->addHour(),
        'spotify_product' => 'premium',
        'spotify_id' => 'user1',
        'spotify_scope' => 'playlist-read-private playlist-read-collaborative',
    ]);

    $this->mock(SpotifyService::class, function ($mock): void {
        $mock->shouldReceive('apiGet')
            ->once()
            ->withArgs(fn ($u, string $path): bool => $path === '/playlists/abc123/items')
            ->andThrow(new SpotifyApiException(
                status: 403,
                spotifyMessage: 'Forbidden',
                reason: null,
                url: 'https://api.spotify.com/v1/playlists/abc123/items?limit=100&offset=0',
            ));

        $mock->shouldReceive('apiGet')
            ->once()
            ->withArgs(fn ($u, string $path): bool => $path === '/playlists/abc123')
            ->andReturn([
                'id' => 'abc123',
                'owner' => ['id' => 'someone-else'],
                'items' => ['total' => 10],
            ]);
    });

    $response = $this->actingAs($user)->getJson('/spotify/collection/tracks?type=playlist&id=abc123&limit=100&offset=0');

    $response->assertStatus(403)
        ->assertJson([
            'message' => "Tracks aren't available for this playlist.",
            'playlist_items_unavailable' => true,
            'spotify_status' => 403,
        ]);
});

it('prompts re-login when required playlist scopes are missing from token', function (): void {
    $user = User::factory()->create([
        'spotify_access_token' => 'token',
        'spotify_refresh_token' => 'refresh',
        'spotify_token_expires_at' => now()->addHour(),
        'spotify_product' => 'premium',
        'spotify_id' => 'user1',
        'spotify_scope' => 'user-read-private user-read-email',
    ]);

    $this->mock(SpotifyService::class, function ($mock): void {
        $mock->shouldNotReceive('apiGet');
    });

    $response = $this->actingAs($user)->getJson('/spotify/collection/tracks?type=playlist&id=abc123&limit=100&offset=0');

    $response->assertStatus(403)
        ->assertJson([
            'reason' => 'MISSING_SCOPES',
            'reauth_required' => true,
        ]);
});
