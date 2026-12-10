import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { SharedProps } from '@/types';

type UiModules = {
    topBar: boolean;
    searchBar: boolean;
    navControls: boolean;
    leftSidebar: boolean;
    mainPanel: boolean;
    nowPlayingPanel: boolean;
    playerBar: boolean;
    playerControls: boolean;
    progressBar: boolean;
    volume: boolean;
    lyricsButton: boolean;
    fullscreenButton: boolean;
    devicePicker: boolean;
    queueButton: boolean;
};
type UiKeybinds = {
    playPause: string;
    next: string;
    previous: string;
    seekForward: string;
    seekBack: string;
    toggleFullscreen: string;
    toggleLyrics: string;
    focusSearch: string;
};
type UiConfig = { version: number; modules: UiModules; keybinds: UiKeybinds };

type AppearanceSettings = {
    theme: 'midnight' | 'paper' | 'aurora' | 'sunset' | 'ocean' | 'forest';
    accent: 'violet' | 'green' | 'blue' | 'pink' | 'orange' | 'custom';
    accentCustom: string;
    background: 'gradient' | 'solid' | 'minimal' | 'mesh';
    heroGlow: boolean;
    density: 'comfortable' | 'compact';
    sidebar: 'collapsed' | 'default' | 'expanded';
    nowPlayingPanel: boolean;
    showQuickPicks: boolean;
    showRecent: boolean;
    showPlaylists: boolean;
    showRecommendationTable: boolean;
    cardStyle: 'square' | 'rounded';
    font: 'sora' | 'manrope' | 'system' | 'custom';
    radius: 'sharp' | 'medium' | 'round';
    glass: 'off' | 'normal' | 'high';
    showLeftSidebar: boolean;
    homeSectionOrder: Array<'quick_picks' | 'recent' | 'playlists' | 'recommendations'>;
    leftPanelWidth: number;
    rightPanelWidth: number;
    sectionHeights: { quick_picks: number; recent: number; playlists: number; recommendations: number };
    blockContainers: { quick_picks: 'main' | 'left' | 'right'; recent: 'main' | 'left' | 'right'; playlists: 'main' | 'left' | 'right'; recommendations: 'main' | 'left' | 'right' };
    customCss: string;
    customFontName: string;
    customFontData: string;
    baseFontSize: number;
    contentMaxWidth: number;
    songRowHeight: number;
    cardMinWidth: number;
    sectionGap: number;
    ui: UiConfig;
};

type SettingsPageProps = SharedProps & {
    settings: AppearanceSettings;
    defaults: AppearanceSettings;
};

const accentPresets: Array<{ id: AppearanceSettings['accent']; label: string; color: string }> = [
    { id: 'violet', label: 'Violet', color: '#7c6aff' },
    { id: 'green', label: 'Green', color: '#1db954' },
    { id: 'blue', label: 'Blue', color: '#4da3ff' },
    { id: 'pink', label: 'Pink', color: '#e65c9a' },
    { id: 'orange', label: 'Orange', color: '#f08a3a' },
    { id: 'custom', label: 'Custom', color: '#888888' },
];

const themes: Array<{ id: AppearanceSettings['theme']; label: string; description: string; swatches: string[] }> = [
    { id: 'midnight', label: 'Midnight', description: 'Dark, focused, stage-light glow.', swatches: ['#121212', '#7c6aff', '#f5f5f5'] },
    { id: 'paper', label: 'Paper', description: 'Light, clean, airy contrast.', swatches: ['#f6f6f4', '#5b4fd6', '#1f1f1f'] },
    { id: 'aurora', label: 'Aurora', description: 'Deep teal night with cool glow.', swatches: ['#0d171a', '#43c6a7', '#eaf8f5'] },
    { id: 'sunset', label: 'Sunset', description: 'Warm dark tones with amber energy.', swatches: ['#1a1412', '#f08a3a', '#fff4ea'] },
    { id: 'ocean', label: 'Ocean', description: 'Cool blue depth with crisp contrast.', swatches: ['#08131c', '#4da3ff', '#eaf4ff'] },
    { id: 'forest', label: 'Forest', description: 'Natural greens with calm focus.', swatches: ['#0d1611', '#4fbf7a', '#edf8f1'] },
];

function accentColor(settings: AppearanceSettings): string {
    if (settings.accent === 'custom') return settings.accentCustom || '#7c6aff';
    return accentPresets.find((p) => p.id === settings.accent)?.color ?? '#7c6aff';
}

type SavedFont = { name: string; data: string; savedAt: number };
type SavedTheme = { name: string; data: AppearanceSettings; savedAt: number };
type SavedAccent = { value: string; savedAt: number };
type SavedCss = { name: string; css: string; savedAt: number };

const LIB_KEY = 'custify.theme.library.v1';

type ThemeLibrary = {
    fonts: SavedFont[];
    themes: SavedTheme[];
    accents: SavedAccent[];
    cssSnippets: SavedCss[];
};

const emptyLibrary: ThemeLibrary = { fonts: [], themes: [], accents: [], cssSnippets: [] };

function readLibrary(): ThemeLibrary {
    if (typeof window === 'undefined') return emptyLibrary;
    try {
        const raw = window.localStorage.getItem(LIB_KEY);
        if (!raw) return emptyLibrary;
        const parsed = JSON.parse(raw) as Partial<ThemeLibrary>;
        return {
            fonts: Array.isArray(parsed.fonts) ? parsed.fonts.filter((v): v is SavedFont => !!v && typeof v === 'object' && typeof (v as SavedFont).name === 'string' && typeof (v as SavedFont).data === 'string') : [],
            themes: Array.isArray(parsed.themes) ? parsed.themes.filter((v): v is SavedTheme => !!v && typeof v === 'object' && typeof (v as SavedTheme).name === 'string' && !!(v as SavedTheme).data && typeof (v as SavedTheme).data === 'object') : [],
            accents: Array.isArray(parsed.accents) ? parsed.accents.filter((v): v is SavedAccent => !!v && typeof v === 'object' && typeof (v as SavedAccent).value === 'string') : [],
            cssSnippets: Array.isArray(parsed.cssSnippets) ? parsed.cssSnippets.filter((v): v is SavedCss => !!v && typeof v === 'object' && typeof (v as SavedCss).name === 'string' && typeof (v as SavedCss).css === 'string') : [],
        };
    } catch {
        return emptyLibrary;
    }
}

function writeLibrary(lib: ThemeLibrary) {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(LIB_KEY, JSON.stringify(lib));
}

function uidName(prefix: string) {
    return `${prefix} ${new Date().toLocaleString()}`;
}

export default function SettingsPage() {
    const { settings, defaults, flash } = usePage<SettingsPageProps>().props;
    const form = useForm<AppearanceSettings>({ ...settings });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.put('/settings', { preserveScroll: true });
    };

    const resetToDefaults = () => {
        form.setData({ ...defaults });
    };

    const liveAccent = accentColor(form.data);
    const [library, setLibrary] = useState<ThemeLibrary>(emptyLibrary);
    const [cssSnippetName, setCssSnippetName] = useState('');

    useEffect(() => {
        setLibrary(readLibrary());
    }, []);

    const updateLibrary = (updater: (prev: ThemeLibrary) => ThemeLibrary) => {
        setLibrary((prev) => {
            const next = updater(prev);
            try {
                writeLibrary(next);
            } catch {
                alert('Could not save to local library (storage may be full).');
            }
            return next;
        });
    };

    const saveCurrentFont = () => {
        const name = ((form.data as any).customFontName as string | undefined)?.trim();
        const data = (form.data as any).customFontData as string | undefined;
        if (!name || !data) {
            alert('Import a .ttf font first.');
            return;
        }
        updateLibrary((prev) => {
            const without = prev.fonts.filter((f) => !(f.name === name && f.data === data));
            return { ...prev, fonts: [{ name, data, savedAt: Date.now() }, ...without].slice(0, 8) };
        });
    };

    const saveCurrentTheme = () => {
        const name = window.prompt('Name this theme preset:', uidName('Theme'));
        if (!name) return;
        updateLibrary((prev) => ({ ...prev, themes: [{ name: name.trim(), data: { ...form.data }, savedAt: Date.now() }, ...prev.themes].slice(0, 12) }));
    };

    const saveCurrentAccent = () => {
        const value = liveAccent;
        updateLibrary((prev) => {
            const without = prev.accents.filter((a) => a.value.toLowerCase() !== value.toLowerCase());
            return { ...prev, accents: [{ value, savedAt: Date.now() }, ...without].slice(0, 12) };
        });
    };

    const saveCurrentCss = () => {
        const css = ((form.data as any).customCss as string | undefined) ?? '';
        if (!css.trim()) {
            alert('Add some custom CSS first.');
            return;
        }
        const name = (cssSnippetName.trim() || window.prompt('Name this CSS snippet:', uidName('CSS')) || '').trim();
        if (!name) return;
        updateLibrary((prev) => ({ ...prev, cssSnippets: [{ name, css, savedAt: Date.now() }, ...prev.cssSnippets].slice(0, 12) }));
        setCssSnippetName('');
    };

    return (
        <>
            <Head title="Settings — Custify" />
            <div className="min-h-screen bg-[#0b0b0b] text-white antialiased" style={{ ['--app-accent' as string]: liveAccent }}>
                <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
                    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <div className="mb-3 flex items-center gap-3">
                                <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-full bg-white/8 px-3 py-2 text-sm font-medium text-[#d6d6d6] hover:bg-white/12 hover:text-white">
                                    <span aria-hidden="true">←</span>
                                    Back to player
                                </Link>
                            </div>
                            <p className="text-xs font-semibold tracking-[0.22em] text-[#b3b3b3] uppercase">Custify</p>
                            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Appearance settings</h1>
                            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#b3b3b3]">
                                Customize how your player looks. Changes are saved to your account so they follow you across browsers and devices.
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <button type="button" onClick={resetToDefaults} className="rounded-full bg-white/8 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/12">
                                Reset to defaults
                            </button>
                            <button type="submit" form="appearance-form" disabled={form.processing} className="rounded-full px-5 py-2.5 text-sm font-bold text-black transition hover:scale-[1.02] disabled:opacity-60" style={{ backgroundColor: liveAccent }}>
                                {form.processing ? 'Saving...' : 'Save settings'}
                            </button>
                        </div>
                    </div>

                    {flash?.success && (
                        <div className="mb-5 rounded-lg border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-100">
                            {flash.success}
                        </div>
                    )}
                    {(form.hasErrors || flash?.error) && (
                        <div className="mb-5 rounded-lg border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-100">
                            {flash?.error ?? 'Please check the highlighted settings and try again.'}
                        </div>
                    )}

                    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]">
                        <form id="appearance-form" onSubmit={submit} className="space-y-6">
                            <Section title="Theme" description="Choose the overall mood of the player.">
                                <div className="grid gap-3 sm:grid-cols-2">
                                    {themes.map((theme) => {
                                        const selected = form.data.theme === theme.id;
                                        return (
                                            <button
                                                key={theme.id}
                                                type="button"
                                                onClick={() => form.setData('theme', theme.id)}
                                                className={`rounded-xl border p-4 text-left transition ${selected ? 'border-white/30 bg-white/10' : 'border-white/8 bg-white/[0.04] hover:bg-white/[0.07]'}`}
                                            >
                                                <div className="mb-3 flex items-center gap-2">
                                                    {theme.swatches.map((swatch) => (
                                                        <span key={swatch} className="h-6 w-6 rounded-full border border-white/15" style={{ backgroundColor: swatch }} />
                                                    ))}
                                                </div>
                                                <div className="flex items-center justify-between gap-3">
                                                    <div>
                                                        <p className="font-semibold text-white">{theme.label}</p>
                                                        <p className="mt-1 text-xs leading-5 text-[#b3b3b3]">{theme.description}</p>
                                                    </div>
                                                    <span className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${selected ? 'border-transparent' : 'border-white/25'}`} style={selected ? { backgroundColor: liveAccent } : undefined}>
                                                        {selected && <span className="h-2 w-2 rounded-full bg-black" />}
                                                    </span>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                                {form.errors.theme && <ErrorText>{form.errors.theme}</ErrorText>}
                            </Section>

                            <Section title="Accent color" description="Used for play buttons, active states, and highlights.">
                                <div className="flex flex-wrap gap-3">
                                    {accentPresets.map((preset) => {
                                        const selected = form.data.accent === preset.id;
                                        const color = preset.id === 'custom' ? (form.data.accentCustom || '#888888') : preset.color;
                                        return (
                                            <button
                                                key={preset.id}
                                                type="button"
                                                onClick={() => form.setData('accent', preset.id)}
                                                className={`flex items-center gap-2 rounded-full border px-3 py-2 text-sm transition ${selected ? 'border-white/30 bg-white/10 text-white' : 'border-white/10 bg-white/[0.03] text-[#d4d4d4] hover:bg-white/[0.07]'}`}
                                            >
                                                <span className="h-4 w-4 rounded-full border border-white/20" style={{ backgroundColor: color }} />
                                                {preset.label}
                                            </button>
                                        );
                                    })}
                                </div>
                                <div className="mt-4 flex flex-wrap items-center gap-3">
                                    <label className="text-sm text-[#d4d4d4]" htmlFor="accentCustom">Custom accent</label>
                                    <input
                                        id="accentCustom"
                                        type="color"
                                        value={form.data.accentCustom}
                                        onChange={(e) => form.setData((d) => ({ ...d, accent: 'custom', accentCustom: e.target.value }))}
                                        className="h-10 w-14 cursor-pointer rounded border border-white/10 bg-transparent p-1"
                                    />
                                    <input
                                        type="text"
                                        value={form.data.accentCustom}
                                        onChange={(e) => form.setData((d) => ({ ...d, accent: 'custom', accentCustom: e.target.value }))}
                                        placeholder="#7c6aff"
                                        className="h-10 w-32 rounded-lg border border-white/10 bg-black/20 px-3 text-sm text-white outline-none focus:border-white/30"
                                    />
                                    <span className="text-xs text-[#a8a8a8]">Tip: pick "Custom" or edit the hex value.</span>
                                </div>
                                {form.errors.accent && <ErrorText>{form.errors.accent}</ErrorText>}
                                {form.errors.accentCustom && <ErrorText>{form.errors.accentCustom}</ErrorText>}
                            </Section>

                            <Section title="Layout & background" description="Control the feel of the main content area.">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <Field label="Background style">
                                        <Select value={form.data.background} onChange={(v) => form.setData('background', v as AppearanceSettings['background'])} options={[
                                            { value: 'gradient', label: 'Gradient glow' },
                                            { value: 'mesh', label: 'Mesh' },
                                            { value: 'solid', label: 'Solid' },
                                            { value: 'minimal', label: 'Minimal' },
                                        ]} />
                                    </Field>
                                    <Field label="Content density">
                                        <Select value={form.data.density} onChange={(v) => form.setData('density', v as AppearanceSettings['density'])} options={[
                                            { value: 'comfortable', label: 'Comfortable' },
                                            { value: 'compact', label: 'Compact' },
                                        ]} />
                                    </Field>
                                    <Field label="Default sidebar">
                                        <Select value={form.data.sidebar} onChange={(v) => form.setData('sidebar', v as AppearanceSettings['sidebar'])} options={[
                                            { value: 'collapsed', label: 'Collapsed' },
                                            { value: 'default', label: 'Default' },
                                            { value: 'expanded', label: 'Expanded' },
                                        ]} />
                                    </Field>
                                    <Field label="Card corners">
                                        <Select value={form.data.cardStyle} onChange={(v) => form.setData('cardStyle', v as AppearanceSettings['cardStyle'])} options={[
                                            { value: 'square', label: 'Square' },
                                            { value: 'rounded', label: 'Rounded' },
                                        ]} />
                                    </Field>
                                </div>
                                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                    <ToggleRow label="Hero glow" description="Show the color glow behind the top of the page." checked={form.data.heroGlow} onChange={(v) => form.setData('heroGlow', v)} />
                                    <ToggleRow label="Now Playing panel" description="Show the right-side panel by default on large screens." checked={form.data.nowPlayingPanel} onChange={(v) => form.setData('nowPlayingPanel', v)} />
                                </div>
                            </Section>

                            <Section title="More customization" description="Tune typography, corner roundness, and panel style.">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <Field label="Font">
                                        <Select value={(form.data as any).font ?? 'sora'} onChange={(v) => form.setData('font' as any, v as any)} options={[
                                            { value: 'sora', label: 'Sora (default)' },
                                            { value: 'manrope', label: 'Manrope' },
                                            { value: 'system', label: 'System UI' },
                                            { value: 'custom', label: 'Custom imported font' },
                                        ]} />
                                    </Field>
                                    <Field label="Corner roundness">
                                        <Select value={(form.data as any).radius ?? 'medium'} onChange={(v) => form.setData('radius' as any, v as any)} options={[
                                            { value: 'sharp', label: 'Sharp' },
                                            { value: 'medium', label: 'Medium' },
                                            { value: 'round', label: 'Round' },
                                        ]} />
                                    </Field>
                                    <Field label="Glass effect">
                                        <Select value={(form.data as any).glass ?? 'normal'} onChange={(v) => form.setData('glass' as any, v as any)} options={[
                                            { value: 'off', label: 'Off' },
                                            { value: 'normal', label: 'Normal' },
                                            { value: 'high', label: 'High' },
                                        ]} />
                                    </Field>
                                    <Field label="Left sidebar">
                                        <Select value={(form.data as any).showLeftSidebar === false ? 'hidden' : 'shown'} onChange={(v) => form.setData('showLeftSidebar' as any, (v === 'shown') as any)} options={[
                                            { value: 'shown', label: 'Shown' },
                                            { value: 'hidden', label: 'Hidden' },
                                        ]} />
                                    </Field>
                                </div>
                            </Section>

                            <Section title="Home sections & layout editor" description="Choose which sections appear and reorder them. This controls the live dashboard layout.">
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <ToggleRow label="Quick picks" description="Top shortcuts near the top." checked={form.data.showQuickPicks} onChange={(v) => form.setData('showQuickPicks', v)} />
                                    <ToggleRow label="Playlists & top tracks shelves" description="Made for you and Your playlists sections." checked={form.data.showPlaylists} onChange={(v) => form.setData('showPlaylists', v)} />
                                    <ToggleRow label="Recently played" description="Recently played tracks shelf." checked={form.data.showRecent} onChange={(v) => form.setData('showRecent', v)} />
                                    <ToggleRow label="Recommendations table" description="Track table at the bottom." checked={form.data.showRecommendationTable} onChange={(v) => form.setData('showRecommendationTable', v)} />
                                </div>
                                <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4">
                                    <p className="text-sm font-semibold text-white">Section order</p>
                                    <p className="mt-1 text-xs text-[#b3b3b3]">Move sections up/down to change your dashboard layout.</p>
                                    <div className="mt-3 space-y-2">
                                        {(((form.data as any).homeSectionOrder as string[] | undefined) ?? ['quick_picks','recent','playlists','recommendations']).map((key, idx, arr) => {
                                            const labels: Record<string,string> = { quick_picks: 'Quick picks', recent: 'Recently played', playlists: 'Playlists / top tracks', recommendations: 'Recommendations table' };
                                            return (
                                                <div key={key} className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.04] px-3 py-2 ring-1 ring-white/8">
                                                    <span className="text-sm text-white">{labels[key] ?? key}</span>
                                                    <div className="flex items-center gap-2">
                                                        <button type="button" disabled={idx === 0} onClick={() => {
                                                            const next = [...arr]; [next[idx-1], next[idx]] = [next[idx], next[idx-1]]; form.setData('homeSectionOrder' as any, next as any);
                                                        }} className="rounded bg-white/10 px-2 py-1 text-xs text-white disabled:opacity-40">Up</button>
                                                        <button type="button" disabled={idx === arr.length - 1} onClick={() => {
                                                            const next = [...arr]; [next[idx+1], next[idx]] = [next[idx], next[idx+1]]; form.setData('homeSectionOrder' as any, next as any);
                                                        }} className="rounded bg-white/10 px-2 py-1 text-xs text-white disabled:opacity-40">Down</button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </Section>

                            <Section title="Custom theme & fonts" description="Import/export a full theme JSON, import a .ttf font, and fine-tune sizes.">
                                <div className="mb-4">
                                    <Link href="/settings/theme-tutorial" className="text-sm text-[#b3b3b3] underline hover:text-white">Open JSON & CSS tutorial</Link>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const blob = new Blob([JSON.stringify(form.data, null, 2)], { type: 'application/json' });
                                            const url = URL.createObjectURL(blob);
                                            const a = document.createElement('a');
                                            a.href = url;
                                            a.download = 'custify-theme.json';
                                            a.click();
                                            URL.revokeObjectURL(url);
                                        }}
                                        className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/15"
                                    >
                                        Export theme JSON
                                    </button>
                                    <label className="cursor-pointer rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/15">
                                        Import theme JSON
                                        <input
                                            type="file"
                                            accept="application/json,.json"
                                            className="hidden"
                                            onChange={async (e) => {
                                                const file = e.target.files?.[0];
                                                if (!file) return;
                                                try {
                                                    const text = await file.text();
                                                    const parsed = JSON.parse(text);
                                                    if (!parsed || typeof parsed !== 'object') throw new Error('Invalid theme file');
                                                    const merged = { ...form.data, ...(parsed as any) } as AppearanceSettings;
                                                    form.setData(merged);
                                                    const name = file.name.replace(/\.json$/i, '').trim() || uidName('Imported theme');
                                                    updateLibrary((prev) => ({ ...prev, themes: [{ name, data: merged, savedAt: Date.now() }, ...prev.themes].slice(0, 12) }));
                                                    if (typeof (parsed as any).accentCustom === 'string' && /^#([0-9a-fA-F]{6})$/.test((parsed as any).accentCustom)) {
                                                        const accentValue = String((parsed as any).accentCustom).toLowerCase();
                                                        updateLibrary((prev) => {
                                                            const without = prev.accents.filter((a) => a.value.toLowerCase() !== accentValue);
                                                            return { ...prev, accents: [{ value: accentValue, savedAt: Date.now() }, ...without].slice(0, 12) };
                                                        });
                                                    }
                                                    if (typeof (parsed as any).customCss === 'string' && (parsed as any).customCss.trim()) {
                                                        const css = String((parsed as any).customCss);
                                                        updateLibrary((prev) => {
                                                            const without = prev.cssSnippets.filter((s) => s.css !== css);
                                                            return { ...prev, cssSnippets: [{ name: `${name} CSS`, css, savedAt: Date.now() }, ...without].slice(0, 12) };
                                                        });
                                                    }
                                                } catch {
                                                    alert('Could not import theme JSON. Make sure it is a valid Custify theme file.');
                                                } finally {
                                                    e.target.value = '';
                                                }
                                            }}
                                        />
                                    </label>
                                    <label className="cursor-pointer rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/15">
                                        Import .ttf font
                                        <input
                                            type="file"
                                            accept=".ttf,font/ttf,application/x-font-ttf,font/sfnt"
                                            className="hidden"
                                            onChange={async (e) => {
                                                const file = e.target.files?.[0];
                                                if (!file) return;
                                                if (!file.name.toLowerCase().endsWith('.ttf')) {
                                                    alert('Please select a .ttf font file.');
                                                    e.target.value = '';
                                                    return;
                                                }
                                                const reader = new FileReader();
                                                reader.onload = () => {
                                                    const result = String(reader.result ?? '');
                                                    if (!result.startsWith('data:')) {
                                                        alert('Could not read font file.');
                                                        return;
                                                    }
                                                    const name = file.name.replace(/\.ttf$/i, '').replace(/[^a-zA-Z0-9 _-]/g, '').trim() || 'CustomThemeFont';
                                                    form.setData((prev: any) => ({ ...prev, font: 'custom', customFontName: name, customFontData: result }));
                                                    updateLibrary((prev) => {
                                                        const without = prev.fonts.filter((f) => !(f.name === name && f.data === result));
                                                        return { ...prev, fonts: [{ name, data: result, savedAt: Date.now() }, ...without].slice(0, 8) };
                                                    });
                                                };
                                                reader.readAsDataURL(file);
                                                e.target.value = '';
                                            }}
                                        />
                                    </label>
                                    {(form.data as any).customFontData ? (
                                        <button type="button" onClick={() => form.setData((prev: any) => ({ ...prev, customFontData: '', customFontName: '', font: prev.font === 'custom' ? 'sora' : prev.font }))} className="rounded-full bg-white/5 px-4 py-2 text-sm font-semibold text-[#d6d6d6] hover:bg-white/10">
                                            Remove imported font
                                        </button>
                                    ) : null}
                                </div>
                                {(form.data as any).customFontName ? <p className="mt-3 text-xs text-[#b3b3b3]">Imported font: <span className="text-white">{(form.data as any).customFontName}</span></p> : null}

                                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                                    <label className="block">
                                        <span className="text-sm font-medium text-white">Base font size ({(form.data as any).baseFontSize}px)</span>
                                        <input type="range" min={12} max={22} value={(form.data as any).baseFontSize} onChange={(e) => form.setData('baseFontSize' as any, Number(e.target.value) as any)} className="mt-2 w-full" />
                                    </label>
                                    <label className="block">
                                        <span className="text-sm font-medium text-white">Card min width ({(form.data as any).cardMinWidth}px)</span>
                                        <input type="range" min={120} max={320} value={(form.data as any).cardMinWidth} onChange={(e) => form.setData('cardMinWidth' as any, Number(e.target.value) as any)} className="mt-2 w-full" />
                                    </label>
                                    <label className="block">
                                        <span className="text-sm font-medium text-white">Song row height ({(form.data as any).songRowHeight}px)</span>
                                        <input type="range" min={40} max={96} value={(form.data as any).songRowHeight} onChange={(e) => form.setData('songRowHeight' as any, Number(e.target.value) as any)} className="mt-2 w-full" />
                                    </label>
                                    <label className="block">
                                        <span className="text-sm font-medium text-white">Section gap ({(form.data as any).sectionGap}px)</span>
                                        <input type="range" min={8} max={64} value={(form.data as any).sectionGap} onChange={(e) => form.setData('sectionGap' as any, Number(e.target.value) as any)} className="mt-2 w-full" />
                                    </label>
                                    <label className="block sm:col-span-2">
                                        <span className="text-sm font-medium text-white">Content max width ({(form.data as any).contentMaxWidth}px)</span>
                                        <input type="range" min={1100} max={2400} value={(form.data as any).contentMaxWidth} onChange={(e) => form.setData('contentMaxWidth' as any, Number(e.target.value) as any)} className="mt-2 w-full" />
                                    </label>
                                </div>

                                <label className="mt-5 block">
                                    <span className="text-sm font-medium text-white">Custom CSS (advanced)</span>
                                    <p className="mt-1 text-xs text-[#b3b3b3]">Applied on the dashboard. You can target any element using your own selectors.</p>
                                    <textarea
                                        value={(form.data as any).customCss ?? ''}
                                        onChange={(e) => form.setData('customCss' as any, e.target.value as any)}
                                        rows={8}
                                        placeholder=".my-class { color: red; }"
                                        className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 font-mono text-xs text-white outline-none focus:border-white/30"
                                    />
                                </label>
                            </Section>

                            <Section title="UI config (Hyprland-style)" description="Config-driven UI controls. Toggle modules, set keybinds, or edit the full JSON config. This is the foundation for full structural customizability.">
                                <div className="grid gap-3 sm:grid-cols-2">
                                    {([
                                        ['topBar', 'Top bar'],
                                        ['searchBar', 'Search bar'],
                                        ['navControls', 'Nav controls'],
                                        ['leftSidebar', 'Left sidebar'],
                                        ['mainPanel', 'Main panel'],
                                        ['nowPlayingPanel', 'Now playing panel'],
                                        ['playerBar', 'Player bar'],
                                        ['playerControls', 'Player controls'],
                                        ['progressBar', 'Progress bar'],
                                        ['volume', 'Volume controls'],
                                        ['lyricsButton', 'Lyrics button'],
                                        ['fullscreenButton', 'Fullscreen button'],
                                        ['devicePicker', 'Device picker'],
                                        ['queueButton', 'Queue button'],
                                    ] as const).map(([key, label]) => (
                                        <ToggleRow
                                            key={key}
                                            label={label}
                                            description={`Show/hide ${label.toLowerCase()} module.`}
                                            checked={!!(form.data as any).ui?.modules?.[key]}
                                            onChange={(v) => form.setData((prev: any) => ({
                                                ...prev,
                                                ui: { ...(prev.ui ?? {}), modules: { ...(prev.ui?.modules ?? {}), [key]: v } },
                                                ...(key === 'leftSidebar' ? { showLeftSidebar: v } : {}),
                                                ...(key === 'nowPlayingPanel' ? { nowPlayingPanel: v } : {}),
                                            }))}
                                        />
                                    ))}
                                </div>

                                <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4">
                                    <p className="text-sm font-semibold text-white">Keybinds</p>
                                    <p className="mt-1 text-xs text-[#b3b3b3]">Use values like <code className="rounded bg-white/10 px-1 py-0.5">Space</code>, <code className="rounded bg-white/10 px-1 py-0.5">/</code>, <code className="rounded bg-white/10 px-1 py-0.5">f</code>, <code className="rounded bg-white/10 px-1 py-0.5">Shift+ArrowRight</code>.</p>
                                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                        {([
                                            ['playPause', 'Play / Pause'],
                                            ['next', 'Next track'],
                                            ['previous', 'Previous track'],
                                            ['seekForward', 'Seek forward'],
                                            ['seekBack', 'Seek back'],
                                            ['toggleFullscreen', 'Toggle fullscreen'],
                                            ['toggleLyrics', 'Toggle lyrics'],
                                            ['focusSearch', 'Focus search'],
                                        ] as const).map(([key, label]) => (
                                            <label key={key} className="block">
                                                <span className="mb-1 block text-xs font-medium text-[#d4d4d4]">{label}</span>
                                                <input
                                                    type="text"
                                                    value={String((form.data as any).ui?.keybinds?.[key] ?? '')}
                                                    onChange={(e) => form.setData((prev: any) => ({
                                                        ...prev,
                                                        ui: { ...(prev.ui ?? {}), keybinds: { ...(prev.ui?.keybinds ?? {}), [key]: e.target.value } },
                                                    }))}
                                                    className="h-10 w-full rounded-lg border border-white/10 bg-black/20 px-3 text-sm text-white outline-none focus:border-white/30"
                                                />
                                            </label>
                                        ))}
                                    </div>
                                </div>

                                <label className="mt-5 block">
                                    <span className="text-sm font-medium text-white">Full UI config JSON (advanced)</span>
                                    <p className="mt-1 text-xs text-[#b3b3b3]">Edit the <code className="rounded bg-white/10 px-1 py-0.5">ui</code> config directly (modules + keybinds). This is applied when you Save settings.</p>
                                    <textarea
                                        value={JSON.stringify((form.data as any).ui ?? {}, null, 2)}
                                        onChange={(e) => {
                                            try {
                                                const parsed = JSON.parse(e.target.value);
                                                form.setData((prev: any) => ({ ...prev, ui: parsed }));
                                            } catch {
                                                // ignore invalid JSON while typing; user can paste valid JSON
                                            }
                                        }}
                                        rows={12}
                                        className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 font-mono text-xs text-white outline-none focus:border-white/30"
                                    />
                                </label>
                            </Section>

                            <Section title="Saved library (reuse)" description="Imported fonts, theme JSON presets, accent colors, and CSS snippets are saved locally on this browser for quick reuse.">
                                <div className="flex flex-wrap gap-2">
                                    <button type="button" onClick={saveCurrentFont} className="rounded-full bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15">Save current font</button>
                                    <button type="button" onClick={saveCurrentTheme} className="rounded-full bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15">Save current theme preset</button>
                                    <button type="button" onClick={saveCurrentAccent} className="rounded-full bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15">Save current accent</button>
                                </div>

                                <div className="mt-5 grid gap-4 lg:grid-cols-2">
                                    <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-sm font-semibold text-white">Saved fonts</p>
                                            <span className="text-xs text-[#a8a8a8]">{library.fonts.length}</span>
                                        </div>
                                        <div className="mt-3 space-y-2">
                                            {library.fonts.length === 0 && <p className="text-xs text-[#a8a8a8]">No saved fonts yet. Import a .ttf font to save it automatically.</p>}
                                            {library.fonts.map((font) => (
                                                <div key={`${font.name}-${font.savedAt}`} className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.04] px-3 py-2">
                                                    <div className="min-w-0">
                                                        <p className="truncate text-sm text-white">{font.name}</p>
                                                        <p className="text-[11px] text-[#9a9a9a]">Local font</p>
                                                    </div>
                                                    <div className="flex shrink-0 items-center gap-2">
                                                        <button type="button" onClick={() => form.setData((prev: any) => ({ ...prev, font: 'custom', customFontName: font.name, customFontData: font.data }))} className="rounded bg-white/10 px-2 py-1 text-xs text-white hover:bg-white/15">Use</button>
                                                        <button type="button" onClick={() => updateLibrary((prev) => ({ ...prev, fonts: prev.fonts.filter((f) => !(f.name === font.name && f.savedAt === font.savedAt)) }))} className="rounded bg-white/5 px-2 py-1 text-xs text-[#d4d4d4] hover:bg-white/10">Delete</button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-sm font-semibold text-white">Saved theme presets</p>
                                            <span className="text-xs text-[#a8a8a8]">{library.themes.length}</span>
                                        </div>
                                        <div className="mt-3 space-y-2">
                                            {library.themes.length === 0 && <p className="text-xs text-[#a8a8a8]">No saved themes yet. Import a JSON theme or save the current one.</p>}
                                            {library.themes.map((theme) => (
                                                <div key={`${theme.name}-${theme.savedAt}`} className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.04] px-3 py-2">
                                                    <div className="min-w-0">
                                                        <p className="truncate text-sm text-white">{theme.name}</p>
                                                        <p className="text-[11px] text-[#9a9a9a]">{new Date(theme.savedAt).toLocaleDateString()}</p>
                                                    </div>
                                                    <div className="flex shrink-0 items-center gap-2">
                                                        <button type="button" onClick={() => form.setData({ ...form.data, ...(theme.data as any) })} className="rounded bg-white/10 px-2 py-1 text-xs text-white hover:bg-white/15">Apply</button>
                                                        <button type="button" onClick={() => updateLibrary((prev) => ({ ...prev, themes: prev.themes.filter((t) => !(t.name === theme.name && t.savedAt === theme.savedAt)) }))} className="rounded bg-white/5 px-2 py-1 text-xs text-[#d4d4d4] hover:bg-white/10">Delete</button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-sm font-semibold text-white">Saved accent colors</p>
                                            <span className="text-xs text-[#a8a8a8]">{library.accents.length}</span>
                                        </div>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            {library.accents.length === 0 && <p className="text-xs text-[#a8a8a8]">No saved accent colors yet.</p>}
                                            {library.accents.map((accent) => (
                                                <div key={`${accent.value}-${accent.savedAt}`} className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-2 py-1.5">
                                                    <button type="button" onClick={() => form.setData((prev: any) => ({ ...prev, accent: 'custom', accentCustom: accent.value }))} className="flex items-center gap-2 text-xs text-white" title={`Use ${accent.value}`}>
                                                        <span className="h-4 w-4 rounded-full border border-white/20" style={{ backgroundColor: accent.value }} />
                                                        <span>{accent.value}</span>
                                                    </button>
                                                    <button type="button" onClick={() => updateLibrary((prev) => ({ ...prev, accents: prev.accents.filter((a) => !(a.value === accent.value && a.savedAt === accent.savedAt)) }))} className="text-xs text-[#a8a8a8] hover:text-white" aria-label={`Delete ${accent.value}`}>×</button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-sm font-semibold text-white">Saved CSS snippets</p>
                                            <span className="text-xs text-[#a8a8a8]">{library.cssSnippets.length}</span>
                                        </div>
                                        <div className="mt-3 flex gap-2">
                                            <input
                                                type="text"
                                                value={cssSnippetName}
                                                onChange={(e) => setCssSnippetName(e.target.value)}
                                                placeholder="Snippet name (optional)"
                                                className="h-9 min-w-0 flex-1 rounded-lg border border-white/10 bg-black/20 px-3 text-xs text-white outline-none focus:border-white/30"
                                            />
                                            <button type="button" onClick={saveCurrentCss} className="rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15">Save CSS</button>
                                        </div>
                                        <div className="mt-3 space-y-2">
                                            {library.cssSnippets.length === 0 && <p className="text-xs text-[#a8a8a8]">No saved CSS snippets yet.</p>}
                                            {library.cssSnippets.map((snippet) => (
                                                <div key={`${snippet.name}-${snippet.savedAt}`} className="rounded-lg bg-white/[0.04] px-3 py-2">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <p className="truncate text-sm text-white">{snippet.name}</p>
                                                        <div className="flex shrink-0 items-center gap-2">
                                                            <button type="button" onClick={() => form.setData('customCss' as any, snippet.css as any)} className="rounded bg-white/10 px-2 py-1 text-xs text-white hover:bg-white/15">Apply</button>
                                                            <button type="button" onClick={() => updateLibrary((prev) => ({ ...prev, cssSnippets: prev.cssSnippets.filter((s) => !(s.name === snippet.name && s.savedAt === snippet.savedAt)) }))} className="rounded bg-white/5 px-2 py-1 text-xs text-[#d4d4d4] hover:bg-white/10">Delete</button>
                                                        </div>
                                                    </div>
                                                    <p className="mt-1 line-clamp-2 font-mono text-[10px] text-[#9a9a9a]">{snippet.css}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <p className="mt-4 text-xs text-[#a8a8a8]">These are stored in this browser’s local storage for reuse. Use “Save settings” to persist the active theme to your account.</p>
                            </Section>

                            <div className="flex items-center justify-end gap-3 border-t border-white/10 pt-2">
                                <Link href="/dashboard" className="rounded-full px-4 py-2.5 text-sm font-semibold text-[#d4d4d4] hover:text-white">Cancel</Link>
                                <button type="submit" disabled={form.processing} className="rounded-full px-5 py-2.5 text-sm font-bold text-black transition hover:scale-[1.02] disabled:opacity-60" style={{ backgroundColor: liveAccent }}>
                                    {form.processing ? 'Saving...' : 'Save settings'}
                                </button>
                            </div>
                        </form>

                        <div className="space-y-4">
                            <div className="sticky top-6 rounded-2xl border border-white/10 bg-[#121212] p-4">
                                <p className="text-sm font-semibold text-white">Preview</p>
                                <p className="mt-1 text-xs text-[#b3b3b3]">A quick preview of your current choices.</p>
                                <div className="mt-4 overflow-hidden rounded-xl border border-white/10" style={{ backgroundColor: previewBg(form.data.theme) }}>
                                    <div className="p-4" style={{ background: form.data.background === 'gradient' && form.data.heroGlow ? `linear-gradient(180deg, ${liveAccent}55 0%, rgba(18,18,18,0) 100%)` : undefined }}>
                                        <div className="flex items-center gap-2">
                                            <div className="h-8 w-8 rounded-lg" style={{ backgroundColor: liveAccent }} />
                                            <div>
                                                <div className="h-2.5 w-20 rounded bg-white/80" />
                                                <div className="mt-1.5 h-2 w-14 rounded bg-white/25" />
                                            </div>
                                        </div>
                                        <div className="mt-5 h-3 w-36 rounded bg-white/80" />
                                        <div className="mt-3 grid grid-cols-2 gap-2">
                                            {[1, 2, 3, 4].map((i) => (
                                                <div key={i} className="flex items-center gap-2 rounded bg-white/10 p-1.5">
                                                    <div className={`${form.data.cardStyle === 'rounded' ? 'rounded' : 'rounded-sm'} h-8 w-8 bg-white/15`} />
                                                    <div className="h-2 w-16 rounded bg-white/35" />
                                                </div>
                                            ))}
                                        </div>
                                        <div className="mt-4 grid grid-cols-3 gap-2">
                                            {[1, 2, 3].map((i) => (
                                                <div key={i} className="rounded-lg bg-white/[0.07] p-2">
                                                    <div className={`${form.data.cardStyle === 'rounded' ? 'rounded-md' : 'rounded-sm'} mb-2 aspect-square bg-white/10`} />
                                                    <div className="h-2 w-full rounded bg-white/35" />
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 border-t border-white/10 bg-black/50 px-4 py-3">
                                        <div className="h-8 w-8 rounded bg-white/10" />
                                        <div className="flex-1">
                                            <div className="mx-auto flex w-max items-center gap-2">
                                                <div className="h-2 w-2 rounded-full bg-white/30" />
                                                <div className="flex h-7 w-7 items-center justify-center rounded-full text-black" style={{ backgroundColor: liveAccent }}>
                                                    <svg viewBox="0 0 24 24" className="ml-0.5 h-3.5 w-3.5" fill="currentColor"><path d="m7.05 3.606 13.49 7.788a.7.7 0 0 1 0 1.212L7.05 20.394A.7.7 0 0 1 6 19.788V4.212a.7.7 0 0 1 1.05-.606Z" /></svg>
                                                </div>
                                                <div className="h-2 w-2 rounded-full bg-white/30" />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div className="mt-4 space-y-2 text-xs text-[#b3b3b3]">
                                    <p><span className="text-white">Theme:</span> {themes.find((t) => t.id === form.data.theme)?.label}</p>
                                    <p><span className="text-white">Accent:</span> {accentPresets.find((a) => a.id === form.data.accent)?.label} ({liveAccent})</p>
                                    <p><span className="text-white">Saved to:</span> your account (database)</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}

function previewBg(theme: AppearanceSettings['theme']): string {
    switch (theme) {
        case 'paper': return '#f0efec';
        case 'aurora': return '#0f1a1d';
        case 'sunset': return '#1a1412';
        default: return '#141414';
    }
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
    return (
        <section className="rounded-2xl border border-white/10 bg-[#151515] p-5">
            <h2 className="text-lg font-bold text-white">{title}</h2>
            <p className="mt-1 text-sm text-[#b3b3b3]">{description}</p>
            <div className="mt-5">{children}</div>
        </section>
    );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <label className="block">
            <span className="mb-2 block text-sm font-medium text-[#e6e6e6]">{label}</span>
            {children}
        </label>
    );
}

function Select({ value, onChange, options }: { value: string; onChange: (value: string) => void; options: Array<{ value: string; label: string }> }) {
    return (
        <select value={value} onChange={(e) => onChange(e.target.value)} className="h-11 w-full rounded-lg border border-white/10 bg-black/20 px-3 text-sm text-white outline-none focus:border-white/30">
            {options.map((option) => (
                <option key={option.value} value={option.value} className="bg-[#1a1a1a]">{option.label}</option>
            ))}
        </select>
    );
}

function ToggleRow({ label, description, checked, onChange }: { label: string; description: string; checked: boolean; onChange: (value: boolean) => void }) {
    return (
        <button type="button" onClick={() => onChange(!checked)} className="flex w-full items-start justify-between gap-4 rounded-xl border border-white/8 bg-white/[0.03] px-4 py-3 text-left hover:bg-white/[0.05]">
            <div>
                <p className="text-sm font-medium text-white">{label}</p>
                <p className="mt-1 text-xs leading-5 text-[#b3b3b3]">{description}</p>
            </div>
            <span className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full transition ${checked ? '' : 'bg-white/20'}`} style={checked ? { backgroundColor: 'var(--app-accent)' } : undefined}>
                <span className={`inline-block h-5 w-5 translate-y-0.5 rounded-full bg-white transition ${checked ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
            </span>
        </button>
    );
}

function ErrorText({ children }: { children: React.ReactNode }) {
    return <p className="mt-2 text-xs text-red-300">{children}</p>;
}
