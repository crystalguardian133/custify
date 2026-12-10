<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    /**
     * @return array<string, mixed>
     */
    public static function defaults(): array
    {
        return [
            'theme' => 'midnight',
            'accent' => 'violet',
            'accentCustom' => '#7c6aff',
            'background' => 'gradient',
            'heroGlow' => true,
            'density' => 'comfortable',
            'sidebar' => 'default',
            'nowPlayingPanel' => true,
            'showQuickPicks' => true,
            'showRecent' => true,
            'showPlaylists' => true,
            'showRecommendationTable' => true,
            'cardStyle' => 'square',
            'font' => 'sora',
            'radius' => 'medium',
            'glass' => 'normal',
            'showLeftSidebar' => true,
            'homeSectionOrder' => ['quick_picks', 'recent', 'playlists', 'recommendations'],
            'leftPanelWidth' => 320,
            'rightPanelWidth' => 340,
            'sectionHeights' => [
                'quick_picks' => 180,
                'recent' => 320,
                'playlists' => 320,
                'recommendations' => 420,
            ],
            'blockContainers' => [
                'quick_picks' => 'main',
                'recent' => 'main',
                'playlists' => 'main',
                'recommendations' => 'main',
            ],
            'customCss' => '',
            'customFontName' => '',
            'customFontData' => '',
            'baseFontSize' => 16,
            'contentMaxWidth' => 1600,
            'songRowHeight' => 56,
            'cardMinWidth' => 180,
            'sectionGap' => 24,
            'ui' => [
                'version' => 1,
                'modules' => [
                    'topBar' => true,
                    'searchBar' => true,
                    'navControls' => true,
                    'leftSidebar' => true,
                    'mainPanel' => true,
                    'nowPlayingPanel' => true,
                    'playerBar' => true,
                    'playerControls' => true,
                    'progressBar' => true,
                    'volume' => true,
                    'lyricsButton' => true,
                    'fullscreenButton' => true,
                    'devicePicker' => true,
                    'queueButton' => true,
                ],
                'keybinds' => [
                    'playPause' => 'Space',
                    'next' => 'Shift+ArrowRight',
                    'previous' => 'Shift+ArrowLeft',
                    'seekForward' => 'ArrowRight',
                    'seekBack' => 'ArrowLeft',
                    'toggleFullscreen' => 'f',
                    'toggleLyrics' => 'l',
                    'focusSearch' => '/',
                ],
            ],
        ];
    }

    /**
     * @param  array<string, mixed>|null  $preferences
     * @return array<string, mixed>
     */
    public static function resolved(?array $preferences): array
    {
        $defaults = self::defaults();
        if (! is_array($preferences)) {
            return $defaults;
        }

        $merged = array_merge($defaults, array_intersect_key($preferences, $defaults));

        $merged['theme'] = in_array($merged['theme'], ['midnight', 'paper', 'aurora', 'sunset', 'ocean', 'forest'], true) ? $merged['theme'] : $defaults['theme'];
        $merged['accent'] = in_array($merged['accent'], ['violet', 'green', 'blue', 'pink', 'orange', 'custom'], true) ? $merged['accent'] : $defaults['accent'];
        $merged['background'] = in_array($merged['background'], ['gradient', 'solid', 'minimal', 'mesh'], true) ? $merged['background'] : $defaults['background'];
        $merged['density'] = in_array($merged['density'], ['comfortable', 'compact'], true) ? $merged['density'] : $defaults['density'];
        $merged['sidebar'] = in_array($merged['sidebar'], ['collapsed', 'default', 'expanded'], true) ? $merged['sidebar'] : $defaults['sidebar'];
        $merged['cardStyle'] = in_array($merged['cardStyle'], ['square', 'rounded'], true) ? $merged['cardStyle'] : $defaults['cardStyle'];
        $merged['font'] = in_array($merged['font'], ['sora', 'manrope', 'system', 'custom'], true) ? $merged['font'] : $defaults['font'];
        $merged['radius'] = in_array($merged['radius'], ['sharp', 'medium', 'round'], true) ? $merged['radius'] : $defaults['radius'];
        $merged['glass'] = in_array($merged['glass'], ['off', 'normal', 'high'], true) ? $merged['glass'] : $defaults['glass'];

        $custom = $merged['accentCustom'];
        $merged['accentCustom'] = is_string($custom) && preg_match('/^#([0-9a-fA-F]{6})$/', $custom) === 1 ? strtolower($custom) : $defaults['accentCustom'];

        foreach (['heroGlow', 'nowPlayingPanel', 'showQuickPicks', 'showRecent', 'showPlaylists', 'showRecommendationTable', 'showLeftSidebar'] as $boolKey) {
            $merged[$boolKey] = (bool) ($merged[$boolKey] ?? $defaults[$boolKey]);
        }

        $allowedSections = ['quick_picks', 'recent', 'playlists', 'recommendations'];
        $order = $merged['homeSectionOrder'] ?? $defaults['homeSectionOrder'];
        if (! is_array($order)) {
            $order = $defaults['homeSectionOrder'];
        }
        $order = array_values(array_filter($order, fn ($v) => is_string($v) && in_array($v, $allowedSections, true)));
        foreach ($allowedSections as $section) {
            if (! in_array($section, $order, true)) {
                $order[] = $section;
            }
        }
        $merged['homeSectionOrder'] = $order;

        $merged['leftPanelWidth'] = is_numeric($merged['leftPanelWidth'] ?? null) ? max(72, min(520, (int) $merged['leftPanelWidth'])) : $defaults['leftPanelWidth'];
        $merged['rightPanelWidth'] = is_numeric($merged['rightPanelWidth'] ?? null) ? max(240, min(520, (int) $merged['rightPanelWidth'])) : $defaults['rightPanelWidth'];
        $defaultHeights = $defaults['sectionHeights'];
        $heights = is_array($merged['sectionHeights'] ?? null) ? $merged['sectionHeights'] : $defaultHeights;
        $cleanHeights = [];
        foreach ($defaultHeights as $k => $v) {
            $hv = $heights[$k] ?? $v;
            $cleanHeights[$k] = is_numeric($hv) ? max(120, min(900, (int) $hv)) : $v;
        }
        $merged['sectionHeights'] = $cleanHeights;

        $defaultBlocks = $defaults['blockContainers'];
        $blocks = is_array($merged['blockContainers'] ?? null) ? $merged['blockContainers'] : $defaultBlocks;
        $cleanBlocks = [];
        foreach ($defaultBlocks as $k => $v) {
            $bv = $blocks[$k] ?? $v;
            $cleanBlocks[$k] = is_string($bv) && in_array($bv, ['main', 'left', 'right'], true) ? $bv : $v;
        }
        $merged['blockContainers'] = $cleanBlocks;

        $merged['customCss'] = is_string($merged['customCss'] ?? null) ? mb_substr($merged['customCss'], 0, 20000) : $defaults['customCss'];
        $merged['customFontName'] = is_string($merged['customFontName'] ?? null) ? mb_substr(trim($merged['customFontName']), 0, 100) : $defaults['customFontName'];
        $customFontData = $merged['customFontData'] ?? '';
        $merged['customFontData'] = is_string($customFontData) && str_starts_with($customFontData, 'data:font/') && strlen($customFontData) <= 3500000
            ? $customFontData
            : (is_string($customFontData) && str_starts_with($customFontData, 'data:application/octet-stream;base64,') && strlen($customFontData) <= 3500000 ? $customFontData : $defaults['customFontData']);
        $merged['baseFontSize'] = is_numeric($merged['baseFontSize'] ?? null) ? max(12, min(22, (int) $merged['baseFontSize'])) : $defaults['baseFontSize'];
        $merged['contentMaxWidth'] = is_numeric($merged['contentMaxWidth'] ?? null) ? max(1100, min(2400, (int) $merged['contentMaxWidth'])) : $defaults['contentMaxWidth'];
        $merged['songRowHeight'] = is_numeric($merged['songRowHeight'] ?? null) ? max(40, min(96, (int) $merged['songRowHeight'])) : $defaults['songRowHeight'];
        $merged['cardMinWidth'] = is_numeric($merged['cardMinWidth'] ?? null) ? max(120, min(320, (int) $merged['cardMinWidth'])) : $defaults['cardMinWidth'];
        $merged['sectionGap'] = is_numeric($merged['sectionGap'] ?? null) ? max(8, min(64, (int) $merged['sectionGap'])) : $defaults['sectionGap'];

        $defaultUi = $defaults['ui'];
        $ui = is_array($merged['ui'] ?? null) ? $merged['ui'] : $defaultUi;
        $merged['ui'] = [
            'version' => 1,
            'modules' => [],
            'keybinds' => [],
        ];
        $modules = is_array($ui['modules'] ?? null) ? $ui['modules'] : [];
        foreach ($defaultUi['modules'] as $k => $v) {
            $merged['ui']['modules'][$k] = array_key_exists($k, $modules) ? (bool) $modules[$k] : (bool) $v;
        }
        $keybinds = is_array($ui['keybinds'] ?? null) ? $ui['keybinds'] : [];
        foreach ($defaultUi['keybinds'] as $k => $v) {
            $kv = $keybinds[$k] ?? $v;
            $merged['ui']['keybinds'][$k] = is_string($kv) && $kv !== '' ? mb_substr($kv, 0, 40) : $v;
        }
        // Keep legacy toggles in sync for compatibility.
        $merged['showLeftSidebar'] = (bool) ($merged['ui']['modules']['leftSidebar'] ?? $merged['showLeftSidebar']);
        $merged['nowPlayingPanel'] = (bool) ($merged['ui']['modules']['nowPlayingPanel'] ?? $merged['nowPlayingPanel']);

        return $merged;
    }

    public function show(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('settings', [
            'settings' => self::resolved(is_array($user?->preferences) ? $user->preferences : null),
            'defaults' => self::defaults(),
        ]);
    }

    public function tutorial(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('settings-theme-tutorial', [
            'settings' => self::resolved(is_array($user?->preferences) ? $user->preferences : null),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'theme' => ['required', 'string', 'in:midnight,paper,aurora,sunset,ocean,forest'],
            'accent' => ['required', 'string', 'in:violet,green,blue,pink,orange,custom'],
            'accentCustom' => ['nullable', 'string', 'regex:/^#([0-9a-fA-F]{6})$/'],
            'background' => ['required', 'string', 'in:gradient,solid,minimal,mesh'],
            'heroGlow' => ['required', 'boolean'],
            'density' => ['required', 'string', 'in:comfortable,compact'],
            'sidebar' => ['required', 'string', 'in:collapsed,default,expanded'],
            'nowPlayingPanel' => ['required', 'boolean'],
            'showQuickPicks' => ['required', 'boolean'],
            'showRecent' => ['required', 'boolean'],
            'showPlaylists' => ['required', 'boolean'],
            'showRecommendationTable' => ['required', 'boolean'],
            'cardStyle' => ['required', 'string', 'in:square,rounded'],
            'font' => ['required', 'string', 'in:sora,manrope,system,custom'],
            'radius' => ['required', 'string', 'in:sharp,medium,round'],
            'glass' => ['required', 'string', 'in:off,normal,high'],
            'showLeftSidebar' => ['required', 'boolean'],
            'homeSectionOrder' => ['required', 'array', 'min:4', 'max:4'],
            'homeSectionOrder.*' => ['required', 'string', 'in:quick_picks,recent,playlists,recommendations'],
            'leftPanelWidth' => ['required', 'integer', 'min:72', 'max:520'],
            'rightPanelWidth' => ['required', 'integer', 'min:240', 'max:520'],
            'sectionHeights' => ['required', 'array'],
            'sectionHeights.quick_picks' => ['required', 'integer', 'min:120', 'max:900'],
            'sectionHeights.recent' => ['required', 'integer', 'min:120', 'max:900'],
            'sectionHeights.playlists' => ['required', 'integer', 'min:120', 'max:900'],
            'sectionHeights.recommendations' => ['required', 'integer', 'min:120', 'max:900'],
            'blockContainers' => ['required', 'array'],
            'blockContainers.quick_picks' => ['required', 'string', 'in:main,left,right'],
            'blockContainers.recent' => ['required', 'string', 'in:main,left,right'],
            'blockContainers.playlists' => ['required', 'string', 'in:main,left,right'],
            'blockContainers.recommendations' => ['required', 'string', 'in:main,left,right'],
            'customCss' => ['nullable', 'string', 'max:20000'],
            'customFontName' => ['nullable', 'string', 'max:100'],
            'customFontData' => ['nullable', 'string', 'max:3500000'],
            'baseFontSize' => ['required', 'integer', 'min:12', 'max:22'],
            'contentMaxWidth' => ['required', 'integer', 'min:1100', 'max:2400'],
            'songRowHeight' => ['required', 'integer', 'min:40', 'max:96'],
            'cardMinWidth' => ['required', 'integer', 'min:120', 'max:320'],
            'sectionGap' => ['required', 'integer', 'min:8', 'max:64'],
            'ui' => ['nullable', 'array'],
            'ui.version' => ['nullable', 'integer', 'min:1', 'max:10'],
            'ui.modules' => ['nullable', 'array'],
            'ui.modules.topBar' => ['nullable', 'boolean'],
            'ui.modules.searchBar' => ['nullable', 'boolean'],
            'ui.modules.navControls' => ['nullable', 'boolean'],
            'ui.modules.leftSidebar' => ['nullable', 'boolean'],
            'ui.modules.mainPanel' => ['nullable', 'boolean'],
            'ui.modules.nowPlayingPanel' => ['nullable', 'boolean'],
            'ui.modules.playerBar' => ['nullable', 'boolean'],
            'ui.modules.playerControls' => ['nullable', 'boolean'],
            'ui.modules.progressBar' => ['nullable', 'boolean'],
            'ui.modules.volume' => ['nullable', 'boolean'],
            'ui.modules.lyricsButton' => ['nullable', 'boolean'],
            'ui.modules.fullscreenButton' => ['nullable', 'boolean'],
            'ui.modules.devicePicker' => ['nullable', 'boolean'],
            'ui.modules.queueButton' => ['nullable', 'boolean'],
            'ui.keybinds' => ['nullable', 'array'],
            'ui.keybinds.playPause' => ['nullable', 'string', 'max:40'],
            'ui.keybinds.next' => ['nullable', 'string', 'max:40'],
            'ui.keybinds.previous' => ['nullable', 'string', 'max:40'],
            'ui.keybinds.seekForward' => ['nullable', 'string', 'max:40'],
            'ui.keybinds.seekBack' => ['nullable', 'string', 'max:40'],
            'ui.keybinds.toggleFullscreen' => ['nullable', 'string', 'max:40'],
            'ui.keybinds.toggleLyrics' => ['nullable', 'string', 'max:40'],
            'ui.keybinds.focusSearch' => ['nullable', 'string', 'max:40'],
        ]);

        $validated['accentCustom'] = strtolower((string) ($validated['accentCustom'] ?? '#7c6aff'));
        $validated = self::resolved(array_merge(self::defaults(), $validated));

        $request->user()?->forceFill([
            'preferences' => $validated,
        ])->save();

        return back()->with('success', 'Appearance settings saved.');
    }
}
