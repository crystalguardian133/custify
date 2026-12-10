<?php

namespace App\Services;

use RuntimeException;

class SpotifyRateLimitedException extends RuntimeException
{
    public function __construct(public readonly int $retryAfterSeconds, string $message = 'Spotify API rate limit reached.')
    {
        parent::__construct($message.' Retry after '.$retryAfterSeconds.'s.');
    }
}
