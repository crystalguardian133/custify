<?php

return [
    // Polling intervals (seconds).
    'poll_playing_interval' => (int) env('SPOTIFY_POLL_PLAYING_INTERVAL', 3),
    'poll_idle_interval' => (int) env('SPOTIFY_POLL_IDLE_INTERVAL', 5),

    // Per-account request budget (calls per rolling 30s window).
    'budget_30s' => (int) env('SPOTIFY_BUDGET_30S', 60),

    // Heartbeat TTL (seconds). Clients should heartbeat only while tab is visible.
    'heartbeat_ttl' => (int) env('SPOTIFY_HEARTBEAT_TTL', 30),

    // How long an SDK relay is considered fresh before falling back to polling.
    'sdk_relay_ttl' => (int) env('SPOTIFY_SDK_RELAY_TTL', 20),
];
