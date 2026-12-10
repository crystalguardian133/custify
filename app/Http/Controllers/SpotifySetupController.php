<?php

namespace App\Http\Controllers;

use App\Models\Setting;
use App\Services\SpotifyService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SpotifySetupController extends Controller
{
    public function show(Request $request, SpotifyService $spotify): Response
    {
        $clientId = Setting::get('spotify_client_id');
        $configured = is_string($clientId) || is_string(config('services.spotify.client_id'));

        return Inertia::render('spotify/setup', [
            'configured' => $configured,
            'clientId' => $clientId ?? '',
            'redirectUri' => $spotify->redirectUri(),
            'defaultRedirectUri' => $spotify->detectRedirectUri(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $configured = is_string(Setting::get('spotify_client_id')) || is_string(config('services.spotify.client_id'));

        $validated = $request->validate([
            'client_id' => [$configured ? 'nullable' : 'required', 'string', 'min:10', 'max:255'],
            'redirect_uri' => ['nullable', 'string', 'max:500', 'url'],
        ]);

        $clientIdInput = trim((string) ($validated['client_id'] ?? ''));
        if ($clientIdInput !== '') {
            $clientId = $this->normalizeClientId($clientIdInput);

            if ($clientId === '' || preg_match('/^[A-Za-z0-9]+$/', $clientId) !== 1) {
                return back()
                    ->withInput()
                    ->with('error', 'That does not look like a valid Spotify Client ID. Copy the Client ID (not the secret) from your Spotify app settings.');
            }

            Setting::set('spotify_client_id', $clientId);
        }

        $redirectUri = isset($validated['redirect_uri']) ? trim((string) $validated['redirect_uri']) : '';
        if ($redirectUri !== '') {
            Setting::set('spotify_redirect_uri', rtrim($redirectUri, '/'));
        }

        return redirect()
            ->route('spotify.redirect')
            ->with('success', 'Spotify setup saved. Continue with Spotify login.');
    }

    private function normalizeClientId(string $value): string
    {
        $value = trim($value);
        $value = trim($value, " \t\n\r\0\x0B\"'");

        if (str_contains($value, '=')) {
            $parts = explode('=', $value, 2);
            $value = trim($parts[1] ?? $value);
        }

        if (stripos($value, 'client id') !== false) {
            $value = preg_replace('/^.*client id\s*:?\s*/i', '', $value) ?? $value;
        }

        $value = preg_replace('/\s+/', '', trim($value)) ?? '';

        return $value;
    }
}
