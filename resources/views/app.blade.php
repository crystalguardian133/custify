<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" @class(['dark' => ($appearance ?? 'system') == 'dark'])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        <link rel="icon" href="/favicon.ico" sizes="any">
        <link rel="icon" href="/favicon.svg" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/apple-touch-icon.png">

        @fonts

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        <script>
            window.__spotifySdkReady = window.__spotifySdkReady || false;
            window.__spotifySdkReadyCallbacks = window.__spotifySdkReadyCallbacks || [];
            window.onSpotifyWebPlaybackSDKReady = window.onSpotifyWebPlaybackSDKReady || function () {
                window.__spotifySdkReady = true;
                (window.__spotifySdkReadyCallbacks || []).forEach(function (cb) {
                    try { cb(); } catch (e) { console.error(e); }
                });
            };
        </script>
        <script src="https://sdk.scdn.co/spotify-player.js"></script>
        <x-inertia::head>
            <title>{{ config('app.name', 'Laravel') }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
