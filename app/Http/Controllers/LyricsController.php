<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Throwable;

class LyricsController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'track' => ['required', 'string', 'max:200'],
            'artist' => ['required', 'string', 'max:200'],
            'album' => ['nullable', 'string', 'max:200'],
            'duration_ms' => ['required', 'integer', 'min:0'],
        ]);

        $durationSeconds = (int) round(((int) $validated['duration_ms']) / 1000);

        try {
            $response = Http::acceptJson()
                ->timeout(10)
                ->get('https://lrclib.net/api/get', [
                    'track_name' => $validated['track'],
                    'artist_name' => $validated['artist'],
                    'album_name' => (string) ($validated['album'] ?? ''),
                    'duration' => $durationSeconds,
                ]);

            if ($response->status() === 404) {
                return response()->json(['found' => false], 404);
            }

            if ($response->status() === 429) {
                return response()->json([
                    'found' => false,
                    'message' => 'Lyrics unavailable right now',
                ], 429, array_filter([
                    'Retry-After' => $response->header('Retry-After'),
                ]));
            }

            if ($response->failed()) {
                return response()->json([
                    'found' => false,
                    'message' => 'Lyrics unavailable right now',
                ], 502);
            }

            /** @var array<string, mixed> $json */
            $json = $response->json() ?? [];

            $synced = isset($json['syncedLyrics']) && is_string($json['syncedLyrics']) && trim($json['syncedLyrics']) !== ''
                ? $json['syncedLyrics']
                : null;
            $plain = isset($json['plainLyrics']) && is_string($json['plainLyrics']) && trim($json['plainLyrics']) !== ''
                ? $json['plainLyrics']
                : null;
            $instrumental = (bool) ($json['instrumental'] ?? false);

            if (! $instrumental && $synced === null && $plain === null) {
                return response()->json(['found' => false], 404);
            }

            return response()->json([
                'found' => true,
                'instrumental' => $instrumental,
                'synced' => $synced,
                'plain' => $plain,
                'source' => 'LRCLIB',
            ]);
        } catch (Throwable $e) {
            report($e);

            return response()->json([
                'found' => false,
                'message' => 'Lyrics unavailable right now',
            ], 502);
        }
    }
}
