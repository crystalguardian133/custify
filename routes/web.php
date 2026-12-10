<?php

use App\Http\Controllers\LyricsController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\SpotifyAuthController;
use App\Http\Controllers\SpotifyController;
use App\Http\Controllers\SpotifySetupController;
use App\Http\Controllers\SpotifySyncController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::get('/login', fn () => redirect()->route('spotify.redirect'))->name('login');
Route::get('/spotify/setup', [SpotifySetupController::class, 'show'])->name('spotify.setup');
Route::post('/spotify/setup', [SpotifySetupController::class, 'store'])->name('spotify.setup.store');
Route::get('/auth/spotify/redirect', [SpotifyAuthController::class, 'redirect'])->name('spotify.redirect');
Route::get('/auth/spotify/callback', [SpotifyAuthController::class, 'callback'])->name('spotify.callback');
Route::post('/logout', [SpotifyAuthController::class, 'logout'])->name('logout');

Route::middleware('auth')->group(function (): void {
    Route::get('/premium-required', [SpotifyController::class, 'premiumRequired'])->name('premium.required');
    Route::post('/spotify/refresh-account', [SpotifyAuthController::class, 'refresh'])->name('spotify.refresh');
    Route::get('/dashboard', [SpotifyController::class, 'dashboard'])->name('dashboard');
    Route::get('/settings', [SettingsController::class, 'show'])->name('settings.show');
    Route::put('/settings', [SettingsController::class, 'update'])->name('settings.update');
    Route::get('/settings/theme-tutorial', [SettingsController::class, 'tutorial'])->name('settings.theme_tutorial');
    Route::get('/spotify/player/state', [SpotifyController::class, 'state'])->name('spotify.player.state');
    Route::get('/spotify/player/devices', [SpotifyController::class, 'devices'])->name('spotify.player.devices');
    Route::get('/spotify/player/token', [SpotifyController::class, 'token'])->name('spotify.player.token');
    Route::get('/spotify/search', [SpotifyController::class, 'search'])->name('spotify.search');
    Route::post('/spotify/player/play', [SpotifyController::class, 'play'])->name('spotify.player.play');
    Route::post('/spotify/player/pause', [SpotifyController::class, 'pause'])->name('spotify.player.pause');
    Route::post('/spotify/player/next', [SpotifyController::class, 'next'])->name('spotify.player.next');
    Route::post('/spotify/player/previous', [SpotifyController::class, 'previous'])->name('spotify.player.previous');
    Route::post('/spotify/player/transfer', [SpotifyController::class, 'transfer'])->name('spotify.player.transfer');
    Route::post('/spotify/player/volume', [SpotifyController::class, 'volume'])->name('spotify.player.volume');
    Route::post('/spotify/player/seek', [SpotifyController::class, 'seek'])->name('spotify.player.seek');
    Route::post('/spotify/player/shuffle', [SpotifyController::class, 'shuffle'])->name('spotify.player.shuffle');
    Route::post('/spotify/player/repeat', [SpotifyController::class, 'repeat'])->name('spotify.player.repeat');
    Route::get('/spotify/player/queue', [SpotifyController::class, 'queue'])->name('spotify.player.queue');
    Route::post('/spotify/player/queue', [SpotifyController::class, 'addToQueue'])->name('spotify.player.queue.add');
    Route::get('/spotify/collection', [SpotifyController::class, 'collection'])->name('spotify.collection');
    Route::get('/spotify/collection/tracks', [SpotifyController::class, 'collectionTracks'])->name('spotify.collection.tracks');
    Route::get('/spotify/me/tracks/contains', [SpotifyController::class, 'tracksContains'])->name('spotify.me.tracks.contains');
    Route::put('/spotify/me/tracks', [SpotifyController::class, 'saveTracks'])->name('spotify.me.tracks.save');
    Route::delete('/spotify/me/tracks', [SpotifyController::class, 'removeTracks'])->name('spotify.me.tracks.remove');
    Route::get('/spotify/library/contains', [SpotifyController::class, 'libraryContains'])->name('spotify.library.contains');
    Route::put('/spotify/library', [SpotifyController::class, 'saveLibraryItems'])->name('spotify.library.save');
    Route::delete('/spotify/library', [SpotifyController::class, 'removeLibraryItems'])->name('spotify.library.remove');
    Route::get('/api/lyrics', [LyricsController::class, 'show'])->name('lyrics.show');
    Route::post('/spotify/ui-sync', [SpotifySyncController::class, 'uiSync'])->name('spotify.ui_sync');
    Route::post('/api/player/heartbeat', [SpotifyController::class, 'heartbeat'])->name('spotify.player.heartbeat');
    Route::post('/api/player/subscribe', [SpotifyController::class, 'subscribe'])->name('spotify.player.subscribe');
    Route::delete('/api/player/subscribe', [SpotifyController::class, 'unsubscribe'])->name('spotify.player.unsubscribe');
    Route::post('/api/player/sdk-state', [SpotifyController::class, 'sdkState'])->name('spotify.player.sdk_state');
    Route::get('/api/debug/spotify-usage', [SpotifyController::class, 'debugUsage'])->name('spotify.debug.usage');
});
