<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\SpotifyService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class SpotifyAuthController extends Controller
{
    public function redirect(Request $request, SpotifyService $spotify): RedirectResponse
    {
        $clientId = $spotify->configuredClientId();

        if (! is_string($clientId) || $clientId === '') {
            return redirect()
                ->route('spotify.setup')
                ->with('error', 'Enter your Spotify Client ID once to enable Spotify login.');
        }

        $state = Str::random(40);
        $verifier = Str::random(96);
        $challenge = $this->codeChallenge($verifier);

        $request->session()->put('spotify_oauth_state', $state);
        $request->session()->put('spotify_oauth_verifier', $verifier);
        $request->session()->put('spotify_oauth_redirect_uri', $spotify->redirectUri());

        try {
            return redirect()->away($spotify->authorizeUrl($state, $challenge));
        } catch (Throwable $e) {
            report($e);

            return redirect()
                ->route('spotify.setup')
                ->with('error', 'Spotify login could not be started. Confirm your Client ID and redirect URI, then try again.');
        }
    }

    public function callback(Request $request, SpotifyService $spotify): RedirectResponse
    {
        $state = $request->session()->pull('spotify_oauth_state');
        $verifier = $request->session()->pull('spotify_oauth_verifier');
        $redirectUri = $request->session()->pull('spotify_oauth_redirect_uri');

        $requestState = $request->query('state');
        $code = $request->query('code');
        $error = $request->query('error');

        if (is_string($error) && $error !== '') {
            $description = $request->query('error_description');
            $detail = is_string($description) && $description !== '' ? $description : $error;
            $lower = strtolower($detail);

            if (str_contains($lower, 'redirect')) {
                $redirectUri = $spotify->redirectUri();

                return redirect()->route('spotify.setup')->with(
                    'error',
                    'Spotify redirect URI mismatch. In your Spotify app settings, add this exact Redirect URI and click Save: '.$redirectUri
                );
            }

            if (str_contains($lower, 'invalid_client')) {
                return redirect()->route('spotify.setup')->with('error', 'Spotify says the Client ID is invalid. Paste the Client ID from the same Spotify app (not the Client Secret) and try again.');
            }

            return redirect()->route('home')->with('error', 'Spotify authorization failed: '.$detail);
        }

        if (! is_string($state) || ! is_string($requestState) || ! hash_equals($state, $requestState)) {
            return redirect()->route('home')->with('error', 'Spotify authorization state mismatch. Please try again.');
        }

        if (! is_string($code) || $code === '' || ! is_string($verifier) || $verifier === '') {
            return redirect()->route('home')->with('error', 'Missing Spotify authorization data. Please try again.');
        }

        try {
            $tokens = $spotify->exchangeCode($code, $verifier, is_string($redirectUri) ? $redirectUri : null);
            $accessToken = $tokens['access_token'] ?? null;

            if (! is_string($accessToken) || $accessToken === '') {
                throw new RuntimeException('Spotify did not return an access token.');
            }

            $profile = $spotify->getProfile($accessToken);
            $user = $this->upsertUser($profile, $tokens);

            Auth::login($user, true);
            $request->session()->regenerate();

            if ($user->spotify_product !== 'premium') {
                return redirect()->route('premium.required');
            }
        } catch (Throwable $e) {
            report($e);

            $message = $e->getMessage();
            $lower = strtolower($message);

            if (str_contains($lower, 'invalid_client')) {
                return redirect()->route('spotify.setup')->with('error', 'Spotify rejected the Client ID during sign-in. Make sure the saved Client ID belongs to the same Spotify app as the Redirect URI, then try again.');
            }

            if (str_contains($lower, 'redirect_uri')) {
                return redirect()->route('spotify.setup')->with('error', 'Spotify redirect URI mismatch during sign-in. The Redirect URI must be exactly the same in /spotify/setup and your Spotify app settings.');
            }

            if (str_contains($lower, 'invalid_grant') || str_contains($lower, 'code verifier')) {
                return redirect()->route('home')->with('error', 'Spotify login session expired or was invalid. Please try logging in again.');
            }

            return redirect()->route('home')->with('error', 'Could not sign in with Spotify: '.$message);
        }

        return redirect()->route('dashboard');
    }

    public function refresh(Request $request, SpotifyService $spotify): RedirectResponse
    {
        $user = $request->user();

        if (! $user) {
            return redirect()->route('home');
        }

        try {
            $profile = $spotify->apiGet($user, '/me');
            $product = $profile['product'] ?? null;
            $displayName = $profile['display_name'] ?? null;
            $avatar = null;
            $images = $profile['images'] ?? null;

            if (is_array($images) && isset($images[0]) && is_array($images[0]) && is_string($images[0]['url'] ?? null)) {
                $avatar = $images[0]['url'];
            }

            $user->forceFill([
                'name' => is_string($displayName) && $displayName !== '' ? $displayName : $user->name,
                'spotify_avatar' => $avatar ?? $user->spotify_avatar,
                'spotify_product' => is_string($product) ? $product : $user->spotify_product,
            ])->save();
        } catch (Throwable $e) {
            report($e);

            return redirect()->route('premium.required')->with('error', 'Could not refresh your Spotify account. Try logging in again.');
        }

        if ($user->spotify_product === 'premium') {
            return redirect()->route('dashboard')->with('success', 'Spotify account refreshed.');
        }

        return redirect()->route('premium.required');
    }

    public function logout(Request $request): RedirectResponse
    {
        Auth::logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('home');
    }

    /**
     * @param  array<string, mixed>  $profile
     * @param  array<string, mixed>  $tokens
     */
    private function upsertUser(array $profile, array $tokens): User
    {
        $spotifyId = $profile['id'] ?? null;
        $email = $profile['email'] ?? null;
        $displayName = $profile['display_name'] ?? null;
        $avatar = null;
        $images = $profile['images'] ?? null;

        if (is_array($images) && isset($images[0]) && is_array($images[0]) && is_string($images[0]['url'] ?? null)) {
            $avatar = $images[0]['url'];
        }

        if (! is_string($spotifyId) || $spotifyId === '') {
            throw new RuntimeException('Spotify profile is missing an id.');
        }

        $user = User::query()->where('spotify_id', $spotifyId)->first();

        if (! $user && is_string($email) && $email !== '') {
            $user = User::query()->where('email', $email)->first();
        }

        if (! $user) {
            $user = new User;
            $user->password = Str::password(40);
        }

        $product = $profile['product'] ?? null;

        $user->forceFill([
            'name' => is_string($displayName) && $displayName !== '' ? $displayName : ($user->name ?: 'Spotify User'),
            'email' => is_string($email) && $email !== '' ? $email : ($user->email ?: $spotifyId.'@spotify.local'),
            'spotify_id' => $spotifyId,
            'spotify_avatar' => $avatar,
            'spotify_product' => is_string($product) ? $product : $user->spotify_product,
            'spotify_access_token' => $tokens['access_token'] ?? null,
            'spotify_refresh_token' => $tokens['refresh_token'] ?? $user->spotify_refresh_token,
            'spotify_token_expires_at' => now()->addSeconds((int) ($tokens['expires_in'] ?? 3600) - 30),
            'spotify_scope' => $tokens['scope'] ?? null,
        ])->save();

        return $user;
    }

    private function codeChallenge(string $verifier): string
    {
        $hashed = hash('sha256', $verifier, true);

        return rtrim(strtr(base64_encode($hashed), '+/', '-_'), '=');
    }
}
