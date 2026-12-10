import { Head, Link, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

type TutorialSettings = {
    theme: 'midnight' | 'paper' | 'aurora' | 'sunset' | 'ocean' | 'forest';
    accent: 'violet' | 'green' | 'blue' | 'pink' | 'orange' | 'custom';
    accentCustom: string;
};

type TutorialProps = {
    settings?: TutorialSettings;
};

const accentPresets: Record<string, string> = {
    violet: '#7c6aff',
    green: '#1db954',
    blue: '#4da3ff',
    pink: '#e65c9a',
    orange: '#f08a3a',
};

function resolveAccent(settings: TutorialSettings): string {
    if (settings.accent === 'custom' && /^#([0-9a-fA-F]{6})$/.test(settings.accentCustom)) {
        return settings.accentCustom;
    }

    return accentPresets[settings.accent] ?? '#7c6aff';
}

type ThemePalette = {
    bg: string;
    top: string;
    fg: string;
    muted: string;
    border: string;
    surface: string;
    hover: string;
    code: string;
    codeText: string;
};

const themePalettes: Record<TutorialSettings['theme'], ThemePalette> = {
    midnight: {
        bg: '#0b0b0b',
        top: '#161129',
        fg: '#ffffff',
        muted: '#b8b8b8',
        border: 'rgba(255,255,255,0.10)',
        surface: 'rgba(255,255,255,0.02)',
        hover: 'rgba(255,255,255,0.06)',
        code: 'rgba(0,0,0,0.25)',
        codeText: '#d7d7d7',
    },
    paper: {
        bg: '#f6f6f4',
        top: '#ffffff',
        fg: '#1f1f1f',
        muted: '#5c5c5c',
        border: 'rgba(0,0,0,0.10)',
        surface: 'rgba(0,0,0,0.02)',
        hover: 'rgba(0,0,0,0.05)',
        code: 'rgba(0,0,0,0.04)',
        codeText: '#2c2c2c',
    },
    aurora: {
        bg: '#071013',
        top: '#0c2024',
        fg: '#eaf8f5',
        muted: '#9fbcb7',
        border: 'rgba(234,248,245,0.10)',
        surface: 'rgba(234,248,245,0.02)',
        hover: 'rgba(234,248,245,0.06)',
        code: 'rgba(0,0,0,0.25)',
        codeText: '#d7ebe7',
    },
    sunset: {
        bg: '#140f0d',
        top: '#221410',
        fg: '#fff4ea',
        muted: '#c4b2a4',
        border: 'rgba(255,244,234,0.10)',
        surface: 'rgba(255,244,234,0.02)',
        hover: 'rgba(255,244,234,0.06)',
        code: 'rgba(0,0,0,0.25)',
        codeText: '#f0dfd2',
    },
    ocean: {
        bg: '#050d14',
        top: '#0a1c2c',
        fg: '#eaf4ff',
        muted: '#9db3c6',
        border: 'rgba(234,244,255,0.10)',
        surface: 'rgba(234,244,255,0.02)',
        hover: 'rgba(234,244,255,0.06)',
        code: 'rgba(0,0,0,0.25)',
        codeText: '#d7e6f5',
    },
    forest: {
        bg: '#09110d',
        top: '#0f1f16',
        fg: '#edf8f1',
        muted: '#a2baac',
        border: 'rgba(237,248,241,0.10)',
        surface: 'rgba(237,248,241,0.02)',
        hover: 'rgba(237,248,241,0.06)',
        code: 'rgba(0,0,0,0.25)',
        codeText: '#d9eadf',
    },
};

const jsonExample = `{
  "theme": "midnight",
  "accent": "custom",
  "accentCustom": "#7c6aff",
  "background": "mesh",
  "heroGlow": true,
  "density": "comfortable",
  "sidebar": "default",
  "nowPlayingPanel": true,
  "showQuickPicks": true,
  "showRecent": true,
  "showPlaylists": true,
  "showRecommendationTable": true,
  "cardStyle": "rounded",
  "font": "custom",
  "radius": "round",
  "glass": "normal",
  "showLeftSidebar": true,
  "homeSectionOrder": ["quick_picks", "recent", "playlists", "recommendations"],
  "leftPanelWidth": 320,
  "rightPanelWidth": 340,
  "sectionHeights": {
    "quick_picks": 180,
    "recent": 320,
    "playlists": 320,
    "recommendations": 420
  },
  "blockContainers": {
    "quick_picks": "main",
    "recent": "main",
    "playlists": "main",
    "recommendations": "main"
  },
  "customCss": "/* your CSS here */",
  "customFontName": "MyFont",
  "customFontData": "",
  "baseFontSize": 16,
  "contentMaxWidth": 1600,
  "songRowHeight": 56,
  "cardMinWidth": 180,
  "sectionGap": 24
}`;

const cssBasics = `/* Selector = what to style
   Property = what to change
   Value    = the new setting */

[data-section="top-bar"] {
  background: #111111;
}`;

const gradientExample = `/* Main panel: top-to-bottom gradient */
[data-section="main-panel"] {
  background: linear-gradient(180deg, #2b124c 0%, #120a1f 40%, #121212 100%) !important;
}

/* Top bar: left-to-right gradient */
[data-section="top-bar"] {
  background: linear-gradient(90deg, rgba(124,106,255,0.25), rgba(18,18,18,0.6)) !important;
}

/* Player bar: subtle gradient */
[data-section="player-bar"] {
  background: linear-gradient(90deg, #1a1a1a, #2a1240) !important;
}`;

const colorExample = `/* Change left sidebar background + text */
[data-section="left-sidebar"] {
  background: #0f172a !important;
  color: #e2e8f0;
}

/* Change song row hover color */
.group[role="button"]:hover {
  background: rgba(124, 106, 255, 0.18) !important;
}

/* Change section title color */
[data-section="main-panel"] h2 {
  color: #f9a8d4 !important;
}`;

const searchExample = `/* Search bar container */
[role="search"] {
  background: rgba(255,255,255,0.08) !important;
  box-shadow: 0 0 0 1px rgba(255,255,255,0.14);
}

/* Search input text */
[role="search"] input {
  color: #ffffff !important;
}

/* Search placeholder */
[role="search"] input::placeholder {
  color: #a3a3a3 !important;
}`;

const buttonExample = `/* Buttons inside the player bar */
[data-section="player-bar"] button {
  color: #f5f5f5;
}

/* Main play/pause button (common case) */
[data-section="player-bar"] button.rounded-full {
  box-shadow: 0 0 0 1px rgba(255,255,255,0.15);
}

/* Hover effect for buttons */
[data-section="top-bar"] button:hover {
  background: rgba(255,255,255,0.12) !important;
}`;

const songRowExample = `/* Song rows (search results / lists) */
.group[role="button"] {
  border-radius: 12px;
  margin-bottom: 4px;
}

/* Song row hover */
.group[role="button"]:hover {
  background: rgba(255, 255, 255, 0.08) !important;
}

/* Make song titles brighter */
.group[role="button"] p {
  color: #f3f4f6;
}`;

const panelExample = `/* Left sidebar */
[data-section="left-sidebar"] {
  background: #101018 !important;
}

/* Main panel */
[data-section="main-panel"] {
  background: #121212 !important;
}

/* Now Playing panel */
[data-section="now-playing-panel"] {
  background: #14141a !important;
}

/* Player bar */
[data-section="player-bar"] {
  background: rgba(0,0,0,0.92) !important;
  border-top: 1px solid rgba(255,255,255,0.08);
}`;

const glassExample = `/* Glassy top bar */
[data-section="top-bar"] {
  background: rgba(20, 20, 20, 0.35) !important;
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}

/* Glassy sidebar */
[data-section="left-sidebar"] {
  background: rgba(18, 18, 18, 0.45) !important;
  backdrop-filter: blur(10px);
}`;

const scrollbarExample = `/* Scrollbar (main content) */
#main-pane::-webkit-scrollbar {
  width: 10px;
}
#main-pane::-webkit-scrollbar-track {
  background: transparent;
}
#main-pane::-webkit-scrollbar-thumb {
  background: rgba(255,255,255,0.18);
  border-radius: 999px;
}
#main-pane::-webkit-scrollbar-thumb:hover {
  background: rgba(255,255,255,0.3);
}`;

const toc = [
    { id: 'json-theme', label: '1. JSON theme customization', depth: 0 },
    { id: 'json-export-import', label: '1.1 Export / import steps', depth: 1 },
    { id: 'json-example', label: '1.2 Example JSON', depth: 1 },
    { id: 'json-keys', label: '1.3 Key reference', depth: 1 },
    { id: 'css-basics-guide', label: '2. CSS basics', depth: 0 },
    { id: 'css-apply', label: '2.1 How to apply CSS', depth: 1 },
    { id: 'css-rule', label: '2.2 How a CSS rule works', depth: 1 },
    { id: 'css-selectors', label: '2.3 Useful selectors', depth: 1 },
    { id: 'recipes', label: '3. CSS recipes', depth: 0 },
    { id: 'recipe-gradient', label: '3.1 Make a gradient', depth: 1 },
    { id: 'recipe-colors', label: '3.2 Change colors of a specific element', depth: 1 },
    { id: 'recipe-search', label: '3.3 Style the search bar', depth: 1 },
    { id: 'recipe-buttons', label: '3.4 Style buttons', depth: 1 },
    { id: 'recipe-song-rows', label: '3.5 Style song rows', depth: 1 },
    { id: 'recipe-panels', label: '3.6 Style panels and player bar', depth: 1 },
    { id: 'recipe-glass', label: '3.7 Make a glass / blur effect', depth: 1 },
    { id: 'recipe-scrollbar', label: '3.8 Customize the scrollbar', depth: 1 },
    { id: 'per-section', label: '4. Per-section styling', depth: 0 },
    { id: 'per-section-selectors', label: '4.1 Section selectors', depth: 1 },
    { id: 'per-section-workflow', label: '4.2 One-section workflow', depth: 1 },
    { id: 'fonts', label: '5. Custom .ttf font', depth: 0 },
    { id: 'font-import', label: '5.1 Import steps', depth: 1 },
    { id: 'troubleshooting', label: '6. Troubleshooting', depth: 0 },
];

export default function SettingsThemeTutorial() {
    const { settings } = usePage<TutorialProps>().props;
    const activeSettings: TutorialSettings = settings ?? { theme: 'midnight', accent: 'violet', accentCustom: '#7c6aff' };
    const accent = resolveAccent(activeSettings);
    const palette = themePalettes[activeSettings.theme] ?? themePalettes.midnight;
    const [showBackToTop, setShowBackToTop] = useState(false);

    useEffect(() => {
        const onScroll = () => {
            setShowBackToTop(window.scrollY > 400);
        };

        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });

        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    const scrollToTop = () => {
        const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    };

    const shellStyle = {
        '--tut-fg': palette.fg,
        '--tut-muted': palette.muted,
        '--tut-border': palette.border,
        '--tut-surface': palette.surface,
        '--tut-hover': palette.hover,
        '--tut-code': palette.code,
        '--tut-code-text': palette.codeText,
        '--app-accent': accent,
        backgroundColor: palette.bg,
        backgroundImage: [
            `radial-gradient(ellipse 70% 42% at 18% 0%, ${accent}33, transparent 62%)`,
            `radial-gradient(ellipse 55% 34% at 82% 8%, ${accent}1f, transparent 60%)`,
            `linear-gradient(180deg, ${palette.top} 0%, ${palette.bg} 58%, ${palette.bg} 100%)`,
        ].join(', '),
    } as React.CSSProperties;

    return (
        <>
            <Head title="Theme & CSS Tutorial — Custify" />
            <div className="min-h-screen text-[var(--tut-fg)] antialiased" style={shellStyle}>
                <div className="relative mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
                    <div className="mb-10 border-b border-[var(--tut-border)] pb-8">
                        <div className="mb-4 flex flex-wrap items-center gap-3">
                            <Link href="/settings" className="inline-flex items-center gap-2 rounded-full border border-[var(--tut-border)] bg-[var(--tut-surface)] px-3 py-2 text-sm font-medium text-[var(--tut-muted)] transition hover:bg-[var(--tut-hover)] hover:text-[var(--tut-fg)]">
                                <span aria-hidden="true">←</span>
                                Back to settings
                            </Link>
                            <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-full border border-[var(--tut-border)] bg-[var(--tut-surface)] px-3 py-2 text-sm font-medium text-[var(--tut-muted)] transition hover:bg-[var(--tut-hover)] hover:text-[var(--tut-fg)]">
                                Open player
                            </Link>
                        </div>
                        <p className="text-xs font-semibold tracking-[0.24em] text-[var(--tut-muted)] uppercase">Custify Docs</p>
                        <h1 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">Customize your theme</h1>
                        <p className="mt-4 max-w-2xl text-base leading-7 text-[var(--tut-muted)]">
                            A practical guide to making Custify yours. Use JSON for full theme snapshots, or CSS for small visual tweaks like gradients, colors, and spacing.
                        </p>
                        <div className="mt-5 flex flex-wrap gap-2 text-xs text-[var(--tut-muted)]">
                            <span className="rounded-full border border-[var(--tut-border)] bg-[var(--tut-surface)] px-3 py-1.5">Beginner friendly</span>
                            <span className="rounded-full border border-[var(--tut-border)] bg-[var(--tut-surface)] px-3 py-1.5">Copy-paste examples</span>
                            <span className="rounded-full border border-[var(--tut-border)] bg-[var(--tut-surface)] px-3 py-1.5">Per-section selectors</span>
                        </div>
                    </div>

                    <div className="grid gap-10 lg:grid-cols-[260px_minmax(0,1fr)]">
                        <aside className="lg:sticky lg:top-6 lg:self-start">
                            <div className="rounded-2xl border border-[var(--tut-border)] bg-[var(--tut-surface)] p-4 backdrop-blur-sm">
                                <p className="text-sm font-semibold text-[var(--tut-fg)]">Contents</p>
                                <nav className="mt-3 space-y-1" aria-label="Tutorial sections">
                                    {toc.map((item) => (
                                        <a
                                            key={item.id}
                                            href={`#${item.id}`}
                                            className={`block rounded-md px-2 py-1.5 text-sm transition hover:bg-[var(--tut-hover)] hover:text-[var(--tut-fg)] ${item.depth ? 'ml-4 text-[13px] text-[var(--tut-muted)]' : 'font-medium text-[var(--tut-fg)]'}`}
                                        >
                                            {item.label}
                                        </a>
                                    ))}
                                </nav>
                            </div>
                        </aside>

                        <div className="space-y-2">
                            <DocSection id="json-theme" title="JSON theme customization" description="JSON is the full snapshot of your theme. Best for backups, sharing, or making many changes at once.">
                                <DocSub id="json-export-import" title="Export / import steps" />
                                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-7 text-[var(--tut-muted)]">
                                    <li>Open <span className="text-[var(--tut-fg)]">Settings → Custom theme &amp; fonts</span>.</li>
                                    <li>Click <span className="text-[var(--tut-fg)]">Export theme JSON</span> to download your current theme.</li>
                                    <li>Edit the <InlineCode>.json</InlineCode> file in any text editor.</li>
                                    <li>Click <span className="text-[var(--tut-fg)]">Import theme JSON</span> and choose your file.</li>
                                    <li>Click <span className="text-[var(--tut-fg)]">Save settings</span>.</li>
                                </ol>

                                <DocSub id="json-example" title="Example JSON" />
                                <p className="mt-3 text-sm leading-7 text-[var(--tut-muted)]">You don’t need every key. Missing values fall back to defaults.</p>
                                <CodeBlock code={jsonExample} />

                                <DocSub id="json-keys" title="Key reference" />
                                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                    <KeyCard name="theme / accent / accentCustom / background" desc="Visual style and accent color. Use accent: 'custom' with accentCustom: '#RRGGBB'." />
                                    <KeyCard name="font / customFontName / customFontData" desc="Font selection. Use custom + .ttf import for your own font." />
                                    <KeyCard name="baseFontSize / cardMinWidth / songRowHeight / sectionGap / contentMaxWidth" desc="Sizing controls for text, cards, song rows, spacing, and max content width." />
                                    <KeyCard name="homeSectionOrder / blockContainers / sectionHeights / panel widths" desc="Layout order, container placement, and panel/section sizes." />
                                    <KeyCard name="show* / nowPlayingPanel / heroGlow / density / radius / glass" desc="Visibility and UI style toggles." />
                                    <KeyCard name="customCss" desc="Custom CSS applied on the dashboard (great for gradients and per-element colors)." />
                                </div>
                            </DocSection>

                            <DocSection id="css-basics-guide" title="CSS basics" description="CSS is best for visual tweaks. You can change one element without replacing your whole theme.">
                                <DocSub id="css-apply" title="How to apply CSS" />
                                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-7 text-[var(--tut-muted)]">
                                    <li>Open <span className="text-[var(--tut-fg)]">Settings → Custom theme &amp; fonts</span>.</li>
                                    <li>Paste CSS into <span className="text-[var(--tut-fg)]">Custom CSS (advanced)</span>.</li>
                                    <li>Click <span className="text-[var(--tut-fg)]">Save settings</span>.</li>
                                    <li>Refresh/open the Dashboard.</li>
                                </ol>
                                <Tip>Change one thing at a time. If a style doesn’t apply, add <InlineCode>!important</InlineCode> to the end of the value.</Tip>

                                <DocSub id="css-rule" title="How a CSS rule works" />
                                <p className="mt-3 text-sm leading-7 text-[var(--tut-muted)]">
                                    A rule has 3 parts: a <span className="text-[var(--tut-fg)]">selector</span> (what to style), a <span className="text-[var(--tut-fg)]">property</span> (what to change), and a <span className="text-[var(--tut-fg)]">value</span> (the new setting).
                                </p>
                                <CodeBlock code={cssBasics} />

                                <DocSub id="css-selectors" title="Useful selectors" />
                                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                    <KeyCard name='[data-section="top-bar"]' desc="Top navigation/search/header." />
                                    <KeyCard name='[data-section="left-sidebar"]' desc="Left sidebar / library." />
                                    <KeyCard name='[data-section="main-panel"]' desc="Main center panel." />
                                    <KeyCard name='[data-section="now-playing-panel"]' desc="Right Now Playing panel." />
                                    <KeyCard name='[data-section="player-bar"]' desc="Bottom player bar." />
                                    <KeyCard name="#main-pane / [role='search'] / .group[role='button']" desc="Main scroll area, search bar, and song rows." />
                                </div>
                            </DocSection>

                            <DocSection id="recipes" title="CSS recipes" description="Copy a recipe, paste it into Custom CSS, then tweak the values. These are safe starting points.">
                                <DocSub id="recipe-gradient" title="Make a gradient" />
                                <p className="mt-3 text-sm leading-7 text-[var(--tut-muted)]">
                                    Use <InlineCode>linear-gradient(direction, color1, color2, ...)</InlineCode>. <InlineCode>180deg</InlineCode> goes top-to-bottom, <InlineCode>90deg</InlineCode> goes left-to-right.
                                </p>
                                <CodeBlock code={gradientExample} />

                                <DocSub id="recipe-colors" title="Change colors of a specific element" />
                                <p className="mt-3 text-sm leading-7 text-[var(--tut-muted)]">
                                    Pick the element’s selector, then change <InlineCode>background</InlineCode> (background color) or <InlineCode>color</InlineCode> (text color).
                                </p>
                                <CodeBlock code={colorExample} />

                                <DocSub id="recipe-search" title="Style the search bar" />
                                <p className="mt-3 text-sm leading-7 text-[var(--tut-muted)]">Targets the top search container and its input.</p>
                                <CodeBlock code={searchExample} />

                                <DocSub id="recipe-buttons" title="Style buttons" />
                                <p className="mt-3 text-sm leading-7 text-[var(--tut-muted)]">Useful for hover states and making controls feel more custom.</p>
                                <CodeBlock code={buttonExample} />

                                <DocSub id="recipe-song-rows" title="Style song rows" />
                                <p className="mt-3 text-sm leading-7 text-[var(--tut-muted)]">Affects song rows in lists/search results.</p>
                                <CodeBlock code={songRowExample} />

                                <DocSub id="recipe-panels" title="Style panels and player bar" />
                                <p className="mt-3 text-sm leading-7 text-[var(--tut-muted)]">Use this when you want each main area to have its own color.</p>
                                <CodeBlock code={panelExample} />

                                <DocSub id="recipe-glass" title="Make a glass / blur effect" />
                                <p className="mt-3 text-sm leading-7 text-[var(--tut-muted)]">Use a semi-transparent background plus <InlineCode>backdrop-filter</InlineCode>.</p>
                                <CodeBlock code={glassExample} />

                                <DocSub id="recipe-scrollbar" title="Customize the scrollbar" />
                                <p className="mt-3 text-sm leading-7 text-[var(--tut-muted)]">Works in Chromium-based browsers (Chrome/Edge/Brave).</p>
                                <CodeBlock code={scrollbarExample} />
                            </DocSection>

                            <DocSection id="per-section" title="Per-section styling" description="The easiest way to customize one area at a time is to target its data-section selector.">
                                <DocSub id="per-section-selectors" title="Section selectors" />
                                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                    <KeyCard name='[data-section="top-bar"]' desc="Top navigation/search/header." />
                                    <KeyCard name='[data-section="left-sidebar"]' desc="Left sidebar / library." />
                                    <KeyCard name='[data-section="main-panel"]' desc="Main center panel." />
                                    <KeyCard name='[data-section="home-quick-picks"]' desc="Quick picks section." />
                                    <KeyCard name='[data-section="home-playlists"]' desc="Playlists / top tracks section." />
                                    <KeyCard name='[data-section="home-recent"]' desc="Recently played section." />
                                    <KeyCard name='[data-section="home-recommendations"]' desc="Recommendations table section." />
                                    <KeyCard name='[data-section="now-playing-panel"]' desc="Right Now Playing panel." />
                                    <KeyCard name='[data-section="player-bar"]' desc="Bottom player bar." />
                                </div>

                                <DocSub id="per-section-workflow" title="One-section workflow" />
                                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-7 text-[var(--tut-muted)]">
                                    <li>Pick one selector from the list above.</li>
                                    <li>Copy a recipe from the CSS recipes section.</li>
                                    <li>Replace the selector with your chosen section selector.</li>
                                    <li>Save settings and refresh the dashboard.</li>
                                    <li>If it affects too much, add a more specific target (like <InlineCode>button</InlineCode>, <InlineCode>img</InlineCode>, or <InlineCode>p</InlineCode>).</li>
                                </ol>
                            </DocSection>

                            <DocSection id="fonts" title="Custom .ttf font" description="Import a local .ttf font from Settings to use it across the dashboard.">
                                <DocSub id="font-import" title="Import steps" />
                                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-7 text-[var(--tut-muted)]">
                                    <li>Open <span className="text-[var(--tut-fg)]">Settings → Custom theme &amp; fonts</span>.</li>
                                    <li>Click <span className="text-[var(--tut-fg)]">Import .ttf font</span>.</li>
                                    <li>Make sure font is set to <span className="text-[var(--tut-fg)]">Custom imported font</span>.</li>
                                    <li>Click <span className="text-[var(--tut-fg)]">Save settings</span>.</li>
                                </ol>
                                <p className="mt-3 text-sm leading-7 text-[var(--tut-muted)]">Very large font files may fail to save due to size limits.</p>
                            </DocSection>

                            <DocSection id="troubleshooting" title="Troubleshooting" description="Quick fixes for common issues.">
                                <div className="mt-4 grid gap-3">
                                    <KeyCard name="My CSS didn’t change anything" desc="Check the selector, save settings, then refresh the dashboard. Add !important if the built-in style is overriding yours." />
                                    <KeyCard name="My gradient looks flat" desc="Make sure you used background (not color) and include at least two colors." />
                                    <KeyCard name="I broke my theme" desc="Use Reset to defaults in Settings, or import a previously exported JSON backup." />
                                    <KeyCard name="Only one part should change" desc="Use a specific data-section selector first, then target an inner element like button, p, img, or input." />
                                </div>
                            </DocSection>
                        </div>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={scrollToTop}
                    aria-label="Return to top"
                    title="Return to top"
                    className={`group fixed right-4 bottom-4 z-50 inline-flex h-11 w-11 items-center justify-center rounded-full border shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 sm:right-6 sm:bottom-6 ${showBackToTop ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'}`}
                    style={{ borderColor: 'color-mix(in srgb, var(--app-accent) 45%, transparent)', backgroundColor: 'color-mix(in srgb, var(--app-accent) 18%, var(--tut-surface))', color: 'var(--tut-fg)' }}
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 19V5" />
                        <path d="m5 12 7-7 7 7" />
                    </svg>
                </button>
            </div>
        </>
    );
}

function DocSection({ id, title, description, children }: { id: string; title: string; description: string; children: React.ReactNode }) {
    return (
        <section id={id} className="scroll-mt-6 border-b border-[var(--tut-border)] px-0 py-7">
            <h2 className="text-2xl font-bold tracking-tight text-[var(--tut-fg)]">{title}</h2>
            <p className="mt-2 max-w-3xl text-sm leading-7 text-[var(--tut-muted)]">{description}</p>
            <div className="mt-5">{children}</div>
        </section>
    );
}

function DocSub({ id, title }: { id: string; title: string }) {
    return <h3 id={id} className="scroll-mt-6 mt-8 text-base font-semibold text-[var(--tut-fg)] first:mt-0">{title}</h3>;
}

function InlineCode({ children }: { children: React.ReactNode }) {
    return <code className="rounded bg-[var(--tut-hover)] px-1.5 py-0.5 text-xs text-[var(--tut-fg)]">{children}</code>;
}

function KeyCard({ name, desc }: { name: string; desc: string }) {
    return (
        <div className="rounded-xl border border-[var(--tut-border)] bg-[var(--tut-surface)] p-4">
            <p className="font-mono text-xs text-[var(--tut-fg)]">{name}</p>
            <p className="mt-2 text-sm leading-6 text-[var(--tut-muted)]">{desc}</p>
        </div>
    );
}

function CodeBlock({ code }: { code: string }) {
    return (
        <div className="mt-4 overflow-hidden rounded-xl border border-[var(--tut-border)] bg-[var(--tut-code)]">
            <div className="border-b border-[var(--tut-border)] px-4 py-2 text-[11px] font-medium tracking-wide text-[var(--tut-muted)] uppercase">Example</div>
            <pre className="overflow-x-auto whitespace-pre-wrap break-words p-4 text-xs leading-6 text-[var(--tut-code-text)]"><code>{code}</code></pre>
        </div>
    );
}

function Tip({ children }: { children: React.ReactNode }) {
    return (
        <div
            className="mt-4 rounded-xl border px-4 py-3 text-sm leading-6 text-[var(--tut-fg)]"
            style={{ borderColor: 'color-mix(in srgb, var(--app-accent) 30%, transparent)', backgroundColor: 'color-mix(in srgb, var(--app-accent) 12%, transparent)' }}
        >
            {children}
        </div>
    );
}
