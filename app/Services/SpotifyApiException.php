<?php

namespace App\Services;

use RuntimeException;

class SpotifyApiException extends RuntimeException
{
    public function __construct(
        public readonly int $status,
        public readonly string $spotifyMessage,
        public readonly ?string $reason,
        public readonly string $url,
        string $message = '',
    ) {
        parent::__construct($message !== '' ? $message : $spotifyMessage);
    }
}
