<?php

namespace App\Http\Controllers;

use App\Services\SpotifyApiException;
use App\Services\SpotifyRateLimitedException;
use Illuminate\Http\JsonResponse;
use Throwable;

abstract class Controller
{
    protected function spotifyErrorResponse(Throwable $e, int $fallback = 422): JsonResponse
    {
        if ($e instanceof SpotifyRateLimitedException) {
            return response()->json([
                'message' => $e->getMessage(),
                'rate_limited' => true,
                'retry_after_s' => $e->retryAfterSeconds,
            ], 429, ['Retry-After' => (string) $e->retryAfterSeconds]);
        }

        if ($e instanceof SpotifyApiException) {
            $status = $e->status >= 400 && $e->status <= 599 ? $e->status : $fallback;

            return response()->json([
                'message' => $e->spotifyMessage,
                'reason' => $e->reason,
                'spotify_status' => $e->status,
            ], $status);
        }

        return response()->json(['message' => $e->getMessage()], $fallback);
    }
}
