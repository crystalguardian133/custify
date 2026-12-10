import { Head, Link, router, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SharedProps } from '@/types';
import { makeEcho } from '@/echo';
import { activeLyricIndex, parseLrc, type LyricLine } from '@/lib/lyrics';

type SpotifyImage = { url?: string; width?: number; height?: number };
type SpotifyArtist = { id?: string; name?: string };
type SpotifyAlbum = { id?: string; name?: string; images?: SpotifyImage[]; uri?: string };
type SpotifyTrack = {
    id?: string;
    name?: string;
    uri?: string;
    duration_ms?: number;
    artists?: SpotifyArtist[];
    album?: SpotifyAlbum;
    external_urls?: { spotify?: string };
};
type SpotifyPlaylist = {
    id?: string;
    name?: string;
    uri?: string;
    images?: SpotifyImage[];
    tracks?: { total?: number };
    external_urls?: { spotify?: string };
    owner?: { display_name?: string };
};
type SpotifyDevice = { id?: string; is_active?: boolean; is_private_session?: boolean; is_restricted?: boolean; name?: string; type?: string; volume_percent?: number; supports_volume?: boolean };
type Playback = {
    is_playing?: boolean;
    progress_ms?: number;
    item?: SpotifyTrack | null;
    device?: SpotifyDevice;
    shuffle_state?: boolean;
    repeat_state?: 'off' | 'context' | 'track' | string;
    context?: { uri?: string; type?: string } | null;
} | null;
type RecentlyPlayedItem = { track?: SpotifyTrack; played_at?: string };
type SpotifyProfile = {
    id?: string;
    display_name?: string;
    email?: string;
    country?: string;
    product?: string;
    followers?: { total?: number };
    images?: SpotifyImage[];
    external_urls?: { spotify?: string };
} | null;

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

type UiConfig = {
    version: number;
    modules: UiModules;
    keybinds: UiKeybinds;
};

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

type DashboardProps = SharedProps & {
    appearance?: AppearanceSettings;
    spotify: {
        connected: boolean;
        is_premium?: boolean;
        profile: SpotifyProfile;
        playback: Playback;
        devices: SpotifyDevice[];
        playlists: SpotifyPlaylist[];
        topTracks: SpotifyTrack[];
        recentlyPlayed: RecentlyPlayedItem[];
        error: string | null;
    };
};

type NavKey = 'home' | 'search' | 'browse' | 'collection';

type CollectionRef = { type: 'playlist' | 'album' | 'liked'; id: string; name: string; image?: string | null; uri?: string | null; owner?: string | null };
type CollectionDetail = any;
type CollectionTrackItem = { added_at?: string; track?: SpotifyTrack & { is_local?: boolean; is_playable?: boolean; explicit?: boolean } | null };

type SearchResults = {
    tracks?: { items?: SpotifyTrack[] };
    artists?: { items?: Array<{ id?: string; name?: string; images?: SpotifyImage[]; uri?: string }> };
    albums?: { items?: Array<{ id?: string; name?: string; images?: SpotifyImage[]; uri?: string; artists?: SpotifyArtist[] }> };
    playlists?: { items?: SpotifyPlaylist[] };
};

declare global {
    interface Window {
        onSpotifyWebPlaybackSDKReady?: () => void;
        Spotify?: any;
    }
}

const DEFAULT_APPEARANCE: AppearanceSettings = {
    theme: 'midnight',
    accent: 'violet',
    accentCustom: '#7c6aff',
    background: 'gradient',
    heroGlow: true,
    density: 'comfortable',
    sidebar: 'default',
    nowPlayingPanel: true,
    showQuickPicks: true,
    showRecent: true,
    showPlaylists: true,
    showRecommendationTable: true,
    cardStyle: 'square',
    font: 'sora',
    radius: 'medium',
    glass: 'normal',
    showLeftSidebar: true,
    homeSectionOrder: ['quick_picks', 'recent', 'playlists', 'recommendations'],
    leftPanelWidth: 320,
    rightPanelWidth: 340,
    sectionHeights: { quick_picks: 180, recent: 320, playlists: 320, recommendations: 420 },
    blockContainers: { quick_picks: 'main', recent: 'main', playlists: 'main', recommendations: 'main' },
    customCss: '',
    customFontName: '',
    customFontData: '',
    baseFontSize: 16,
    contentMaxWidth: 1600,
    songRowHeight: 56,
    cardMinWidth: 180,
    sectionGap: 24,
    ui: {
        version: 1,
        modules: {
            topBar: true,
            searchBar: true,
            navControls: true,
            leftSidebar: true,
            mainPanel: true,
            nowPlayingPanel: true,
            playerBar: true,
            playerControls: true,
            progressBar: true,
            volume: true,
            lyricsButton: true,
            fullscreenButton: true,
            devicePicker: true,
            queueButton: true,
        },
        keybinds: {
            playPause: 'Space',
            next: 'Shift+ArrowRight',
            previous: 'Shift+ArrowLeft',
            seekForward: 'ArrowRight',
            seekBack: 'ArrowLeft',
            toggleFullscreen: 'f',
            toggleLyrics: 'l',
            focusSearch: '/',
        },
    },
};

function resolveAccent(settings: AppearanceSettings): string {
    if (settings.accent === 'custom' && /^#([0-9a-fA-F]{6})$/.test(settings.accentCustom)) return settings.accentCustom;
    const map: Record<string, string> = { violet: '#7c6aff', green: '#1db954', blue: '#4da3ff', pink: '#e65c9a', orange: '#f08a3a' };
    return map[settings.accent] ?? '#7c6aff';
}

function normalizeAppearance(input?: Partial<AppearanceSettings> | null): AppearanceSettings {
    const merged = { ...DEFAULT_APPEARANCE, ...(input ?? {}) } as AppearanceSettings;
    const ui = (input?.ui ?? {}) as Partial<UiConfig>;
    const modules = (ui.modules ?? {}) as Partial<UiModules>;
    const keybinds = (ui.keybinds ?? {}) as Partial<UiKeybinds>;
    merged.ui = {
        version: 1,
        modules: { ...DEFAULT_APPEARANCE.ui.modules, ...modules },
        keybinds: { ...DEFAULT_APPEARANCE.ui.keybinds, ...keybinds },
    };
    // legacy sync
    merged.showLeftSidebar = merged.ui.modules.leftSidebar;
    merged.nowPlayingPanel = merged.ui.modules.nowPlayingPanel;
    return merged;
}

export default function Dashboard() {
    const { auth, spotify, flash, appearance } = usePage<DashboardProps>().props;
    const baseSettings = normalizeAppearance(appearance);
    const [localSettings, setLocalSettings] = useState<AppearanceSettings>(baseSettings);
    useEffect(() => { setLocalSettings(normalizeAppearance(appearance)); }, [appearance]);
    const settings = localSettings;
    const accent = resolveAccent(settings);
    const [layoutEditing, setLayoutEditing] = useState(false);
    const [savingLayout, setSavingLayout] = useState(false);
    const saveLayoutSettings = async (next: AppearanceSettings) => {
        setSavingLayout(true);
        try {
            await window.fetch('/settings', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-XSRF-TOKEN': getXsrfToken(), 'X-Requested-With': 'XMLHttpRequest' },
                credentials: 'same-origin',
                body: JSON.stringify(next),
            });
        } catch {
            // ignore; local preview still applied
        } finally {
            setSavingLayout(false);
        }
    };
    const user = auth.user;
    const [busy, setBusy] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [query, setQuery] = useState('');
    const [nav, setNav] = useState<NavKey>('home');
    const [selectedCollection, setSelectedCollection] = useState<CollectionRef | null>(null);
    const [collectionDetail, setCollectionDetail] = useState<CollectionDetail | null>(null);
    const [collectionTracks, setCollectionTracks] = useState<CollectionTrackItem[]>([]);
    const [collectionTracksTotal, setCollectionTracksTotal] = useState(0);
    const [collectionLoading, setCollectionLoading] = useState(false);
    const [collectionError, setCollectionError] = useState<string | null>(null);
    const [collectionTracksError, setCollectionTracksError] = useState<{ status?: number; message: string; reason?: string | null; reauthRequired?: boolean } | null>(null);
    const [collectionOffset, setCollectionOffset] = useState(0);
    const [collectionHasMore, setCollectionHasMore] = useState(false);
    const [collectionSort, setCollectionSort] = useState<'default' | 'title' | 'album' | 'added' | 'duration'>('default');
    const [collectionSortDir, setCollectionSortDir] = useState<'asc' | 'desc'>('asc');
    const [collectionView, setCollectionView] = useState<'list' | 'compact'>(() => { try { return (localStorage.getItem('custify.collectionView') as 'list'|'compact') || 'list'; } catch { return 'list'; } });
    const [collectionRowMenu, setCollectionRowMenu] = useState<{ idx: number; x: number; y: number } | null>(null);
    const [savedTrackIds, setSavedTrackIds] = useState<Record<string, boolean>>({});
    const [collectionFollowed, setCollectionFollowed] = useState<boolean | null>(null);
    const collectionColorRef = useRef<Map<string, string>>(new Map());
    const [collectionColor, setCollectionColor] = useState<string>('#3b3b3b');
    const [filter, setFilter] = useState<'all' | 'music' | 'podcasts'>('all');
    const [playback, setPlayback] = useState<Playback>(spotify.playback ?? null);
    const [devices, setDevices] = useState<SpotifyDevice[]>(spotify.devices ?? []);
    const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
    const [webPlayerReady, setWebPlayerReady] = useState(false);
    const [webPlayerDeviceId, setWebPlayerDeviceId] = useState<string | null>(null);
    const [searchResults, setSearchResults] = useState<SearchResults | null>(null);
    const [searchLoading, setSearchLoading] = useState(false);
    const [searchError, setSearchError] = useState<string | null>(null);
    const [predictiveOpen, setPredictiveOpen] = useState(false);
    const [queueItems, setQueueItems] = useState<SpotifyTrack[]>([]);
    const [queueLoading, setQueueLoading] = useState(false);

    type LyricsResult = { found: boolean; instrumental?: boolean; synced?: string | null; plain?: string | null; source?: string; message?: string };
    const lyricsCacheRef = useRef<Map<string, LyricsResult>>(new Map());
    const lyricsAbortRef = useRef<AbortController | null>(null);
    const lyricsReqTrackRef = useRef<string | null>(null);
    const [lyrics, setLyrics] = useState<LyricsResult | null>(null);
    const [lyricsLoading, setLyricsLoading] = useState(false);
    const [lyricsError, setLyricsError] = useState<string | null>(null);
    const [lyricsViewOpen, setLyricsViewOpen] = useState(false);
    const [fullscreenOpen, setFullscreenOpen] = useState(false);
    const [lyricsTextSize, setLyricsTextSize] = useState<'sm' | 'md' | 'lg'>('md');
    const [lyricsOffsetMs, setLyricsOffsetMs] = useState(0); // session-only
    const [lyricsManualScrollUntil, setLyricsManualScrollUntil] = useState(0);
    const [livePositionMs, setLivePositionMs] = useState(0);
    const lyricsListRef = useRef<HTMLDivElement | null>(null);
    const fullscreenRef = useRef<HTMLDivElement | null>(null);
    const lastPositionRef = useRef<{ ms: number; at: number; playing: boolean }>({ ms: 0, at: Date.now(), playing: false });
    const [fsIdle, setFsIdle] = useState(false);
    const fsIdleTimerRef = useRef<number | null>(null);
    const wakeLockRef = useRef<any>(null);
    const [fsShowLyrics, setFsShowLyrics] = useState(true);
    const [fsDevicePickerOpen, setFsDevicePickerOpen] = useState(false);
    const [nowPlayingOpen, setNowPlayingOpen] = useState<boolean>(settings.nowPlayingPanel);
    const [libraryMode, setLibraryMode] = useState<'collapsed' | 'default' | 'expanded'>(settings.sidebar);
    const [theme, setTheme] = useState<AppearanceSettings['theme']>(settings.theme);
    useEffect(() => { setTheme(settings.theme); }, [settings.theme]);
    const [leftWidth, setLeftWidth] = useState<number>(() => {
        const fromSettings = Number((appearance as any)?.leftPanelWidth);
        if (fromSettings >= 72 && fromSettings <= 520) return fromSettings;
        try { const v = Number(localStorage.getItem('custify.leftWidth')); if (v >= 72 && v <= 520) return v; } catch {}
        return settings.sidebar === 'collapsed' ? 72 : settings.sidebar === 'expanded' ? 420 : 320;
    });
    const [rightWidth, setRightWidth] = useState<number>(() => {
        const fromSettings = Number((appearance as any)?.rightPanelWidth);
        if (fromSettings >= 240 && fromSettings <= 520) return fromSettings;
        try { const v = Number(localStorage.getItem('custify.rightWidth')); if (v >= 240 && v <= 520) return v; } catch {}
        return 320;
    });
    const [draggingPanel, setDraggingPanel] = useState<'left' | 'right' | null>(null);
    const dragRef = useRef<{ panel: 'left' | 'right'; startX: number; startWidth: number } | null>(null);
    const leftWidthRef = useRef(leftWidth);
    const rightWidthRef = useRef(rightWidth);
    useEffect(() => { leftWidthRef.current = leftWidth; }, [leftWidth]);
    useEffect(() => { rightWidthRef.current = rightWidth; }, [rightWidth]);
    const webPlayerRef = useRef<any>(null);
    const searchInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => { setNowPlayingOpen(settings.nowPlayingPanel); }, [settings.nowPlayingPanel]);
    useEffect(() => { setLibraryMode(settings.sidebar); }, [settings.sidebar]);
    useEffect(() => { setTheme(settings.theme); }, [settings.theme]);

    useEffect(() => { try { localStorage.setItem('custify.nowPlayingOpen', nowPlayingOpen ? '1' : '0'); } catch {} }, [nowPlayingOpen]);
    useEffect(() => { try { localStorage.setItem('custify.libraryMode', libraryMode); } catch {} }, [libraryMode]);
    useEffect(() => { try { localStorage.setItem('custify.leftWidth', String(leftWidth)); } catch {} }, [leftWidth]);
    useEffect(() => { try { localStorage.setItem('custify.rightWidth', String(rightWidth)); } catch {} }, [rightWidth]);
    useEffect(() => {
        try { localStorage.setItem('custify.theme', theme); } catch {}
        document.documentElement.dataset.theme = theme === 'paper' ? 'paper' : theme === 'aurora' ? 'aurora' : theme === 'sunset' ? 'sunset' : '';
        document.documentElement.style.setProperty('--app-accent', accent);
    }, [theme, accent]);

    useEffect(() => {
        if (!draggingPanel) return;
        const onMove = (e: MouseEvent) => {
            const drag = dragRef.current;
            if (!drag) return;
            if (drag.panel === 'left') {
                const raw = Math.min(520, Math.max(72, drag.startWidth + (e.clientX - drag.startX)));
                const snapped = [72, 280, 320, 360, 420, 520].reduce((best, p) => Math.abs(p - raw) < 14 ? p : best, snap(raw, 8));
                setLeftWidth(snapped);
            } else {
                const raw = Math.min(520, Math.max(240, drag.startWidth - (e.clientX - drag.startX)));
                const snapped = [280, 320, 340, 360, 420, 520].reduce((best, p) => Math.abs(p - raw) < 14 ? p : best, snap(raw, 8));
                setRightWidth(snapped);
            }
        };
        const onUp = () => {
            setDraggingPanel(null);
            dragRef.current = null;
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
            // Persist panel widths
            setLocalSettings((prev) => {
                const next = { ...prev, leftPanelWidth: leftWidthRef.current, rightPanelWidth: rightWidthRef.current };
                void saveLayoutSettings(next);
                return next;
            });
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
    }, [draggingPanel]);

    const currentTrack = playback?.item ?? null;
    const isPlaying = playback?.is_playing ?? false;

    const parsedLyrics = useMemo(() => {
        if (!lyrics?.synced) return { lines: [] as LyricLine[], offsetMs: 0 };
        return parseLrc(lyrics.synced);
    }, [lyrics?.synced]);
    const activeLineIndex = useMemo(
        () => activeLyricIndex(parsedLyrics.lines, livePositionMs, parsedLyrics.offsetMs + lyricsOffsetMs),
        [parsedLyrics, livePositionMs, lyricsOffsetMs],
    );
    const activeLyricLine = activeLineIndex >= 0 ? parsedLyrics.lines[activeLineIndex] : null;
    const nextLyricLine = activeLineIndex >= 0 ? parsedLyrics.lines[activeLineIndex + 1] ?? null : (parsedLyrics.lines[0] ?? null);
    const displayName = spotify.profile?.display_name ?? user?.name ?? 'User';
    const avatarUrl = spotify.profile?.images?.[0]?.url ?? user?.spotify_avatar ?? null;

    const [libraryQuery, setLibraryQuery] = useState('');
    const playlists = useMemo(() => {
        const q = libraryQuery.trim().toLowerCase();
        const list = q ? spotify.playlists.filter((p) => (p.name ?? '').toLowerCase().includes(q)) : spotify.playlists;
        return list;
    }, [libraryQuery, spotify.playlists]);

    const tracks = useMemo(() => spotify.topTracks, [spotify.topTracks]);

    const recentItems = spotify.recentlyPlayed.length > 0 ? spotify.recentlyPlayed : spotify.topTracks.map((t) => ({ track: t }));

    const pollTimer = useRef<number | null>(null);
    const busyRef = useRef<string | null>(null);
    busyRef.current = busy;
    const lastAutoAdvanceTrackRef = useRef<string | null>(null);
    const playbackRef = useRef<Playback>(null);
    playbackRef.current = playback;
    const isPlayingRef = useRef(false);
    isPlayingRef.current = isPlaying;
    const fullscreenOpenRef = useRef(false);
    fullscreenOpenRef.current = fullscreenOpen;
    const rightOpenRef = useRef(false);
    rightOpenRef.current = nowPlayingOpen;
    const nowPlayingOpenRef = useRef(false);
    nowPlayingOpenRef.current = nowPlayingOpen;

    const activeDevice = useMemo(() => devices.find((d) => d.is_active) ?? devices[0] ?? null, [devices]);
    const targetDeviceId = selectedDeviceId || activeDevice?.id || '';

    useEffect(() => {
        const ms = playback?.progress_ms ?? 0;
        const playing = !!playback?.is_playing;
        lastPositionRef.current = { ms, at: Date.now(), playing };
        setLivePositionMs(ms);
    }, [playback?.progress_ms, playback?.is_playing, currentTrack?.id]);

    useEffect(() => {
        const shouldTick = (!!playback?.is_playing) && (lyricsViewOpen || fullscreenOpen || nowPlayingOpen);
        if (!shouldTick) return;
        let raf = 0;
        const tick = () => {
            if (document.hidden) {
                raf = window.requestAnimationFrame(tick);
                return;
            }
            const ref = lastPositionRef.current;
            const next = ref.playing ? ref.ms + (Date.now() - ref.at) : ref.ms;
            setLivePositionMs(next);
            raf = window.requestAnimationFrame(tick);
        };
        raf = window.requestAnimationFrame(tick);
        const onVis = () => {
            if (!document.hidden) {
                // resync base to avoid jump
                const ref = lastPositionRef.current;
                lastPositionRef.current = { ...ref, at: Date.now(), ms: ref.playing ? ref.ms + 0 : ref.ms };
            }
        };
        document.addEventListener('visibilitychange', onVis);
        return () => {
            window.cancelAnimationFrame(raf);
            document.removeEventListener('visibilitychange', onVis);
        };
    }, [playback?.is_playing, lyricsViewOpen, fullscreenOpen, nowPlayingOpen, currentTrack?.id]);

    useEffect(() => {
        setPlayback(spotify.playback ?? null);
        setDevices(spotify.devices ?? []);
    }, [spotify.playback, spotify.devices]);

    useEffect(() => {
        if (!selectedDeviceId && activeDevice?.id) {
            setSelectedDeviceId(activeDevice.id);
        }
    }, [selectedDeviceId, activeDevice?.id]);

    const [rateLimitUntilMs, setRateLimitUntilMs] = useState<number | null>(null);
    const rateLimitUntilRef = useRef<number | null>(null);
    rateLimitUntilRef.current = rateLimitUntilMs;
    const [rateLimitNow, setRateLimitNow] = useState(Date.now());
    const lastStateFetchRef = useRef(0);

    const fetchState = async (silent = true, force = false) => {
        try {
            const now = Date.now();
            if (!force && now - lastStateFetchRef.current < 4000) return; // coalesce
            if (rateLimitUntilRef.current && Date.now() < rateLimitUntilRef.current) return;
            lastStateFetchRef.current = now;
            const response = await window.fetch('/spotify/player/state', {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                credentials: 'same-origin',
            });
            if (response.status === 429) {
                const data = (await response.json().catch(() => null)) as { retry_after_s?: number } | null;
                const retryAfterS = Number(data?.retry_after_s ?? response.headers.get('Retry-After') ?? 60);
                setRateLimitUntilMs(Date.now() + Math.max(1, retryAfterS) * 1000);
                return;
            }
            if (!response.ok) return;
            const data = (await response.json()) as { playback?: Playback; devices?: SpotifyDevice[] };
            setPlayback((data.playback ?? null) as Playback);
            setDevices(Array.isArray(data.devices) ? data.devices : []);
            if (!silent) setActionError(null);
        } catch {
            // silent fetch failure
        }
    };

    const fetchQueue = async (force = false) => {
        if (rateLimitUntilRef.current && Date.now() < rateLimitUntilRef.current) return;
        try {
            setQueueLoading(true);
            const response = await window.fetch('/spotify/player/queue', {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                credentials: 'same-origin',
            });
            if (response.status === 429) {
                const data = (await response.json().catch(() => null)) as { retry_after_s?: number } | null;
                const retryAfterS = Number(data?.retry_after_s ?? response.headers.get('Retry-After') ?? 60);
                setRateLimitUntilMs(Date.now() + Math.max(1, retryAfterS) * 1000);
                return;
            }
            if (!response.ok) return;
            const data = (await response.json()) as { queue?: SpotifyTrack[]; currently_playing?: SpotifyTrack | null };
            setQueueItems(Array.isArray(data.queue) ? data.queue : []);
        } catch {
            // ignore
        } finally {
            setQueueLoading(false);
        }
    };

    const addToQueue = async (uri?: string) => {
        if (!uri) return;
        setActionError(null);
        if (rateLimitUntilRef.current && Date.now() < rateLimitUntilRef.current) return;
        try {
            const response = await window.fetch('/spotify/player/queue', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': getXsrfToken(),
                    'X-Requested-With': 'XMLHttpRequest',
                },
                credentials: 'same-origin',
                body: JSON.stringify({ uri, ...(targetDeviceId ? { device_id: targetDeviceId } : {}) }),
            });
            if (response.status === 429) {
                const data = (await response.json().catch(() => null)) as { retry_after_s?: number; message?: string } | null;
                const retryAfterS = Number(data?.retry_after_s ?? response.headers.get('Retry-After') ?? 60);
                setRateLimitUntilMs(Date.now() + Math.max(1, retryAfterS) * 1000);
                setActionError(data?.message ?? 'Spotify is rate limiting this app.');
                return;
            }
            if (!response.ok) {
                const data = (await response.json().catch(() => null)) as { message?: string } | null;
                setActionError(data?.message ?? 'Could not add to queue.');
                return;
            }
            window.setTimeout(() => { void fetchQueue(true); }, 800);
        } catch {
            setActionError('Network error while adding to queue.');
        }
    };

    const sendHeartbeat = async () => {
        if (document.visibilityState !== 'visible') return;
        try {
            const res = await window.fetch('/api/player/heartbeat', {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-XSRF-TOKEN': getXsrfToken(), 'X-Requested-With': 'XMLHttpRequest' },
                credentials: 'same-origin',
            });
            const data = (await res.json().catch(() => null)) as { blocked_until?: number | null } | null;
            if (data?.blocked_until && data.blocked_until * 1000 > Date.now()) {
                setRateLimitUntilMs(data.blocked_until * 1000);
            } else if (rateLimitUntilRef.current && Date.now() >= rateLimitUntilRef.current) {
                setRateLimitUntilMs(null);
            }
        } catch {
            // ignore
        }
    };

    useEffect(() => {
        // Initial state comes from Inertia props; only fetch once on mount if visible.
        if (document.visibilityState === 'visible') {
            void sendHeartbeat();
            void fetchState(true, true);
        }
        const onVis = () => {
            if (document.visibilityState === 'visible') {
                void sendHeartbeat();
                void fetchState(true, true);
                if (nowPlayingOpenRef.current) void fetchQueue(true);
            }
        };
        document.addEventListener('visibilitychange', onVis);
        const hb = window.setInterval(() => { void sendHeartbeat(); }, 15000);
        const poll = window.setInterval(() => {
            if (document.visibilityState !== 'visible') return;
            void fetchState(true, false);
            void fetchQueue(false);
        }, 5000);
        const full = window.setInterval(() => {
            if (document.visibilityState !== 'visible') return;
            router.reload({ only: ['spotify'] });
        }, 15000);
        return () => {
            document.removeEventListener('visibilitychange', onVis);
            window.clearInterval(hb);
            window.clearInterval(poll);
            window.clearInterval(full);
        };
    }, [nowPlayingOpen]);

    useEffect(() => {
        if (!nowPlayingOpen) return;
        void fetchQueue(true);
    }, [nowPlayingOpen, currentTrack?.id]);

    useEffect(() => {
        if (!rateLimitUntilMs) return;
        const t = window.setInterval(() => setRateLimitNow(Date.now()), 1000);
        return () => window.clearInterval(t);
    }, [rateLimitUntilMs]);

    useEffect(() => {
        setLyricsManualScrollUntil(0);
        if (lyricsListRef.current) lyricsListRef.current.scrollTop = 0;
        const fsScroll = fullscreenRef.current?.querySelector('[data-lyrics-scroll]') as HTMLElement | null;
        if (fsScroll) fsScroll.scrollTop = 0;
    }, [currentTrack?.id]);

    useEffect(() => {
        if (!currentTrack?.name) return;
        document.title = `${currentTrack.name} — ${formatArtists(currentTrack.artists)} · Custify`;
        if ('mediaSession' in navigator) {
            try {
                const artwork = (currentTrack.album?.images ?? [])
                    .filter((img) => !!img?.url)
                    .map((img) => ({ src: img.url as string, sizes: img.width && img.height ? `${img.width}x${img.height}` : '' }));
                // eslint-disable-next-line no-undef
                navigator.mediaSession.metadata = new MediaMetadata({
                    title: currentTrack.name ?? '',
                    artist: formatArtists(currentTrack.artists),
                    album: currentTrack.album?.name ?? '',
                    artwork,
                });
            } catch {
                // ignore
            }
        }
    }, [currentTrack?.id]);

    useEffect(() => {
        if (!lyricsViewOpen && !fullscreenOpen) return;
        if (Date.now() < lyricsManualScrollUntil) return;
        const containers = [lyricsListRef.current, fullscreenRef.current?.querySelector('[data-lyrics-scroll]') as HTMLElement | null];
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        for (const container of containers) {
            if (!container) continue;
            const el = container.querySelector(`[data-lyric-index="${activeLineIndex}"]`) as HTMLElement | null;
            if (!el) continue;
            el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
        }
    }, [activeLineIndex, lyricsViewOpen, fullscreenOpen, lyricsManualScrollUntil]);

    useEffect(() => {
        const trackId = currentTrack?.id ?? '';
        const title = currentTrack?.name ?? '';
        const artist = currentTrack?.artists?.[0]?.name ?? '';
        const album = currentTrack?.album?.name ?? '';
        const durationMs = currentTrack?.duration_ms ?? 0;

        if (!trackId || !title || !artist) {
            setLyrics(null);
            setLyricsError(null);
            setLyricsLoading(false);
            return;
        }

        const cached = lyricsCacheRef.current.get(trackId);
        if (cached) {
            setLyrics(cached);
            setLyricsError(cached.message ?? null);
            setLyricsLoading(false);
            return;
        }

        if (lyricsAbortRef.current) {
            lyricsAbortRef.current.abort();
        }
        const controller = new AbortController();
        lyricsAbortRef.current = controller;
        lyricsReqTrackRef.current = trackId;
        setLyricsLoading(true);
        setLyricsError(null);

        const timer = window.setTimeout(async () => {
            // one request at a time: this request is the only active one (previous aborted)
            try {
                const params = new URLSearchParams({
                    track: title,
                    artist,
                    album,
                    duration_ms: String(durationMs),
                });
                const res = await window.fetch(`/api/lyrics?${params.toString()}`, {
                    headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                    credentials: 'same-origin',
                    signal: controller.signal,
                });

                if (controller.signal.aborted) return;

                if (res.status === 404) {
                    const notFound: LyricsResult = { found: false };
                    lyricsCacheRef.current.set(trackId, notFound);
                    if (lyricsReqTrackRef.current === trackId) {
                        setLyrics(notFound);
                        setLyricsError(null);
                    }
                    return;
                }

                const data = (await res.json().catch(() => null)) as LyricsResult | null;
                if (res.status === 429 || res.status === 502) {
                    const msg = data?.message || 'Lyrics unavailable right now';
                    if (lyricsReqTrackRef.current === trackId) {
                        setLyricsError(msg);
                        setLyrics({ found: false, message: msg });
                    }
                    return;
                }

                if (!res.ok || !data) {
                    if (lyricsReqTrackRef.current === trackId) setLyricsError('Lyrics unavailable right now');
                    return;
                }

                const result: LyricsResult = {
                    found: !!data.found,
                    instrumental: !!data.instrumental,
                    synced: data.synced ?? null,
                    plain: data.plain ?? null,
                    source: data.source ?? 'LRCLIB',
                };
                lyricsCacheRef.current.set(trackId, result);
                if (lyricsReqTrackRef.current === trackId) {
                    setLyrics(result);
                    setLyricsError(null);
                }
            } catch (e: any) {
                if (e?.name === 'AbortError') return;
                if (lyricsReqTrackRef.current === trackId) {
                    setLyricsError('Lyrics unavailable right now');
                }
            } finally {
                if (lyricsReqTrackRef.current === trackId) setLyricsLoading(false);
            }
        }, 300);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [currentTrack?.id]);

    useEffect(() => {
        // Autoplay next item from the actual Spotify queue when a track ends.
        const track = playback?.item;
        const duration = track?.duration_ms ?? 0;
        const progress = playback?.progress_ms ?? 0;
        const isPlayingNow = playback?.is_playing ?? false;
        if (!track?.id || !duration) return;
        const nearEnd = progress >= Math.max(0, duration - 2000);
        const ended = !isPlayingNow && progress > 0 && nearEnd;
        if (!ended) return;
        if (lastAutoAdvanceTrackRef.current === track.id) return;
        if (queueItems.length === 0) return;
        lastAutoAdvanceTrackRef.current = track.id;
        void runPlayerAction('/spotify/player/next', {}, 'next');
    }, [playback?.is_playing, playback?.progress_ms, playback?.item?.id, playback?.item?.duration_ms, queueItems.length]);

    // Reverb real-time sync (falls back to polling when unavailable).
    useEffect(() => {
        const userId = auth.user?.id;
        if (!userId) return;
        let echo: any = null;
        try {
            echo = makeEcho();
        } catch {
            return;
        }
        if (!echo) return;
        const channel = echo.private(`spotify.${userId}`);
        channel.listen('.playback.state', (e: { state?: Playback }) => {
            setPlayback((e.state ?? null) as Playback);
        });
        channel.listen('.playback.devices', (e: { devices?: SpotifyDevice[] }) => {
            setDevices(Array.isArray(e.devices) ? e.devices : []);
        });
        channel.listen('.queue.updated', (e: { queue?: { queue?: SpotifyTrack[] } | SpotifyTrack[] }) => {
            // Only refresh queue if panel is open.
            if (rightOpenRef.current) void fetchQueue(true);
        });
        channel.listen('.rate.limited', (e: { retry_after_s?: number; until_ms?: number }) => {
            const until = typeof e?.until_ms === 'number' ? e.until_ms : Date.now() + (Number(e?.retry_after_s ?? 60) * 1000);
            setRateLimitUntilMs(until);
        });
        channel.listen('.rate.cleared', () => {
            setRateLimitUntilMs(null);
        });
        return () => {
            try { echo.leave(`private-spotify.${userId}`); } catch {}
            try { echo.disconnect(); } catch {}
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [auth.user?.id]);


    const openCollection = (ref: CollectionRef) => {
        setSelectedCollection(ref);
        setNav('collection');
        setCollectionDetail(null);
        setCollectionTracks([]);
        setCollectionTracksTotal(0);
        setCollectionOffset(0);
        setCollectionHasMore(false);
        setCollectionError(null);
        setCollectionTracksError(null);
        setCollectionRowMenu(null);
        setSavedTrackIds({});
        setCollectionFollowed(null);
    };

    const loadCollection = async (ref: CollectionRef, offset = 0, append = false) => {
        if (!ref) return;
        setCollectionLoading(true);
        setCollectionError(null);
        try {
            if (!append) {
                const detailRes = await window.fetch(`/spotify/collection?type=${encodeURIComponent(ref.type)}&id=${encodeURIComponent(ref.id)}`, { headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin' });
                const detailData = await detailRes.json().catch(() => null);
                if (!detailRes.ok) {
                    setCollectionError(detailData?.message ?? 'Could not load this collection.');
                    setCollectionLoading(false);
                    return;
                }
                setCollectionDetail(detailData);
                if (ref.type === 'playlist' && ref.id) {
                    void window.fetch(`/spotify/library/contains?uris=${encodeURIComponent(`spotify:playlist:${ref.id}`)}`, { headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin' })
                        .then(async (r) => {
                            if (r.status === 403 || r.status === 404) {
                                // Non-essential: show playlist normally with unknown save state.
                                setCollectionFollowed(null);
                                return null;
                            }
                            const d = await r.json().catch(() => null);
                            return { ok: r.ok, data: d };
                        })
                        .then((result) => {
                            if (!result || !result.ok) return;
                            const arr = Array.isArray(result.data) ? result.data : null;
                            if (arr && typeof arr[0] === 'boolean') setCollectionFollowed(arr[0]);
                        })
                        .catch(() => {});
                } else if (ref.type === 'liked') {
                    setCollectionFollowed(true);
                }
            }
            const tracksRes = await window.fetch(`/spotify/collection/tracks?type=${encodeURIComponent(ref.type)}&id=${encodeURIComponent(ref.id)}&limit=100&offset=${offset}`, { headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin' });
            const tracksData = await tracksRes.json().catch(() => null);
            if (!tracksRes.ok) {
                const msg = (tracksData && typeof tracksData.message === 'string' && tracksData.message) ? tracksData.message : 'Could not load tracks.';
                setCollectionTracksError({
                    status: tracksRes.status,
                    message: msg,
                    reason: typeof tracksData?.reason === 'string' ? tracksData.reason : null,
                    reauthRequired: !!tracksData?.reauth_required,
                });
                setCollectionError(null);
                setCollectionLoading(false);
                return;
            }
            setCollectionTracksError(null);
            const items = Array.isArray(tracksData?.items) ? tracksData.items : [];
            const normalized: CollectionTrackItem[] = ref.type === 'album'
                ? items.map((t: any) => ({ track: t, added_at: undefined }))
                : items;
            setCollectionTracks((prev) => append ? [...prev, ...normalized] : normalized);
            const total = Number(tracksData?.total ?? normalized.length);
            setCollectionTracksTotal(total);
            const nextOffset = offset + normalized.length;
            setCollectionOffset(nextOffset);
            setCollectionHasMore(nextOffset < total);
            // batch saved-track check for visible/new page (max 50)
            const ids = normalized.map((it) => it.track?.id).filter((v): v is string => !!v).slice(0, 50);
            if (ids.length > 0) {
                void window.fetch(`/spotify/me/tracks/contains?ids=${encodeURIComponent(ids.join(','))}`, { headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin' })
                    .then(r => r.json().catch(() => null))
                    .then((arr) => { if (Array.isArray(arr)) { setSavedTrackIds((prev) => { const next = { ...prev }; ids.forEach((id, i) => { next[id] = !!arr[i]; }); return next; }); } })
                    .catch(() => {});
            }
        } catch {
            setCollectionError('Network error while loading collection.');
        } finally {
            setCollectionLoading(false);
        }
    };

    useEffect(() => {
        if (nav === 'collection' && selectedCollection) {
            void loadCollection(selectedCollection, 0, false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [nav, selectedCollection?.type, selectedCollection?.id]);

    useEffect(() => {
        const img = (collectionDetail?.images?.[0]?.url as string | undefined) ?? (selectedCollection?.image ?? undefined);
        if (!img) { setCollectionColor('#3b3b3b'); return; }
        const cached = collectionColorRef.current.get(img);
        if (cached) { setCollectionColor(cached); return; }
        let cancelled = false;
        void (async () => {
            const c = await extractDominantColor(img);
            if (cancelled) return;
            const color = c ?? '#3b3b3b';
            collectionColorRef.current.set(img, color);
            setCollectionColor(color);
        })();
        return () => { cancelled = true; };
    }, [collectionDetail?.images?.[0]?.url, selectedCollection?.image]);

    const runPlayerAction = async (url: string, payload: Record<string, unknown> = {}, label: string): Promise<boolean> => {
        setBusy(label);
        setActionError(null);
        const body = { ...payload };
        if (targetDeviceId && !('device_id' in body)) {
            body.device_id = targetDeviceId;
        }
        try {
            const response = await window.fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': getXsrfToken(),
                    'X-Requested-With': 'XMLHttpRequest',
                },
                credentials: 'same-origin',
                body: JSON.stringify(body),
            });

            if (response.status === 429) {
                const data = (await response.json().catch(() => null)) as { message?: string; retry_after_s?: number } | null;
                const retryAfterS = Number(data?.retry_after_s ?? response.headers.get('Retry-After') ?? 60);
                setRateLimitUntilMs(Date.now() + Math.max(1, retryAfterS) * 1000);
                setActionError(data?.message ?? 'Spotify is rate limiting this app.');
                return false;
            } else if (!response.ok) {
                const data = (await response.json().catch(() => null)) as { message?: string } | null;
                setActionError(data?.message ?? 'Spotify action failed. Make sure an active Spotify device is open.');
                return false;
            } else {
                // Coalesced refresh after user action.
                window.setTimeout(() => { void fetchState(true, true); }, 500);
                return true;
            }
        } catch {
            setActionError('Network error while contacting the player.');
            return false;
        } finally {
            setBusy(null);
        }
    };

    const playUri = async (uri?: string, trackHint?: SpotifyTrack | null) => {
        if (!uri) return;

        // Optimistic UI update for instant feedback.
        if (trackHint?.id || trackHint?.name || trackHint?.uri) {
            setPlayback((prev) => ({
                ...(prev ?? {}),
                is_playing: true,
                progress_ms: 0,
                item: {
                    ...(prev?.item ?? {}),
                    ...trackHint,
                    uri: trackHint.uri ?? uri,
                },
                device: prev?.device ?? activeDevice ?? (webPlayerDeviceId ? { id: webPlayerDeviceId, name: 'Custify Web Player', is_active: true } : undefined),
            }));
        } else {
            setPlayback((prev) => (prev ? { ...prev, is_playing: true } : { is_playing: true, progress_ms: 0, item: null }));
        }

        // If no active device, try to activate this web player first.
        let deviceId = targetDeviceId;
        if (!activeDevice?.id && webPlayerDeviceId) {
            deviceId = webPlayerDeviceId;
            setSelectedDeviceId(webPlayerDeviceId);
            await runPlayerAction('/spotify/player/transfer', { device_id: webPlayerDeviceId, play: false }, `transfer:${webPlayerDeviceId}`);
            // small delay for spotify to register transfer
            await new Promise((r) => setTimeout(r, 400));
        }
        const payload: Record<string, string> = uri.includes(':track:') ? { uri } : { context_uri: uri };
        if (deviceId) payload.device_id = deviceId;
        void runPlayerAction('/spotify/player/play', payload, `play:${uri}`);
    };

    // Web Playback SDK: creates an in-browser Spotify Connect device so controls work without another device.
    useEffect(() => {
        if (!spotify.connected || typeof window === 'undefined') return;
        let cancelled = false;

        const initPlayer = async () => {
            if (!window.Spotify?.Player || webPlayerRef.current) return;
            const player = new window.Spotify.Player({
                name: 'Custify Web Player',
                getOAuthToken: async (cb: (token: string) => void) => {
                    try {
                        const res = await window.fetch('/spotify/player/token', {
                            headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                            credentials: 'same-origin',
                        });
                        if (!res.ok) return;
                        const data = (await res.json()) as { access_token?: string };
                        if (data.access_token) cb(data.access_token);
                    } catch {
                        // ignore
                    }
                },
                volume: 0.7,
            });

            player.addListener('ready', ({ device_id }: { device_id: string }) => {
                if (cancelled) return;
                (window as any).__custifyWebPlayerDeviceId = device_id;
                setWebPlayerReady(true);
                setWebPlayerDeviceId(device_id);
                setDevices((prev) => {
                    if (prev.some((d) => d.id === device_id)) return prev.map((d) => d.id === device_id ? { ...d, is_active: d.is_active, name: d.name || 'Custify Web Player', type: d.type || 'Computer' } : d);
                    return [{ id: device_id, name: 'Custify Web Player', type: 'Computer', is_active: false, volume_percent: 70 }, ...prev];
                });
                // Auto-select this web player when no active device exists.
                setSelectedDeviceId((prev) => prev || device_id);
            });
            player.addListener('not_ready', ({ device_id }: { device_id: string }) => {
                if (cancelled) return;
                if (webPlayerDeviceId === device_id) setWebPlayerReady(false);
            });
            player.addListener('initialization_error', ({ message }: { message: string }) => {
                if (!cancelled) setActionError(`Web player init error: ${message}`);
            });
            player.addListener('authentication_error', ({ message }: { message: string }) => {
                if (!cancelled) setActionError(`Web player auth error: ${message}`);
            });
            player.addListener('account_error', ({ message }: { message: string }) => {
                if (!cancelled) setActionError(`Web player account error: ${message}. Premium is required for in-browser playback.`);
            });
            player.addListener('player_state_changed', (state: any) => {
                if (cancelled || !state) return;
                // Relay SDK state to backend (no Spotify API calls). Throttled server-side too.
                const track = state.track_window?.current_track;
                const payload = {
                    track_id: track?.id ?? null,
                    is_playing: !state.paused,
                    position: Math.floor(state.position ?? 0),
                    duration: Math.floor(state.duration ?? track?.duration_ms ?? 0),
                    timestamp: Date.now(),
                    shuffle: !!state.shuffle,
                    repeat: state.repeat_mode === 2 ? 'track' : state.repeat_mode === 1 ? 'context' : 'off',
                    context_uri: state.context?.uri ?? null,
                    device_id: (window as any).__custifyWebPlayerDeviceId ?? null,
                    device_name: 'Custify Web Player',
                };
                // Update local UI immediately.
                setPlayback((prev: any) => ({
                    ...(prev ?? {}),
                    is_playing: !state.paused,
                    progress_ms: Math.floor(state.position ?? 0),
                    timestamp: Date.now(),
                    device: { ...(prev?.device ?? {}), id: payload.device_id ?? prev?.device?.id, name: 'Custify Web Player', is_active: true, type: 'Computer' },
                    item: track ? {
                        id: track.id,
                        name: track.name,
                        uri: track.uri,
                        duration_ms: track.duration_ms,
                        artists: (track.artists ?? []).map((a: any) => ({ name: a.name, uri: a.uri })),
                        album: { name: track.album?.name, uri: track.album?.uri, images: (track.album?.images ?? []).map((im: any) => ({ url: im.url, width: im.width, height: im.height })) },
                    } : (prev?.item ?? null),
                    shuffle_state: !!state.shuffle,
                    repeat_state: payload.repeat,
                    context: state.context?.uri ? { uri: state.context.uri } : (prev?.context ?? null),
                }));
                const now = Date.now();
                const w = window as any;
                if (!w.__lastSdkRelayAt || (now - w.__lastSdkRelayAt) > 1000) {
                    w.__lastSdkRelayAt = now;
                    void window.fetch('/api/player/sdk-state', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-XSRF-TOKEN': getXsrfToken(), 'X-Requested-With': 'XMLHttpRequest' },
                        credentials: 'same-origin',
                        body: JSON.stringify(payload),
                    }).catch(() => {});
                }
            });

            const connected = await player.connect();
            if (!connected && !cancelled) {
                setActionError('Could not connect the web player. You can still control another active Spotify device.');
            } else {
                webPlayerRef.current = player;
            }
        };

        const w = window as any;
        const register = () => {
            if (w.__spotifySdkReady && w.Spotify?.Player) {
                void initPlayer();
                return;
            }
            w.__spotifySdkReadyCallbacks = w.__spotifySdkReadyCallbacks || [];
            w.__spotifySdkReadyCallbacks.push(() => { void initPlayer(); });
            // In case SDK is already present but callback fired earlier.
            if (w.Spotify?.Player) void initPlayer();
        };
        register();

        return () => {
            cancelled = true;
            if (webPlayerRef.current) {
                try { webPlayerRef.current.disconnect(); } catch {}
                webPlayerRef.current = null;
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [spotify.connected]);

    const transferPlayback = (deviceId: string, play = true) => {
        setSelectedDeviceId(deviceId);
        void runPlayerAction('/spotify/player/transfer', { device_id: deviceId, play }, `transfer:${deviceId}`);
    };

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
            if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && !typing) {
                e.preventDefault();
                setNav('search');
                window.setTimeout(() => searchInputRef.current?.focus(), 0);
            }
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b' && !typing) {
                e.preventDefault();
                setLibraryMode((m) => (m === 'collapsed' ? 'default' : m === 'default' ? 'expanded' : 'collapsed'));
            }
            if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
                if (query) { setQuery(''); setSearchResults(null); }
                else (searchInputRef.current as HTMLInputElement | null)?.blur();
                return;
            }
            if (typing) return;

            const key = e.key.toLowerCase();
            if (key === 'l') {
                e.preventDefault();
                setLyricsViewOpen((v) => !v);
                return;
            }
            if (key === 'f') {
                e.preventDefault();
                if (fullscreenOpenRef.current) void closeFullscreen();
                else openFullscreen();
                return;
            }
            if (key === 'escape' && fullscreenOpenRef.current) {
                e.preventDefault();
                void closeFullscreen();
                return;
            }

            if (fullscreenOpenRef.current) {
                const pb = playbackRef.current;
                const playing = isPlayingRef.current;
                if (e.key === ' ' || e.code === 'Space') {
                    e.preventDefault();
                    setPlayback((prev) => (prev ? { ...prev, is_playing: !playing } : prev));
                    void runPlayerAction(playing ? '/spotify/player/pause' : '/spotify/player/play', {}, playing ? 'pause' : 'play');
                    return;
                }
                if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    const pos = Math.max(0, (pb?.progress_ms ?? 0) - 5000);
                    void runPlayerAction('/spotify/player/seek', { position_ms: pos }, 'seek');
                    return;
                }
                if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    const dur = pb?.item?.duration_ms ?? (pb?.progress_ms ?? 0) + 5000;
                    const pos = Math.min(dur, (pb?.progress_ms ?? 0) + 5000);
                    void runPlayerAction('/spotify/player/seek', { position_ms: pos }, 'seek');
                    return;
                }
                if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    const vol = Math.min(100, ((pb?.device?.volume_percent ?? 50) + 5));
                    setPlayback((prev) => (prev ? { ...prev, device: { ...(prev.device ?? {}), volume_percent: vol } } : prev));
                    void runPlayerAction('/spotify/player/volume', { volume_percent: vol }, 'volume');
                    return;
                }
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    const vol = Math.max(0, ((pb?.device?.volume_percent ?? 50) - 5));
                    setPlayback((prev) => (prev ? { ...prev, device: { ...(prev.device ?? {}), volume_percent: vol } } : prev));
                    void runPlayerAction('/spotify/player/volume', { volume_percent: vol }, 'volume');
                    return;
                }
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [query]);

    useEffect(() => {
        const q = query.trim();
        if (q.length < 2) {
            setSearchResults(null);
            setSearchError(q.length === 1 ? 'Type at least 2 characters to search.' : null);
            setSearchLoading(false);
            return;
        }
        if (rateLimitUntilRef.current && Date.now() < rateLimitUntilRef.current) {
            setSearchError('Search is paused while Spotify rate limiting is active.');
            return;
        }
        const controller = new AbortController();
        const handle = window.setTimeout(async () => {
            setSearchLoading(true);
            setSearchError(null);
            try {
                const res = await window.fetch(`/spotify/search?q=${encodeURIComponent(q)}`, {
                    headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                    credentials: 'same-origin',
                    signal: controller.signal,
                });
                const data = (await res.json().catch(() => null)) as (SearchResults & { message?: string; retry_after_s?: number }) | null;
                if (res.status === 429) {
                    const retryAfterS = Number(data?.retry_after_s ?? res.headers.get('Retry-After') ?? 60);
                    setRateLimitUntilMs(Date.now() + Math.max(1, retryAfterS) * 1000);
                    setSearchError(data?.message ?? 'Spotify is rate limiting this app.');
                    return;
                }
                if (!res.ok) {
                    setSearchError(data?.message ?? 'Search failed.');
                    return;
                }
                setSearchResults(data);
            } catch (e: any) {
                if (e?.name === 'AbortError') return;
                setSearchError('Network error while searching.');
            } finally {
                if (!controller.signal.aborted) setSearchLoading(false);
            }
        }, 400);
        return () => { window.clearTimeout(handle); controller.abort(); };
    }, [query]);

    const openFullscreen = () => {
        setFullscreenOpen(true);
    };

    const closeFullscreen = async () => {
        try {
            if (document.fullscreenElement && document.exitFullscreen) {
                await document.exitFullscreen();
            }
        } catch {
            // ignore
        }
        setFullscreenOpen(false);
    };

    useEffect(() => {
        if (!fullscreenOpen) return;
        const el = fullscreenRef.current;
        if (!el || document.fullscreenElement || !el.requestFullscreen) return;
        void el.requestFullscreen().catch(() => {
            // Fallback to in-app full-window overlay.
        });
    }, [fullscreenOpen]);

    useEffect(() => {
        if (!fullscreenOpen) {
            setFsIdle(false);
            if (fsIdleTimerRef.current) window.clearTimeout(fsIdleTimerRef.current);
            return;
        }
        const reset = () => {
            setFsIdle(false);
            if (fsIdleTimerRef.current) window.clearTimeout(fsIdleTimerRef.current);
            fsIdleTimerRef.current = window.setTimeout(() => {
                const active = document.activeElement as HTMLElement | null;
                const controlsFocused = !!active && !!fullscreenRef.current?.querySelector('[data-fs-controls]')?.contains(active);
                if (fsDevicePickerOpen || controlsFocused) {
                    // don't hide while popover/focus is active; wait for next activity
                    return;
                }
                setFsIdle(true);
            }, 4000);
        };
        reset();
        window.addEventListener('mousemove', reset);
        window.addEventListener('keydown', reset);
        window.addEventListener('mousedown', reset);
        window.addEventListener('touchstart', reset);
        return () => {
            window.removeEventListener('mousemove', reset);
            window.removeEventListener('keydown', reset);
            window.removeEventListener('mousedown', reset);
            window.removeEventListener('touchstart', reset);
            if (fsIdleTimerRef.current) window.clearTimeout(fsIdleTimerRef.current);
        };
    }, [fullscreenOpen, fsDevicePickerOpen]);

    useEffect(() => {
        const request = async () => {
            try {
                if (!fullscreenOpen || !isPlaying) return;
                const navAny = navigator as any;
                if (navAny.wakeLock && !wakeLockRef.current) {
                    wakeLockRef.current = await navAny.wakeLock.request('screen');
                }
            } catch {
                // ignore
            }
        };
        const release = async () => {
            try { await wakeLockRef.current?.release?.(); } catch { /* ignore */ }
            wakeLockRef.current = null;
        };
        if (fullscreenOpen && isPlaying) void request();
        else void release();
        return () => { void release(); };
    }, [fullscreenOpen, isPlaying]);

    useEffect(() => {
        const onFsChange = () => {
            if (!document.fullscreenElement) {
                // browser left fullscreen (e.g. Esc) - keep state in sync
                setFullscreenOpen(false);
            }
        };
        document.addEventListener('fullscreenchange', onFsChange);
        return () => document.removeEventListener('fullscreenchange', onFsChange);
    }, []);

    const themeClasses: Record<AppearanceSettings['theme'], { root: string; panel: string; side: string; heroFrom: string }> = {
        midnight: { root: 'bg-black text-white', panel: 'bg-[#121212]', side: 'bg-[#121212]', heroFrom: 'from-[#5038a0]/55 via-[#1d1638]/70 to-[#121212]' },
        paper: { root: 'bg-[#eceae6] text-[#1f1f1f]', panel: 'bg-[#f7f6f3]', side: 'bg-[#f2f1ee]', heroFrom: 'from-[#d8d1ff]/70 via-[#ece9fb]/70 to-[#f7f6f3]' },
        aurora: { root: 'bg-[#071013] text-[#eaf8f5]', panel: 'bg-[#0d171a]', side: 'bg-[#0d171a]', heroFrom: 'from-[#1f6f63]/45 via-[#10343a]/70 to-[#0d171a]' },
        sunset: { root: 'bg-[#140f0d] text-[#fff4ea]', panel: 'bg-[#1a1412]', side: 'bg-[#1a1412]', heroFrom: 'from-[#a85a2a]/40 via-[#402418]/70 to-[#1a1412]' },
        ocean: { root: 'bg-[#050d14] text-[#eaf4ff]', panel: 'bg-[#0b1620]', side: 'bg-[#0b1620]', heroFrom: 'from-[#2a6fb0]/40 via-[#10263a]/70 to-[#0b1620]' },
        forest: { root: 'bg-[#09110d] text-[#edf8f1]', panel: 'bg-[#101a15]', side: 'bg-[#101a15]', heroFrom: 'from-[#2e7a55]/35 via-[#163126]/70 to-[#101a15]' },
    };
    const t = themeClasses[settings.theme] ?? themeClasses.midnight;
    const isLight = settings.theme === 'paper';
    const cardRadius = settings.cardStyle === 'rounded'
        ? (settings.radius === 'sharp' ? 'rounded-md' : settings.radius === 'round' ? 'rounded-2xl' : 'rounded-xl')
        : (settings.radius === 'round' ? 'rounded-lg' : settings.radius === 'sharp' ? 'rounded-sm' : 'rounded-md');
    const imageRadius = settings.cardStyle === 'rounded'
        ? (settings.radius === 'sharp' ? 'rounded-md' : settings.radius === 'round' ? 'rounded-xl' : 'rounded-lg')
        : (settings.radius === 'round' ? 'rounded-md' : 'rounded-sm');
    const compact = settings.density === 'compact';
    const heroStyle = settings.background === 'gradient' && settings.heroGlow
        ? undefined
        : settings.background === 'mesh'
            ? { backgroundImage: `radial-gradient(circle at 15% 20%, ${accent}55, transparent 35%), radial-gradient(circle at 85% 10%, ${accent}33, transparent 28%), radial-gradient(circle at 70% 70%, ${accent}22, transparent 30%)`, backgroundColor: 'transparent' }
            : { backgroundImage: 'none', backgroundColor: 'transparent' };
    const mainHeroClass = settings.background === 'gradient'
        ? `bg-gradient-to-b ${t.heroFrom}`
        : (isLight ? 'bg-[#f7f6f3]' : 'bg-[#121212]');
    const customFontFamily = (settings.customFontName || 'CustomThemeFont').replace(/[';{}]/g, '').trim() || 'CustomThemeFont';
    const fontClass = settings.font === 'manrope'
        ? 'font-[Manrope,ui-sans-serif,system-ui,sans-serif]'
        : settings.font === 'custom'
            ? ''
            : settings.font === 'system'
                ? 'font-sans'
                : 'font-sans';
    const fontStyle = settings.font === 'custom' ? { fontFamily: `"${customFontFamily}", ui-sans-serif, system-ui, sans-serif` } : undefined;
    const glassClass = settings.glass === 'high' ? 'backdrop-blur-md bg-opacity-90' : settings.glass === 'off' ? '' : '';

    const [dragSection, setDragSection] = useState<string | null>(null);
    const [dragOverSection, setDragOverSection] = useState<string | null>(null);
    const [dragOverContainer, setDragOverContainer] = useState<'main' | 'left' | 'right' | null>(null);
    const clearDragUi = () => { setDragSection(null); setDragOverSection(null); setDragOverContainer(null); };
    const snap = (value: number, step = 8) => Math.round(value / step) * step;
    const setBlockContainer = (key: keyof AppearanceSettings['blockContainers'], container: 'main'|'left'|'right') => {
        const next = { ...settings, blockContainers: { ...settings.blockContainers, [key]: container } } as AppearanceSettings;
        setLocalSettings(next);
        void saveLayoutSettings(next);
    };

    const sectionLabel = (key: string) => ({ quick_picks: 'Quick picks', recent: 'Recently played', playlists: 'Playlists', recommendations: 'Recommendations' } as Record<string, string>)[key] ?? key;
    const sectionDropClass = (key: string) => {
        if (!layoutEditing) return '';
        const isTarget = dragOverSection === key && dragSection !== null && dragSection !== key;
        const isDragging = dragSection === key;
        return `relative rounded-lg p-1 ring-1 transition ${isTarget ? 'ring-2 ring-[var(--app-accent)] bg-[color:var(--app-accent)]/12 shadow-[0_0_0_1px_var(--app-accent),0_0_24px_color-mix(in_srgb,var(--app-accent)_25%,transparent)]' : 'ring-dashed ring-white/15'} ${isDragging ? 'opacity-50 scale-[0.995]' : ''}`;
    };
    const renderDropMarker = (key: string) => (layoutEditing && dragOverSection === key && dragSection && dragSection !== key) ? (
        <div className="pointer-events-none absolute -top-2.5 left-2 right-2 z-20 flex items-center gap-2">
            <div className="h-2.5 w-2.5 rounded-full shadow-[0_0_0_3px_rgba(0,0,0,0.35)]" style={{ backgroundColor: accent }} />
            <div className="h-[3px] flex-1 rounded-full shadow-[0_0_10px_color-mix(in_srgb,var(--app-accent)_70%,transparent)]" style={{ backgroundColor: accent }} />
            <span className="rounded-md px-2 py-0.5 text-[10px] font-semibold text-black shadow" style={{ backgroundColor: accent }}>
                Place {sectionLabel(dragSection ?? '')} here
            </span>
        </div>
    ) : null;

    const blockContainer = (key: keyof AppearanceSettings['blockContainers']) => ((settings.blockContainers as any)?.[key] ?? 'main') as 'main'|'left'|'right';
    const renderContainerDropHint = (container: 'main'|'left'|'right', label: string) => layoutEditing ? (
        <div
            onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDragOverContainer(container); }}
            onDragEnter={() => setDragOverContainer(container)}
            onDragLeave={(e) => { if (e.currentTarget === e.target) setDragOverContainer((c) => c === container ? null : c); }}
            onDrop={(e) => { e.preventDefault(); if (dragSection) { setBlockContainer(dragSection as any, container); } clearDragUi(); }}
            className={`mb-2 rounded-md border border-dashed px-2 py-2 text-[10px] transition ${
                dragOverContainer === container
                    ? 'border-[var(--app-accent)] bg-[color:var(--app-accent)]/15 text-white shadow-[0_0_0_1px_var(--app-accent),0_0_20px_color-mix(in_srgb,var(--app-accent)_20%,transparent)]'
                    : 'border-white/15 text-[#b3b3b3] hover:border-white/30'
            }`}
        >
            {dragOverContainer === container && dragSection
                ? <span className="inline-flex items-center gap-2"><span className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: accent }} />Drop <span className="font-semibold" style={{ color: accent }}>{sectionLabel(dragSection)}</span> into {label}</span>
                : `Drop a section here to move into ${label}`}
        </div>
    ) : null;

    const miniBlock = (key: keyof AppearanceSettings['blockContainers'], title: string, body: React.ReactNode) => {
        const id = String(key);
        const isTarget = dragOverSection === id && dragSection !== null && dragSection !== id;
        const isDragging = dragSection === id;
        return (
        <div key={id} className={`relative mb-2 rounded-lg bg-white/[0.04] p-2 ring-1 transition ${isTarget ? 'ring-[var(--app-accent)] bg-[color:var(--app-accent)]/10 shadow-[0_0_0_1px_var(--app-accent)]' : 'ring-white/10'} ${layoutEditing ? 'cursor-grab' : ''} ${isDragging ? 'opacity-60' : ''}`}
            draggable={layoutEditing}
            onDragStart={() => setDragSection(id)}
            onDragEnd={clearDragUi}
            onDragOver={(e) => { if (layoutEditing) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDragOverSection(id); } }}
            onDragLeave={() => setDragOverSection((v) => v === id ? null : v)}
            onDrop={(e) => { e.preventDefault(); if (layoutEditing && dragSection) reorderHomeSection(dragSection, id); clearDragUi(); }}
        >
            {renderDropMarker(id)}
            <div className="mb-2 flex items-center justify-between gap-2">
                <p className="truncate text-xs font-semibold text-white">{title}</p>
                {layoutEditing && (
                    <select value={blockContainer(key)} onChange={(e) => setBlockContainer(key, e.target.value as any)} className="rounded bg-[#1f1f1f] px-1.5 py-1 text-[10px] text-white">
                        <option value="main">Main</option>
                        <option value="left">Left</option>
                        <option value="right">Right</option>
                    </select>
                )}
            </div>
            <div className="max-h-56 overflow-auto">{body}</div>
        </div>
        );
    };

    const movedBlocksFor = (container: 'left'|'right') => (settings.homeSectionOrder ?? []).filter((k) => blockContainer(k as any) === container).map((k) => {
        if (k === 'quick_picks' && settings.showQuickPicks) return miniBlock('quick_picks', 'Quick picks', <div className="space-y-1">{playlists.slice(0,6).map((p, i) => <button key={p.id ?? i} type="button" onClick={() => playUri(p.uri)} className="block w-full truncate rounded bg-white/5 px-2 py-1 text-left text-[11px] text-[#ddd] hover:bg-white/10">{p.name}</button>)}</div>);
        if (k === 'recent' && settings.showRecent) return miniBlock('recent', 'Recently played', <div className="space-y-1">{recentItems.slice(0,8).map((it,i)=><button key={`${it.track?.id ?? i}`} type="button" onClick={()=>playUri(it.track?.uri, it.track ?? null)} className="block w-full truncate rounded bg-white/5 px-2 py-1 text-left text-[11px] text-[#ddd] hover:bg-white/10">{it.track?.name ?? 'Track'}</button>)}</div>);
        if (k === 'playlists' && settings.showPlaylists) return miniBlock('playlists', 'Playlists / Top tracks', <div className="space-y-1">{playlists.slice(0,8).map((p,i)=><button key={p.id ?? i} type="button" onClick={()=>playUri(p.uri)} className="block w-full truncate rounded bg-white/5 px-2 py-1 text-left text-[11px] text-[#ddd] hover:bg-white/10">{p.name}</button>)}</div>);
        if (k === 'recommendations' && settings.showRecommendationTable) return miniBlock('recommendations', 'Recommendations', <div className="space-y-1">{tracks.slice(0,8).map((t,i)=><button key={t.id ?? i} type="button" onClick={()=>playUri(t.uri,t)} className="block w-full truncate rounded bg-white/5 px-2 py-1 text-left text-[11px] text-[#ddd] hover:bg-white/10">{t.name}</button>)}</div>);
        return null;
    });
    const [resizingSection, setResizingSection] = useState<keyof AppearanceSettings['sectionHeights'] | null>(null);
    const sectionResizeRef = useRef<{ key: keyof AppearanceSettings['sectionHeights']; startY: number; startH: number } | null>(null);
    useEffect(() => {
        if (!resizingSection) return;
        const onMove = (e: MouseEvent) => {
            const r = sectionResizeRef.current;
            if (!r) return;
            const raw = Math.max(120, Math.min(900, r.startH + (e.clientY - r.startY)));
            const nextH = snap(raw, 8);
            setLocalSettings((prev) => ({ ...prev, sectionHeights: { ...prev.sectionHeights, [r.key]: nextH } }));
        };
        const onUp = () => {
            const r = sectionResizeRef.current;
            setResizingSection(null);
            sectionResizeRef.current = null;
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
            if (r) {
                setLocalSettings((prev) => {
                    void saveLayoutSettings(prev);
                    return prev;
                });
            }
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    }, [resizingSection]);
    const moveHomeSection = (key: AppearanceSettings['homeSectionOrder'][number], dir: -1 | 1) => {
        const arr = [...(settings.homeSectionOrder ?? DEFAULT_APPEARANCE.homeSectionOrder)];
        const idx = arr.indexOf(key);
        if (idx < 0) return;
        const nextIdx = idx + dir;
        if (nextIdx < 0 || nextIdx >= arr.length) return;
        [arr[idx], arr[nextIdx]] = [arr[nextIdx], arr[idx]];
        const next = { ...settings, homeSectionOrder: arr };
        setLocalSettings(next);
        void saveLayoutSettings(next);
    };
    const reorderHomeSection = (fromKey: string, toKey: string) => {
        if (fromKey === toKey) return;
        const arr = [...(settings.homeSectionOrder ?? DEFAULT_APPEARANCE.homeSectionOrder)];
        const from = arr.indexOf(fromKey as any);
        const to = arr.indexOf(toKey as any);
        if (from < 0 || to < 0) return;
        arr.splice(from, 1);
        arr.splice(to, 0, fromKey as any);
        const next = { ...settings, homeSectionOrder: arr as any };
        setLocalSettings(next);
        void saveLayoutSettings(next);
    };
    const toggleHomeSection = (key: keyof AppearanceSettings, value: boolean) => {
        const next = { ...settings, [key]: value } as AppearanceSettings;
        setLocalSettings(next);
        void saveLayoutSettings(next);
    };

    return (
        <>
            <Head title="Custify" />
            <div
                className={`h-screen overflow-hidden ${fontClass} antialiased ${t.root}`}
                style={{
                    ['--app-accent' as string]: accent,
                    ['--song-row-h' as string]: `${settings.songRowHeight}px`,
                    ['--card-min-w' as string]: `${settings.cardMinWidth}px`,
                    ['--section-gap' as string]: `${settings.sectionGap}px`,
                    fontSize: `${settings.baseFontSize}px`,
                    ...(fontStyle ?? {}),
                }}
            >
                {(settings.customFontData && settings.font === 'custom') && (
                    <style>{`@font-face{font-family:'${customFontFamily}';src:url('${settings.customFontData}') format('truetype');font-display:swap;}`}</style>
                )}
                <style>{`
${Object.entries(settings.ui?.modules ?? {}).filter(([,v]) => v === false).map(([k]) => `[data-module="${k}"]{display:none !important;}`).join('\n')}
${settings.customCss ?? ''}
`}</style>
                <div className="flex h-[calc(100vh-72px)] gap-2 p-2 pb-0">
                    {/* Left sidebar */}
                    {settings.showLeftSidebar && (
                    <aside
                        data-module="leftSidebar"
                        data-section="left-sidebar"
                        className={`hidden shrink-0 flex-col gap-2 overflow-hidden lg:flex ${draggingPanel ? '' : 'transition-[width] duration-150'}`}
                        style={{ width: leftWidth, minWidth: 72, maxWidth: 520 }}
                    >
                        <div className={`rounded-lg ${t.side} p-3 ${leftWidth > 140 ? 'xl:px-4 xl:py-3' : 'px-2'}`}>
                            <div className={`flex items-center gap-2 ${leftWidth > 140 ? 'justify-between' : 'justify-center'}`}>
                                <div className="flex items-center gap-2 min-w-0">
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-black text-white shadow-[0_0_0_1px_rgba(255,255,255,0.08)]" style={{ backgroundColor: accent }}>
                                        C
                                    </div>
                                    {leftWidth > 140 && <span className={`hidden truncate text-base font-bold tracking-tight lg:inline ${isLight ? 'text-[#1f1f1f]' : 'text-white'}`}>Custify</span>}
                                </div>
                            </div>
                        </div>

                        <div className={`flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg ${t.side}`}>
                            {renderContainerDropHint('left', 'Left sidebar')}
                            {movedBlocksFor('left')}
                            <div className={`flex items-center ${leftWidth > 140 ? 'justify-between px-4 py-3' : 'justify-center px-2 py-3'}`}>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setLibraryMode((m) => {
                                            const next = m === 'collapsed' ? 'default' : m === 'default' ? 'expanded' : 'collapsed';
                                            setLeftWidth(next === 'collapsed' ? 72 : next === 'expanded' ? 420 : 320);
                                            return next;
                                        });
                                    }}
                                    className={`flex items-center text-[#b3b3b3] transition hover:text-white ${leftWidth > 140 ? 'gap-3 px-2 py-2' : 'justify-center rounded-full p-2'}`}
                                    aria-label="Toggle library size"
                                    aria-expanded={leftWidth > 100}
                                    title="Toggle library size (drag edge to resize)"
                                >
                                    <LibraryIcon />
                                    {leftWidth > 140 && <span className="hidden text-base font-bold lg:inline">Your Library</span>}
                                </button>
                                {leftWidth > 220 && (
                                    <div className="hidden items-center gap-1 lg:flex">
                                        <IconButton label="Create" onClick={() => {}}>
                                            <PlusIcon />
                                        </IconButton>
                                        <IconButton label="Refresh" onClick={() => router.reload({ only: ['spotify'] })}>
                                            <ArrowRightIcon />
                                        </IconButton>
                                    </div>
                                )}
                            </div>

                            {leftWidth > 220 && (
                                <div className="hidden px-4 pb-2 lg:block">
                                    <span className="inline-flex rounded-full bg-[#232323] px-3 py-1.5 text-sm font-normal text-white transition hover:bg-[#2a2a2a]">
                                        Playlists
                                    </span>
                                </div>
                            )}

                            {leftWidth > 220 && (
                                <div className="hidden items-center justify-between gap-2 px-4 py-2 text-[#b3b3b3] lg:flex">
                                    <div className="relative min-w-0 flex-1">
                                        <div className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2"><SmallSearchIcon className="h-4 w-4" /></div>
                                        <input value={libraryQuery} onChange={(e) => setLibraryQuery(e.target.value)} placeholder="Search in Your Library" className="h-8 w-full rounded-md bg-[#242424] pr-2 pl-8 text-xs text-white placeholder:text-[#8f8f8f] outline-none focus:ring-1 focus:ring-white/20" />
                                    </div>
                                    <button className="flex shrink-0 items-center gap-2 text-sm hover:text-white">
                                        <span>Recents</span>
                                        <ListIcon />
                                    </button>
                                </div>
                            )}

                            <div className={`min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-2 ${leftWidth > 140 ? 'px-2' : 'px-1'}`}>
                                <ul className="space-y-0.5">
                                    {(() => {
                                        const likedRef: CollectionRef = { type: 'liked', id: 'liked', name: 'Liked Songs', image: null, uri: null, owner: displayName };
                                        const sourcePlaylists = Array.isArray(spotify.playlists) ? spotify.playlists : [];
                                        const q = libraryQuery.trim().toLowerCase();
                                        const items: CollectionRef[] = [
                                            likedRef,
                                            ...sourcePlaylists
                                                .filter((p) => !!p && (!!p.id || !!p.uri || !!p.name))
                                                .map((p) => ({ type: 'playlist' as const, id: p.id ?? (p.uri ?? p.name ?? ''), name: p.name ?? 'Playlist', image: p.images?.[0]?.url ?? null, uri: p.uri ?? null, owner: p.owner?.display_name ?? displayName })),
                                        ];
                                        return items.filter((it) => {
                                            if (!q) return true;
                                            return it.name.toLowerCase().includes(q) || (it.owner ?? '').toLowerCase().includes(q) || (it.type === 'liked' && 'liked songs'.includes(q));
                                        }).map((item, index) => {
                                            const isOpen = nav === 'collection' && selectedCollection?.type === item.type && selectedCollection?.id === item.id;
                                            const contextUri = item.type === 'liked' ? null : item.uri;
                                            const isPlayingContext = !!contextUri && playback?.context?.uri === contextUri && !!playback?.is_playing;
                                            const isPausedContext = !!contextUri && playback?.context?.uri === contextUri && !playback?.is_playing;
                                            const showPlay = true;
                                            const canPlayThis = item.type === 'liked' ? spotify.is_premium : (spotify.is_premium && !!item.uri);
                                            const playLabel = isPlayingContext ? `Pause ${item.name}` : `Play ${item.name}`;
                                            const handlePlay = (e: React.MouseEvent) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                if (!canPlayThis) return;
                                                if (isPlayingContext) {
                                                    void runPlayerAction('/spotify/player/pause', {}, 'pause');
                                                    return;
                                                }
                                                if (item.type === 'liked') {
                                                    // Liked songs: play user's saved tracks context isn't directly URI-addressable; play first liked track via collection load fallback.
                                                    void (async () => {
                                                        try {
                                                            const res = await window.fetch(`/spotify/collection/tracks?type=liked&id=liked&limit=1&offset=0`, { headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin' });
                                                            const data = await res.json().catch(() => null);
                                                            const first = data?.items?.[0]?.track?.uri;
                                                            if (first) await runPlayerAction('/spotify/player/play', { uris: [first] }, 'play');
                                                        } catch {}
                                                    })();
                                                    return;
                                                }
                                                if (item.uri) void playUri(item.uri);
                                            };
                                            const rowLabel = item.type === 'liked' ? 'Liked Songs, playlist' : `${item.name}, playlist`;
                                            return (
                                                <li key={`${item.type}-${item.id}-${index}`}>
                                                    <div
                                                        role="button"
                                                        tabIndex={0}
                                                        aria-label={rowLabel}
                                                        onClick={() => openCollection(item)}
                                                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCollection(item); } }}
                                                        className={`group flex w-full items-center rounded-md text-left hover:bg-[#1a1a1a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${isOpen ? 'bg-[#2a2a2a]' : ''} ${leftWidth > 180 ? 'gap-3 p-2' : 'justify-center p-2'}`}
                                                        title={item.name}
                                                    >
                                                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded bg-[#282828]">
                                                            {item.image ? (
                                                                <img src={item.image} alt="" className={`h-full w-full object-cover transition ${canPlayThis ? 'group-hover:opacity-40 group-focus-within:opacity-40' : ''}`} />
                                                            ) : (
                                                                <div className={`flex h-full w-full items-center justify-center text-white ${item.type === 'liked' ? 'bg-gradient-to-br from-[#4f3cc9] to-[#b8d7d0]' : 'bg-gradient-to-br from-[#333] to-[#232323] text-[#b3b3b3]'} ${canPlayThis ? 'group-hover:opacity-40 group-focus-within:opacity-40' : ''}`}>
                                                                    {item.type === 'liked' ? <HeartIcon className="h-5 w-5" /> : <MusicNoteIcon className="h-6 w-6" />}
                                                                </div>
                                                            )}
                                                            {showPlay && (
                                                                <button
                                                                    type="button"
                                                                    onClick={handlePlay}
                                                                    onKeyDown={(e) => e.stopPropagation()}
                                                                    className={`absolute inset-0 hidden items-center justify-center bg-black/10 text-white opacity-0 transition-opacity duration-150 focus-visible:opacity-100 focus-visible:outline-none sm:flex sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 ${(!canPlayThis) ? 'cursor-not-allowed' : ''}`}
                                                                    aria-label={playLabel}
                                                                    title={canPlayThis ? playLabel : 'Spotify Premium is required to play'}
                                                                    aria-disabled={!canPlayThis}
                                                                    tabIndex={0}
                                                                >
                                                                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--app-accent)] text-black shadow-lg">
                                                                        {isPlayingContext ? <PauseIcon /> : <PlayIcon />}
                                                                    </span>
                                                                </button>
                                                            )}
                                                            {(isPlayingContext || isPausedContext) && (
                                                                <span className="pointer-events-none absolute right-1 bottom-1 h-2 w-2 rounded-full bg-[var(--app-accent)] sm:hidden" aria-hidden="true" />
                                                            )}
                                                        </div>
                                                        {leftWidth > 180 && (
                                                            <div className="hidden min-w-0 lg:block">
                                                                <p className={`truncate text-base font-normal ${isOpen || isPlayingContext || isPausedContext ? 'text-[var(--app-accent)]' : 'text-white'}`}>{item.name}</p>
                                                                <p className="truncate text-sm text-[#b3b3b3]">
                                                                    {item.type === 'liked' ? 'Playlist' : 'Playlist'} • {item.owner ?? displayName}
                                                                </p>
                                                            </div>
                                                        )}
                                                    </div>
                                                </li>
                                            );
                                        });
                                    })()}
                                    {playlists.length === 0 && leftWidth > 180 && (
                                        <li className="hidden px-3 py-4 text-sm text-[#b3b3b3] lg:block">Your playlists will appear here.</li>
                                    )}
                                </ul>
                            </div>
                        </div>
                    </aside>
                    )}

                    <div
                        className="group hidden w-2 shrink-0 cursor-col-resize items-stretch justify-center lg:flex"
                        onMouseDown={(e) => {
                            e.preventDefault();
                            dragRef.current = { panel: 'left', startX: e.clientX, startWidth: leftWidth };
                            setDraggingPanel('left');
                            document.body.style.cursor = 'col-resize';
                            document.body.style.userSelect = 'none';
                        }}
                        title="Drag to resize library"
                        aria-label="Resize library panel"
                        role="separator"
                        aria-orientation="vertical"
                    >
                        <div className={`my-1 w-[3px] rounded-full transition ${draggingPanel === 'left' ? 'bg-white/50' : 'bg-transparent group-hover:bg-white/30'}`} />
                    </div>

                    {/* Main panel */}
                    <main data-module="mainPanel" data-section="main-panel" className={`relative min-w-0 flex-1 overflow-hidden rounded-lg ${t.panel}`}>
                        <div className="h-full overflow-y-auto" id="main-pane" data-section="main-scroll">
                            {/* Header */}
                            {settings.ui?.modules?.topBar !== false && (
                            <div data-section="top-bar" data-module="topBar" className={`sticky top-0 z-30 px-4 py-3 backdrop-blur-md sm:px-6 ${isLight ? 'bg-[#f7f6f3]/80' : 'bg-[#121212]/70'}`}>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => window.history.back()}
                                        className="group relative inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white/90 hover:bg-black"
                                        aria-label="Go back"
                                    >
                                        <ChevronLeftIcon />
                                        <span className="pointer-events-none absolute top-full left-1/2 z-30 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#282828] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">Go back</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => window.history.forward()}
                                        className="group relative inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white/70 hover:bg-black"
                                        aria-label="Go forward"
                                    >
                                        <ChevronRightIcon />
                                        <span className="pointer-events-none absolute top-full left-1/2 z-30 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#282828] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">Go forward</span>
                                    </button>

                                    <div data-module="searchBar" className="ml-2 flex min-w-0 w-full max-w-[520px] items-center gap-2 rounded-full bg-[#1f1f1f] p-1 ring-1 ring-white/5" role="search">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setNav('home');
                                                setQuery('');
                                                setSearchResults(null);
                                            }}
                                            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${nav === 'home' ? 'bg-[#2a2a2a] text-white' : 'text-[#b3b3b3] hover:bg-[#2a2a2a] hover:text-white'}`}
                                            aria-label="Home"
                                            title="Home"
                                        >
                                            <HomeIcon active={nav === 'home'} />
                                        </button>
                                        <div className="relative min-w-0 flex-1">
                                            <div className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-[#b3b3b3]">
                                                <SmallSearchIcon className="h-4 w-4" />
                                            </div>
                                            <input
                                                ref={searchInputRef}
                                                value={query}
                                                onChange={(e) => {
                                                    setQuery(e.target.value);
                                                    setPredictiveOpen(true);
                                                }}
                                                onFocus={() => { if (query.trim().length >= 2 || searchResults) setPredictiveOpen(true); }}
                                                onBlur={() => { window.setTimeout(() => setPredictiveOpen(false), 120); }}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        if (query.trim().length >= 2) {
                                                            e.preventDefault();
                                                            setPredictiveOpen(false);
                                                            setNav('search');
                                                        }
                                                        return;
                                                    }
                                                    if (e.key === 'Escape') {
                                                        if (predictiveOpen) {
                                                            e.preventDefault();
                                                            setPredictiveOpen(false);
                                                        } else if (query) {
                                                            e.preventDefault();
                                                            setQuery('');
                                                            setSearchResults(null);
                                                        } else {
                                                            (e.target as HTMLInputElement).blur();
                                                        }
                                                    }
                                                }}
                                                placeholder="What do you want to play?"
                                                aria-label="Search"
                                                aria-keyshortcuts="/ Control+K Meta+K"
                                                title="Search (/ or Ctrl+K)"
                                                className="h-9 w-full rounded-full bg-transparent pr-8 pl-8 text-sm text-white placeholder:text-[#8f8f8f] outline-none"
                                            />
                                            {query && (
                                                <button type="button" onClick={() => { setQuery(''); setSearchResults(null); setPredictiveOpen(false); searchInputRef.current?.focus(); }} className="absolute top-1/2 right-2 -translate-y-1/2 text-[#b3b3b3] hover:text-white" aria-label="Clear search">×</button>
                                            )}
                                            {predictiveOpen && query.trim().length >= 2 && (
                                                <div className="absolute top-full left-0 right-0 z-50 mt-2 overflow-hidden rounded-xl border border-white/10 bg-[#242424] shadow-2xl">
                                                    <div className="max-h-[360px] overflow-y-auto p-2">
                                                        {searchLoading && <p className="px-3 py-2 text-sm text-[#b3b3b3]">Searching…</p>}
                                                        {!searchLoading && searchError && <p className="px-3 py-2 text-sm text-red-200">{searchError}</p>}
                                                        {!searchLoading && !searchError && (() => {
                                                            const tracks = (searchResults?.tracks?.items ?? []).filter((t): t is SpotifyTrack => !!t && !!(t.uri || t.id)).slice(0, 4);
                                                            const artists = ((searchResults?.artists?.items ?? []) as any[]).filter((a) => !!a?.name).slice(0, 2);
                                                            const albums = ((searchResults?.albums?.items ?? []) as any[]).filter((a) => !!a?.name).slice(0, 2);
                                                            const playlists = (searchResults?.playlists?.items ?? []).filter((p): p is SpotifyPlaylist => !!p && !!p.name).slice(0, 2);
                                                            const hasAny = tracks.length + artists.length + albums.length + playlists.length > 0;
                                                            if (!hasAny) return <p className="px-3 py-2 text-sm text-[#b3b3b3]">No matches yet.</p>;
                                                            return (
                                                                <div className="space-y-1">
                                                                    {tracks.map((track, i) => (
                                                                        <button key={track.id ?? `pt-${i}`} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { void playUri(track.uri, track); setPredictiveOpen(false); }} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-white/10">
                                                                            <div className="h-9 w-9 shrink-0 overflow-hidden rounded bg-[#333]">{track.album?.images?.[0]?.url ? <img src={track.album.images[0].url} alt="" className="h-full w-full object-cover" /> : null}</div>
                                                                            <div className="min-w-0 flex-1">
                                                                                <p className="truncate text-sm text-white">{track.name}</p>
                                                                                <p className="truncate text-xs text-[#b3b3b3]">Song • {formatArtists(track.artists)}</p>
                                                                            </div>
                                                                        </button>
                                                                    ))}
                                                                    {artists.map((artist: any, i: number) => (
                                                                        <button key={artist.id ?? `pa-${i}`} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setQuery(artist.name ?? query); setNav('search'); setPredictiveOpen(false); }} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-white/10">
                                                                            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-[#333]">{artist.images?.[0]?.url ? <img src={artist.images[0].url} alt="" className="h-full w-full object-cover" /> : null}</div>
                                                                            <div className="min-w-0 flex-1">
                                                                                <p className="truncate text-sm text-white">{artist.name}</p>
                                                                                <p className="truncate text-xs text-[#b3b3b3]">Artist</p>
                                                                            </div>
                                                                        </button>
                                                                    ))}
                                                                    {albums.map((album: any, i: number) => (
                                                                        <button key={album.id ?? `pal-${i}`} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { if (album.uri) void playUri(album.uri); setNav('search'); setPredictiveOpen(false); }} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-white/10">
                                                                            <div className="h-9 w-9 shrink-0 overflow-hidden rounded bg-[#333]">{album.images?.[0]?.url ? <img src={album.images[0].url} alt="" className="h-full w-full object-cover" /> : null}</div>
                                                                            <div className="min-w-0 flex-1">
                                                                                <p className="truncate text-sm text-white">{album.name}</p>
                                                                                <p className="truncate text-xs text-[#b3b3b3]">Album • {formatArtists(album.artists)}</p>
                                                                            </div>
                                                                        </button>
                                                                    ))}
                                                                    {playlists.map((pl, i) => (
                                                                        <button key={pl.id ?? `pp-${i}`} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { if (pl.uri) void playUri(pl.uri); setNav('search'); setPredictiveOpen(false); }} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-white/10">
                                                                            <div className="h-9 w-9 shrink-0 overflow-hidden rounded bg-[#333]">{pl.images?.[0]?.url ? <img src={pl.images[0].url} alt="" className="h-full w-full object-cover" /> : null}</div>
                                                                            <div className="min-w-0 flex-1">
                                                                                <p className="truncate text-sm text-white">{pl.name}</p>
                                                                                <p className="truncate text-xs text-[#b3b3b3]">Playlist • {pl.owner?.display_name ?? 'Spotify'}</p>
                                                                            </div>
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            );
                                                        })()}
                                                    </div>
                                                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setNav('search'); setPredictiveOpen(false); }} className="block w-full border-t border-white/10 px-3 py-2 text-left text-xs text-[#b3b3b3] hover:bg-white/5 hover:text-white">
                                                        Press Enter to see all results
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                    </div>

                                    <div className="ml-auto flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setLayoutEditing((v) => !v)}
                                            className={`group relative inline-flex h-8 w-8 items-center justify-center rounded-full text-white hover:bg-black ${layoutEditing ? 'bg-white/25 ring-1 ring-white/30' : 'bg-black/60'}`}
                                            aria-pressed={layoutEditing}
                                            aria-label={layoutEditing ? 'Done editing layout' : 'Edit layout'}
                                        >
                                            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                                                <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25Zm2.92 2.33H5v-.92l9.06-9.06.92.92L5.92 19.58ZM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83Z"/>
                                            </svg>
                                            <span className="pointer-events-none absolute top-full left-1/2 z-30 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#282828] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">{layoutEditing ? 'Done editing' : 'Edit layout'}</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => router.reload({ only: ['spotify'] })}
                                            className="group relative inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black"
                                            aria-label="Refresh"
                                        >
                                            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                                                <path d="M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.75 10h-2.1A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35Z"/>
                                            </svg>
                                            <span className="pointer-events-none absolute top-full left-1/2 z-30 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#282828] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">Refresh</span>
                                        </button>
                                        <button className="group relative inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-[#eaeaea] hover:bg-black" aria-label="Notifications">
                                            <BellIcon />
                                            <span className="pointer-events-none absolute top-full left-1/2 z-30 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#282828] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">Notifications</span>
                                        </button>
                                        <div className="group relative">
                                            <button className="group/btn relative flex h-8 w-8 items-center justify-center rounded-full bg-black/60 p-1" aria-label="Profile menu">
                                                {avatarUrl ? (
                                                    <img src={avatarUrl} alt="" className="h-full w-full rounded-full object-cover" />
                                                ) : (
                                                    <span className="flex h-full w-full items-center justify-center rounded-full bg-[#19a34a] text-sm font-bold text-black">
                                                        {displayName.slice(0, 1).toUpperCase()}
                                                    </span>
                                                )}
                                                <span className="pointer-events-none absolute top-full left-1/2 z-30 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#282828] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover/btn:opacity-100 group-focus-visible/btn:opacity-100">{displayName}</span>
                                            </button>
                                            <div className="absolute top-full right-0 z-40 mt-2 hidden min-w-[180px] rounded bg-[#282828] p-1 shadow-2xl group-hover:block group-focus-within:block">
                                                <div className="border-b border-white/10 px-3 py-2 text-xs text-[#b3b3b3]">
                                                    {displayName} • {spotify.profile?.product ?? 'Spotify'}
                                                </div>
                                                <Link href="/settings" className="block rounded px-3 py-3 text-sm hover:bg-[#3e3e3e]">
                                                    Settings
                                                </Link>
                                                {spotify.profile?.external_urls?.spotify && (
                                                    <a href={spotify.profile.external_urls.spotify} target="_blank" rel="noreferrer" className="block rounded px-3 py-3 text-sm hover:bg-[#3e3e3e]">
                                                        Account
                                                    </a>
                                                )}
                                                <button type="button" onClick={() => router.post('/logout')} className="block w-full rounded px-3 py-3 text-left text-sm hover:bg-[#3e3e3e]">
                                                    Log out
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            )}

                            {(rateLimitUntilMs && rateLimitUntilMs > rateLimitNow) && (
                                <div className="px-4 pt-2 sm:px-6">
                                    <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                                        Spotify is rate limiting this app. Paused for {formatRetryRemaining(rateLimitUntilMs - rateLimitNow)}. Controls that need Spotify are temporarily disabled; cached content still works.
                                    </div>
                                </div>
                            )}
                            {(flash?.error || spotify.error || actionError) && (
                                <div className="space-y-2 px-4 pt-2 sm:px-6">
                                    {flash?.error && <Banner text={flash.error} />}
                                    {spotify.error && (
                                        <div className="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                                            <div className="flex flex-wrap items-center justify-between gap-3">
                                                <span>{spotify.error}</span>
                                                <a href="/login" className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20">Reconnect Spotify</a>
                                            </div>
                                        </div>
                                    )}
                                    {actionError && <Banner text={actionError} />}
                                </div>
                            )}

                            {lyricsViewOpen && (
                                <section aria-label="Lyrics" className="border-b border-white/10 bg-[#121212]/70 px-4 py-5 sm:px-6">
                                    <div className="mx-auto flex max-w-4xl flex-col gap-4">
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div>
                                                <p className="text-xs font-semibold tracking-[0.18em] text-[#b3b3b3] uppercase">Lyrics</p>
                                                <h2 className="mt-1 text-2xl font-bold text-white">{currentTrack?.name ?? 'No track playing'}</h2>
                                                <p className="mt-1 text-sm text-[#b3b3b3]">{currentTrack ? formatArtists(currentTrack.artists) : 'Start playing a song to load lyrics.'}</p>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <label className="text-xs text-[#b3b3b3]">
                                                    Text size
                                                    <select value={lyricsTextSize} onChange={(e) => setLyricsTextSize(e.target.value as 'sm' | 'md' | 'lg')} className="ml-2 rounded bg-[#1f1f1f] px-2 py-1 text-xs text-white">
                                                        <option value="sm">Small</option>
                                                        <option value="md">Medium</option>
                                                        <option value="lg">Large</option>
                                                    </select>
                                                </label>
                                                <label className="text-xs text-[#b3b3b3]">
                                                    Sync offset
                                                    <input type="range" min={-2000} max={2000} step={100} value={lyricsOffsetMs} onChange={(e) => setLyricsOffsetMs(Number(e.target.value))} className="ml-2 w-28 align-middle" />
                                                    <span className="ml-2 tabular-nums text-white">{(lyricsOffsetMs / 1000).toFixed(1)}s</span>
                                                </label>
                                                <button type="button" onClick={() => setLyricsViewOpen(false)} className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15">Close</button>
                                            </div>
                                        </div>

                                        {Date.now() < lyricsManualScrollUntil && (
                                            <div>
                                                <button type="button" onClick={() => { setLyricsManualScrollUntil(0); }} className="rounded-full px-3 py-1.5 text-xs font-semibold text-black" style={{ backgroundColor: accent }}>
                                                    Jump to current line
                                                </button>
                                            </div>
                                        )}

                                        <div
                                            ref={lyricsListRef}
                                            onScroll={() => setLyricsManualScrollUntil(Date.now() + 3000)}
                                            className="max-h-[50vh] overflow-y-auto rounded-xl bg-black/20 px-4 py-6"
                                            role="region"
                                            aria-label="Lyrics"
                                        >
                                            {lyricsLoading && <p className="text-center text-sm text-[#b3b3b3]">Loading lyrics...</p>}
                                            {!lyricsLoading && lyricsError && <p className="text-center text-sm text-[#b3b3b3]">{lyricsError}</p>}
                                            {!lyricsLoading && !lyricsError && lyrics?.found && lyrics.instrumental && (
                                                <p className="text-center text-lg text-white">Instrumental</p>
                                            )}
                                            {!lyricsLoading && !lyricsError && lyrics?.found && !lyrics.instrumental && parsedLyrics.lines.length > 0 && (
                                                <div className={`mx-auto max-w-3xl space-y-3 ${lyricsTextSize === 'sm' ? 'text-lg' : lyricsTextSize === 'lg' ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'}`}>
                                                    {parsedLyrics.lines.map((line, i) => {
                                                        const active = i === activeLineIndex;
                                                        const past = i < activeLineIndex;
                                                        return (
                                                            <button
                                                                key={`${line.timeMs}-${i}`}
                                                                type="button"
                                                                data-lyric-index={i}
                                                                aria-current={active ? 'true' : undefined}
                                                                onClick={() => {
                                                                    const pos = Math.max(0, line.timeMs + parsedLyrics.offsetMs + lyricsOffsetMs);
                                                                    void runPlayerAction('/spotify/player/seek', { position_ms: pos }, 'seek');
                                                                }}
                                                                className={`block w-full text-left transition ${active ? 'font-bold text-white' : past ? 'text-white/35' : 'text-white/70 hover:text-white'}`}
                                                            >
                                                                {line.text || '♪'}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                            {!lyricsLoading && !lyricsError && lyrics?.found && !lyrics.instrumental && parsedLyrics.lines.length === 0 && lyrics.plain && (
                                                <div>
                                                    <p className="mb-4 text-center text-xs text-[#b3b3b3]">Unsynced lyrics</p>
                                                    <div className="mx-auto max-w-3xl whitespace-pre-line text-base leading-8 text-[#e5e5e5]">{lyrics.plain}</div>
                                                </div>
                                            )}
                                            {!lyricsLoading && !lyricsError && (!lyrics || !lyrics.found) && (
                                                <p className="text-center text-sm text-[#b3b3b3]">No lyrics found for this track.</p>
                                            )}
                                        </div>
                                        <p className="text-[11px] text-[#8f8f8f]">Lyrics: LRCLIB</p>
                                    </div>
                                </section>
                            )}

                            {layoutEditing && (
                                <div className="mx-4 mt-3 rounded-xl border border-white/10 bg-black/25 p-4 sm:mx-6">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <p className="text-sm font-semibold text-white">Live layout editor</p>
                                            <p className="mt-1 text-xs text-[#b3b3b3]">Drag sections to reorder, resize panel edges/section handles, and move sections between Main / Left sidebar / Now Playing containers. Changes save to your account.</p>
                                        </div>
                                        <p className="text-xs text-[#b3b3b3]">{savingLayout ? 'Saving…' : 'Saved automatically'}</p>
                                    </div>
                                    <div className="mt-4 grid gap-3 lg:grid-cols-2">
                                        <div className="space-y-2 rounded-lg bg-white/[0.04] p-3">
                                            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#b3b3b3]">Panels & sections</p>
                                            {([
                                                ['showLeftSidebar', 'Left sidebar'],
                                                ['nowPlayingPanel', 'Now Playing panel'],
                                                ['showQuickPicks', 'Quick picks'],
                                                ['showRecent', 'Recently played'],
                                                ['showPlaylists', 'Playlists / top tracks'],
                                                ['showRecommendationTable', 'Recommendations table'],
                                            ] as const).map(([key, label]) => (
                                                <label key={key} className="flex items-center justify-between gap-3 text-sm text-white">
                                                    <span>{label}</span>
                                                    <input type="checkbox" checked={!!(settings as any)[key]} onChange={(e) => {
                                                        const next = { ...settings, [key]: e.target.checked } as AppearanceSettings;
                                                        if (key === 'nowPlayingPanel') setNowPlayingOpen(e.target.checked);
                                                        if (key === 'showLeftSidebar') { /* handled by settings */ }
                                                        setLocalSettings(next);
                                                        void saveLayoutSettings(next);
                                                    }} />
                                                </label>
                                            ))}
                                        </div>
                                        <div className="space-y-2 rounded-lg bg-white/[0.04] p-3">
                                            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#b3b3b3]">Home section order</p>
                                            {(settings.homeSectionOrder ?? DEFAULT_APPEARANCE.homeSectionOrder).map((key, idx, arr) => {
                                                const labels: Record<string, string> = { quick_picks: 'Quick picks', recent: 'Recently played', playlists: 'Playlists / top tracks', recommendations: 'Recommendations table' };
                                                const container = (settings.blockContainers as any)?.[key] ?? 'main';
                                                return (
                                                    <div key={key} className="flex items-center justify-between gap-2 rounded-md bg-black/20 px-3 py-2">
                                                        <div className="min-w-0">
                                                            <p className="text-sm text-white">{labels[key] ?? key}</p>
                                                            <div className="mt-1 flex items-center gap-2">
                                                                <span className="text-[11px] text-[#b3b3b3]">Container:</span>
                                                                <select value={container} onChange={(e) => setBlockContainer(key as any, e.target.value as any)} className="rounded bg-[#1f1f1f] px-2 py-1 text-[11px] text-white">
                                                                    <option value="main">Main</option>
                                                                    <option value="left">Left sidebar</option>
                                                                    <option value="right">Now Playing panel</option>
                                                                </select>
                                                            </div>
                                                        </div>
                                                        <div className="flex gap-1">
                                                            <button type="button" disabled={idx === 0} onClick={() => moveHomeSection(key, -1)} className="rounded bg-white/10 px-2 py-1 text-xs disabled:opacity-40">Up</button>
                                                            <button type="button" disabled={idx === arr.length - 1} onClick={() => moveHomeSection(key, 1)} className="rounded bg-white/10 px-2 py-1 text-xs disabled:opacity-40">Down</button>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                            <div className="pt-2">
                                                <Link href="/settings" className="text-xs text-[#b3b3b3] underline hover:text-white">More appearance settings</Link>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Content gradient */}
                            <div className={`${mainHeroClass} px-4 pt-2 pb-6 sm:px-6`} style={heroStyle}>
                                {renderContainerDropHint('main', 'Main content')}
                                {nav === 'collection' && selectedCollection && (
                                    <div className="pb-8" data-section="collection-view">
                                        {collectionLoading && !collectionDetail && (
                                            <div className="animate-pulse">
                                                <div className="flex items-end gap-6 px-6 pt-16 pb-6" style={{ background: 'linear-gradient(180deg, #3a3a3a 0%, transparent 100%)' }}>
                                                    <div className="h-[200px] w-[200px] shrink-0 rounded-md bg-white/10" />
                                                    <div className="min-w-0 flex-1 space-y-3">
                                                        <div className="h-4 w-24 rounded bg-white/10" />
                                                        <div className="h-16 w-2/3 rounded bg-white/10" />
                                                        <div className="h-4 w-1/2 rounded bg-white/10" />
                                                    </div>
                                                </div>
                                                <div className="px-6 pt-6 space-y-2">
                                                    {Array.from({ length: 8 }).map((_, i) => (
                                                        <div key={i} className="flex items-center gap-4 px-4 py-3">
                                                            <div className="h-4 w-4 rounded bg-white/10" />
                                                            <div className="h-10 w-10 rounded bg-white/10" />
                                                            <div className="flex-1 space-y-2"><div className="h-4 w-1/3 rounded bg-white/10" /><div className="h-3 w-1/4 rounded bg-white/10" /></div>
                                                            <div className="h-4 w-24 rounded bg-white/10" />
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {collectionError && !collectionDetail && (
                                            <div className="px-6 py-20 text-center">
                                                <p className="text-lg font-semibold text-white">Couldn't load this collection</p>
                                                <p className="mt-2 text-sm text-[#b3b3b3]">{collectionError}</p>
                                                <button type="button" onClick={() => { setNav('home'); setSelectedCollection(null); }} className="mt-6 rounded-full bg-white px-5 py-2 text-sm font-bold text-black">Back</button>
                                            </div>
                                        )}

                                        {collectionDetail && (() => {
                                            const detail = collectionDetail as any;
                                            const type: string = detail.type ?? selectedCollection.type;
                                            const title: string = detail.name ?? selectedCollection.name ?? 'Untitled';
                                            const images: any[] = Array.isArray(detail.images) ? detail.images : (selectedCollection.image ? [{ url: selectedCollection.image }] : []);
                                            const cover = images[0]?.url as string | undefined;
                                            const ownerName = detail.owner?.display_name ?? selectedCollection.owner ?? displayName;
                                            const isLiked = type === 'liked' || selectedCollection.type === 'liked';
                                            const typeLabel = isLiked ? 'Playlist' : (type === 'album' ? 'Album' : (detail.collaborative ? 'Collaborative Playlist' : (detail.public === false ? 'Private Playlist' : (detail.public === true ? 'Public Playlist' : 'Playlist'))));
                                            const followers = detail.followers?.total as number | undefined;
                                            const totalTracks = Number(detail.items?.total ?? detail.tracks?.total ?? collectionTracksTotal ?? 0);
                                            const loadedTracks = collectionTracks;
                                            const totalDurationMs = loadedTracks.reduce((sum, it) => sum + (Number(it.track?.duration_ms ?? 0) || 0), 0);
                                            const description = (detail.description as string | undefined)?.replace(/<[^>]+>/g, '') ?? '';
                                            const contextUri = isLiked ? (detail.owner?.id ? `spotify:user:${detail.owner.id}:collection` : undefined) : (detail.uri as string | undefined);
                                            const isPlayingThisContext = !!contextUri && playback?.context?.uri === contextUri;
                                            const isPlayingHere = isPlayingThisContext && !!playback?.is_playing;
                                            const headerBg = `linear-gradient(180deg, ${collectionColor} 0%, rgba(18,18,18,0.6) 100%)`;
                                            const playCollection = () => {
                                                if (!spotify.is_premium) return;
                                                if (isPlayingHere) { void runPlayerAction('/spotify/player/pause', {}, 'pause'); return; }
                                                if (contextUri) { void runPlayerAction('/spotify/player/play', { context_uri: contextUri }, 'play'); return; }
                                                // liked fallback
                                                const first = loadedTracks.find((it) => it.track?.uri)?.track?.uri;
                                                if (first) void runPlayerAction('/spotify/player/play', { uris: [first] }, 'play');
                                            };
                                            const playTrackInContext = (trackUri?: string, index?: number) => {
                                                if (!trackUri || !spotify.is_premium) return;
                                                if (contextUri) {
                                                    void runPlayerAction('/spotify/player/play', { context_uri: contextUri, offset: { uri: trackUri } }, 'play');
                                                } else {
                                                    // liked fallback: play uris list from this point
                                                    const uris = loadedTracks.map((it) => it.track?.uri).filter((u): u is string => !!u);
                                                    const start = Math.max(0, uris.indexOf(trackUri));
                                                    if (uris.length > 0) void runPlayerAction('/spotify/player/play', { uris: uris.slice(start) }, 'play');
                                                }
                                            };
                                            const toggleFollow = async () => {
                                                if (isLiked || !selectedCollection?.id) return;
                                                const prev = collectionFollowed;
                                                const next = !collectionFollowed;
                                                setCollectionFollowed(next);
                                                try {
                                                    const uri = `spotify:playlist:${selectedCollection.id}`;
                                                    const res = await window.fetch(`/spotify/library?uris=${encodeURIComponent(uri)}`, { method: next ? 'PUT' : 'DELETE', headers: { Accept: 'application/json', 'X-XSRF-TOKEN': getXsrfToken(), 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin' });
                                                    if (!res.ok) {
                                                        if (res.status === 403 || res.status === 404) {
                                                            setCollectionFollowed(null);
                                                            return;
                                                        }
                                                        setCollectionFollowed(prev);
                                                    }
                                                } catch { setCollectionFollowed(prev); }
                                            };
                                            const rows = (() => {
                                                if (collectionSort === 'default') return loadedTracks;
                                                const copy = [...loadedTracks];
                                                copy.sort((a, b) => {
                                                    const ta = a.track as any; const tb = b.track as any;
                                                    let av: any = ''; let bv: any = '';
                                                    if (collectionSort === 'title') { av = (ta?.name ?? '').toLowerCase(); bv = (tb?.name ?? '').toLowerCase(); }
                                                    else if (collectionSort === 'album') { av = (ta?.album?.name ?? '').toLowerCase(); bv = (tb?.album?.name ?? '').toLowerCase(); }
                                                    else if (collectionSort === 'added') { av = a.added_at ? new Date(a.added_at).getTime() : 0; bv = b.added_at ? new Date(b.added_at).getTime() : 0; }
                                                    else if (collectionSort === 'duration') { av = ta?.duration_ms ?? 0; bv = tb?.duration_ms ?? 0; }
                                                    if (av < bv) return collectionSortDir === 'asc' ? -1 : 1;
                                                    if (av > bv) return collectionSortDir === 'asc' ? 1 : -1;
                                                    return 0;
                                                });
                                                return copy;
                                            })();
                                            const currentTrackId = playback?.item?.id;
                                            return (
                                                <>
                                                    <div className="px-6 pt-14 pb-6" style={{ background: headerBg }}>
                                                        <div className="flex items-end gap-6">
                                                            <div className="h-[clamp(140px,20vw,232px)] w-[clamp(140px,20vw,232px)] shrink-0 overflow-hidden rounded-md bg-[#282828] shadow-2xl">
                                                                {cover ? (
                                                                    <img src={cover} alt="" className="h-full w-full object-cover" />
                                                                ) : (
                                                                    <div className={`flex h-full w-full items-center justify-center ${isLiked ? 'bg-gradient-to-br from-[#4f3cc9] to-[#b8d7d0] text-white' : 'bg-[#333] text-[#b3b3b3]'}`}>
                                                                        {isLiked ? <HeartIcon className="h-16 w-16" /> : <MusicNoteIcon className="h-16 w-16" />}
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div className="min-w-0 flex-1">
                                                                <p className="text-xs font-semibold uppercase tracking-wide text-white/90">{typeLabel}</p>
                                                                <h1 className="mt-2 truncate text-[clamp(2rem,5vw,4.5rem)] font-black leading-none tracking-tight text-white" title={title}>{title}</h1>
                                                                {description && <p className="mt-3 line-clamp-2 max-w-3xl text-sm text-white/70">{description}</p>}
                                                                <div className="mt-4 flex flex-wrap items-center gap-1 text-sm text-white/90">
                                                                    <span className="font-semibold text-white">{ownerName}</span>
                                                                    {followers !== undefined && followers !== null && <><span className="text-white/60">•</span><span className="text-white/70">{formatCount(followers)} saves</span></>}
                                                                    <span className="text-white/60">•</span>
                                                                    <span className="text-white/70">{totalTracks} songs</span>
                                                                    {totalDurationMs > 0 && <><span className="text-white/60">,</span><span className="text-white/60">{formatDurationLong(totalDurationMs)}</span></>}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="sticky top-0 z-20 flex items-center justify-between gap-4 bg-[#121212]/90 px-6 py-4 backdrop-blur-md">
                                                        <div className="flex items-center gap-4">
                                                            <button
                                                                type="button"
                                                                onClick={playCollection}
                                                                disabled={!spotify.is_premium}
                                                                className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[var(--app-accent)] text-black shadow-lg transition hover:scale-[1.04] disabled:cursor-not-allowed disabled:opacity-50"
                                                                aria-label={isPlayingHere ? `Pause ${title}` : `Play ${title}`}
                                                                title={!spotify.is_premium ? 'Spotify Premium is required to play' : (isPlayingHere ? 'Pause' : 'Play')}
                                                            >
                                                                {isPlayingHere ? <PauseIcon className="h-7 w-7" /> : <PlayIcon className="h-7 w-7" />}
                                                            </button>
                                                            <button type="button" className={`text-[#b3b3b3] hover:text-white ${playback?.shuffle_state ? 'text-[var(--app-accent)]' : ''}`} aria-label="Shuffle" aria-pressed={!!playback?.shuffle_state} title={playback?.shuffle_state ? 'Shuffle on' : 'Shuffle off'} onClick={() => { const prev = !!playback?.shuffle_state; const next = !prev; setPlayback((p) => (p ? { ...p, shuffle_state: next } : p)); void runPlayerAction('/spotify/player/shuffle', { state: next }, 'shuffle').then((ok) => { if (!ok) setPlayback((p) => (p ? { ...p, shuffle_state: prev } : p)); }); }}>
                                                                <ShuffleIcon />
                                                            </button>
                                                            {!isLiked && (
                                                                <button type="button" onClick={() => void toggleFollow()} className={`${collectionFollowed ? 'text-[var(--app-accent)]' : 'text-[#b3b3b3] hover:text-white'}`} aria-label={collectionFollowed === true ? 'Remove from Your Library' : collectionFollowed === false ? 'Save to Your Library' : 'Save to Your Library (status unavailable)'} title={collectionFollowed === true ? 'Remove from Your Library' : collectionFollowed === false ? 'Save to Your Library' : 'Save to Your Library (status unavailable)'}>
                                                                    {collectionFollowed === true ? <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--app-accent)] text-black"><CheckIcon className="h-4 w-4" /></span> : <PlusCircleIcon className="h-8 w-8" />}
                                                                </button>
                                                            )}
                                                            <details className="relative">
                                                                <summary className="list-none cursor-pointer text-[#b3b3b3] hover:text-white" aria-label="More options" title="More options"><DotsIcon /></summary>
                                                                <div className="absolute left-0 top-full z-30 mt-2 min-w-[180px] rounded-md bg-[#282828] p-1 shadow-2xl ring-1 ring-white/10">
                                                                    <button type="button" className="flex w-full rounded px-3 py-2 text-left text-sm text-white/90 hover:bg-white/10" onClick={(e) => { const el = (e.currentTarget.closest('details') as HTMLDetailsElement | null); if (el) el.open = false; const first = loadedTracks.find((it) => it.track?.uri)?.track?.uri; if (first) void runPlayerAction('/spotify/player/queue', { uri: first }, 'add to queue'); }}>Add to queue</button>
                                                                    <button type="button" className="flex w-full rounded px-3 py-2 text-left text-sm text-white/90 hover:bg-white/10" onClick={async (e) => { const el = (e.currentTarget.closest('details') as HTMLDetailsElement | null); if (el) el.open = false; const url = detail.external_urls?.spotify as string | undefined; if (url) { try { await navigator.clipboard.writeText(url); } catch {} } }}>Copy link</button>
                                                                    {detail.external_urls?.spotify && <a className="flex w-full rounded px-3 py-2 text-left text-sm text-white/90 hover:bg-white/10" href={detail.external_urls.spotify} target="_blank" rel="noreferrer">Open in Spotify</a>}
                                                                </div>
                                                            </details>
                                                        </div>
                                                        <div className="flex items-center gap-3 text-sm text-[#b3b3b3]">
                                                            <span className="hidden sm:inline">{isPlayingThisContext ? title : 'List'}</span>
                                                            <button type="button" className="inline-flex items-center gap-2 rounded px-2 py-1 hover:text-white" onClick={() => { const next = collectionView === 'list' ? 'compact' : 'list'; setCollectionView(next); try { localStorage.setItem('custify.collectionView', next); } catch {} }} aria-label="Toggle view" title={collectionView === 'list' ? 'Switch to compact' : 'Switch to list'}>
                                                                <span>{collectionView === 'list' ? 'List' : 'Compact'}</span>
                                                                <ListIcon />
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <div className="px-6">
                                                        <div className="grid grid-cols-[40px_minmax(0,1.8fr)_minmax(0,1fr)_minmax(0,0.8fr)_72px] items-center gap-4 border-b border-white/10 px-4 py-2 text-xs uppercase tracking-wider text-[#b3b3b3] max-[900px]:grid-cols-[40px_minmax(0,1.8fr)_minmax(0,0.8fr)_72px] max-[700px]:grid-cols-[40px_minmax(0,1fr)_72px]">
                                                            <div className="text-center">#</div>
                                                            <button type="button" className="text-left hover:text-white" onClick={() => { setCollectionSort('title'); setCollectionSortDir((d) => collectionSort === 'title' ? (d === 'asc' ? 'desc' : 'asc') : 'asc'); }}>Title</button>
                                                            <button type="button" className="hidden text-left hover:text-white min-[900px]:block" onClick={() => { setCollectionSort('album'); setCollectionSortDir((d) => collectionSort === 'album' ? (d === 'asc' ? 'desc' : 'asc') : 'asc'); }}>Album</button>
                                                            <button type="button" className="hidden text-left hover:text-white min-[700px]:block" onClick={() => { setCollectionSort('added'); setCollectionSortDir((d) => collectionSort === 'added' ? (d === 'asc' ? 'desc' : 'asc') : 'desc'); }}>Date added</button>
                                                            <div className="flex justify-end" aria-label="Duration"><ClockIcon className="h-4 w-4" /></div>
                                                        </div>

                                                        {collectionTracksError && !collectionLoading && (
                                                            <div className="py-16 text-center">
                                                                <p className="text-xl font-semibold text-white">Couldn’t load tracks</p>
                                                                <p className="mt-2 text-sm text-[#b3b3b3]">{collectionTracksError.message}</p>
                                                                <p className="mt-1 text-xs text-[#8f8f8f]">
                                                                    {collectionTracksError.status ? `Status ${collectionTracksError.status}` : 'Request failed'}
                                                                    {collectionTracksError.reason ? ` • ${collectionTracksError.reason}` : ''}
                                                                </p>
                                                                {collectionTracksError.reauthRequired && (
                                                                    <a href="/spotify/redirect" className="mt-5 inline-flex rounded-full bg-white px-5 py-2 text-sm font-bold text-black">Reconnect Spotify</a>
                                                                )}
                                                                <div className="mt-5">
                                                                    <button type="button" onClick={() => { if (selectedCollection) void loadCollection(selectedCollection, 0, false); }} className="rounded-full bg-white/10 px-5 py-2 text-sm font-semibold text-white hover:bg-white/15">Retry</button>
                                                                </div>
                                                            </div>
                                                        )}

                                                        {!collectionTracksError && rows.length === 0 && !collectionLoading && (
                                                            <div className="py-16 text-center">
                                                                <p className="text-xl font-semibold text-white">{(Number(collectionDetail?.items?.total ?? collectionDetail?.tracks?.total ?? 0) > 0) ? "Tracks aren't available for this playlist." : (collectionDetail ? 'This playlist is empty' : 'No tracks found')}</p>
                                                                {(Number(collectionDetail?.items?.total ?? collectionDetail?.tracks?.total ?? 0) > 0)
                                                                    ? <p className="mt-2 text-sm text-[#b3b3b3]">Spotify may only make playlist items available for playlists you own.</p>
                                                                    : <button type="button" className="mt-4 text-sm font-semibold text-[var(--app-accent)] hover:underline" onClick={() => { setNav('search'); searchInputRef.current?.focus(); }}>Search for something to add</button>}
                                                            </div>
                                                        )}

                                                        <div role="grid" aria-rowcount={totalTracks} className="mt-2">
                                                            {rows.map((item, idx) => {
                                                                const track = item.track as any;
                                                                if (!track) return null;
                                                                const trackId = track.id as string | undefined;
                                                                const isCurrent = !!trackId && trackId === currentTrackId;
                                                                const isCurrentPlaying = isCurrent && !!playback?.is_playing;
                                                                const unavailable = track.is_local || track.is_playable === false;
                                                                const rowKey = `${trackId ?? 'row'}-${idx}`;
                                                                const artists = Array.isArray(track.artists) ? track.artists : [];
                                                                const album = track.album;
                                                                const compact = collectionView === 'compact';
                                                                return (
                                                                    <div
                                                                        key={rowKey}
                                                                        role="row"
                                                                        aria-rowindex={idx + 1}
                                                                        aria-selected={collectionRowMenu?.idx === idx}
                                                                        tabIndex={0}
                                                                        onDoubleClick={() => { if (!unavailable) playTrackInContext(track.uri, idx); }}
                                                                        onKeyDown={(e) => {
                                                                            if (e.key === 'Enter') { e.preventDefault(); if (!unavailable) playTrackInContext(track.uri, idx); }
                                                                            if (e.key === 'ArrowDown') { e.preventDefault(); const next = (e.currentTarget.nextElementSibling as HTMLElement | null); next?.focus(); }
                                                                            if (e.key === 'ArrowUp') { e.preventDefault(); const prev = (e.currentTarget.previousElementSibling as HTMLElement | null); prev?.focus(); }
                                                                        }}
                                                                        onContextMenu={(e) => { e.preventDefault(); setCollectionRowMenu({ idx, x: e.clientX, y: e.clientY }); }}
                                                                        className={`group grid grid-cols-[40px_minmax(0,1.8fr)_minmax(0,1fr)_minmax(0,0.8fr)_72px] items-center gap-4 rounded-md px-4 ${compact ? 'py-1.5' : 'py-2'} text-sm hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 max-[900px]:grid-cols-[40px_minmax(0,1.8fr)_minmax(0,0.8fr)_72px] max-[700px]:grid-cols-[40px_minmax(0,1fr)_72px] ${unavailable ? 'opacity-45' : ''}`}
                                                                    >
                                                                        <div className="flex items-center justify-center text-[#b3b3b3]">
                                                                            <span className={`group-hover:hidden group-focus-within:hidden ${isCurrent ? 'text-[var(--app-accent)]' : ''}`}>{isCurrentPlaying ? <EqualizerGlyph /> : (idx + 1)}</span>
                                                                            <button type="button" className="hidden text-white group-hover:inline-flex group-focus-within:inline-flex" aria-label={`Play ${track.name ?? 'track'}`} onClick={(e) => { e.stopPropagation(); if (!unavailable) playTrackInContext(track.uri, idx); }} disabled={unavailable} title={unavailable ? 'Not available for playback' : 'Play'}>
                                                                                {isCurrentPlaying ? <PauseIcon className="h-4 w-4" /> : <PlayIcon className="h-4 w-4" />}
                                                                            </button>
                                                                        </div>
                                                                        <div className="min-w-0 flex items-center gap-3">
                                                                            {!compact && (
                                                                                <div className="h-10 w-10 shrink-0 overflow-hidden rounded bg-[#282828]">
                                                                                    {album?.images?.[0]?.url ? <img src={album.images[0].url} alt="" className="h-full w-full object-cover" loading="lazy" /> : <div className="h-full w-full bg-[#333]" />}
                                                                                </div>
                                                                            )}
                                                                            <div className="min-w-0">
                                                                                <p className={`truncate font-normal ${isCurrent ? 'text-[var(--app-accent)]' : 'text-white'}`} title={track.name ?? ''}>{track.name ?? 'Untitled'}</p>
                                                                                <p className="truncate text-xs text-[#b3b3b3]">
                                                                                    {track.explicit && <span className="mr-1 inline-flex h-4 w-4 items-center justify-center rounded-[2px] bg-[#b3b3b3]/30 text-[9px] text-[#d0d0d0] align-middle">E</span>}
                                                                                    {artists.map((a: any, i: number) => <span key={a.id ?? `${a.name}-${i}`}>{i > 0 ? ', ' : ''}{a.name ?? 'Unknown'}</span>)}
                                                                                </p>
                                                                            </div>
                                                                        </div>
                                                                        <div className="hidden min-w-0 truncate text-[#b3b3b3] min-[900px]:block" title={album?.name ?? ''}>{album?.name ?? (type === 'album' ? title : '')}</div>
                                                                        <div className="hidden text-[#b3b3b3] min-[700px]:block">{formatDateAdded(item.added_at)}</div>
                                                                        <div className="flex items-center justify-end gap-3 text-[#b3b3b3]">
                                                                            <button type="button" className={`hidden group-hover:inline-flex group-focus-within:inline-flex ${trackId && savedTrackIds[trackId] ? 'text-[var(--app-accent)]' : 'hover:text-white'}`} aria-label={trackId && savedTrackIds[trackId] ? 'Remove from Liked Songs' : 'Save to Liked Songs'} title={trackId && savedTrackIds[trackId] ? 'Remove from Liked Songs' : 'Save to Liked Songs'} onClick={async (e) => { e.stopPropagation(); if (!trackId) return; const was = !!savedTrackIds[trackId]; setSavedTrackIds((p) => ({ ...p, [trackId]: !was })); const res = await window.fetch('/spotify/me/tracks', { method: was ? 'DELETE' : 'PUT', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-XSRF-TOKEN': getXsrfToken(), 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin', body: JSON.stringify({ ids: [trackId] }) }).catch(() => null); if (!res || !res.ok) setSavedTrackIds((p) => ({ ...p, [trackId]: was })); }}>
                                                                                <HeartIcon filled={!!(trackId && savedTrackIds[trackId])} />
                                                                            </button>
                                                                            <span className="tabular-nums">{formatDuration(track.duration_ms)}</span>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>

                                                        {collectionHasMore && (
                                                            <div className="flex justify-center py-6">
                                                                <button type="button" disabled={collectionLoading} onClick={() => { if (selectedCollection) void loadCollection(selectedCollection, collectionOffset, true); }} className="rounded-full bg-white/10 px-5 py-2 text-sm font-semibold text-white hover:bg-white/15 disabled:opacity-50">
                                                                    {collectionLoading ? 'Loading…' : 'Load more'}
                                                                </button>
                                                            </div>
                                                        )}
                                                        {collectionError && collectionDetail && <p className="py-3 text-sm text-amber-200/90">{collectionError}</p>}
                                                    </div>

                                                    {collectionRowMenu && (() => {
                                                        const item = rows[collectionRowMenu.idx];
                                                        const track = item?.track as any;
                                                        if (!track) return null;
                                                        const trackId = track.id as string | undefined;
                                                        const saved = !!(trackId && savedTrackIds[trackId]);
                                                        const close = () => setCollectionRowMenu(null);
                                                        return (
                                                            <div className="fixed inset-0 z-50" onClick={close} onContextMenu={(e) => { e.preventDefault(); close(); }}>
                                                                <div className="fixed min-w-[200px] rounded-md bg-[#282828] p-1 shadow-2xl ring-1 ring-white/10" style={{ top: collectionRowMenu.y, left: collectionRowMenu.x }} onClick={(e) => e.stopPropagation()}>
                                                                    <button type="button" className="flex w-full rounded px-3 py-2 text-left text-sm text-white/90 hover:bg-white/10" onClick={() => { close(); playTrackInContext(track.uri, collectionRowMenu.idx); }}>Play</button>
                                                                    <button type="button" className="flex w-full rounded px-3 py-2 text-left text-sm text-white/90 hover:bg-white/10" onClick={() => { close(); if (track.uri) void runPlayerAction('/spotify/player/queue', { uri: track.uri }, 'add to queue'); }}>Add to queue</button>
                                                                    {trackId && (
                                                                        <button type="button" className="flex w-full rounded px-3 py-2 text-left text-sm text-white/90 hover:bg-white/10" onClick={async () => { close(); const was = saved; setSavedTrackIds((p) => ({ ...p, [trackId]: !was })); const res = await window.fetch('/spotify/me/tracks', { method: was ? 'DELETE' : 'PUT', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-XSRF-TOKEN': getXsrfToken(), 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin', body: JSON.stringify({ ids: [trackId] }) }).catch(() => null); if (!res || !res.ok) setSavedTrackIds((p) => ({ ...p, [trackId]: was })); }}>{saved ? 'Remove from Liked Songs' : 'Save to Liked Songs'}</button>
                                                                    )}
                                                                    {track.external_urls?.spotify && <a className="flex w-full rounded px-3 py-2 text-left text-sm text-white/90 hover:bg-white/10" href={track.external_urls.spotify} target="_blank" rel="noreferrer" onClick={close}>Open in Spotify</a>}
                                                                    {track.uri && <button type="button" className="flex w-full rounded px-3 py-2 text-left text-sm text-white/90 hover:bg-white/10" onClick={async () => { close(); try { await navigator.clipboard.writeText(track.external_urls?.spotify ?? track.uri); } catch {} }}>Copy link</button>}
                                                                </div>
                                                            </div>
                                                        );
                                                    })()}
                                                </>
                                            );
                                        })()}
                                    </div>
                                )}

                                {nav === 'search' && (
                                    <div className="mb-6 pt-2">
                                        <h2 className="text-2xl font-bold text-white">Search</h2>
                                        <p className="mt-1 text-sm text-[#b3b3b3]">Use the top bar to search tracks, artists, albums, and playlists. Shortcut: <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-xs">/</kbd> or <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-xs">Ctrl/⌘ K</kbd></p>
                                        {searchLoading && <p className="mt-4 text-sm text-[#b3b3b3]">Searching...</p>}
                                        {searchError && <p className="mt-4 rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-200">{searchError}</p>}
                                        {!searchLoading && query.trim() && searchResults && (
                                            <div className="mt-6 space-y-8">
                                                {(() => {
                                                    const foundTracks = (searchResults.tracks?.items ?? []).filter((t): t is SpotifyTrack => !!t && !!t.uri);
                                                    const foundPlaylists = (searchResults.playlists?.items ?? []).filter((p): p is SpotifyPlaylist => !!p && !!p.uri);
                                                    const foundAlbums = (searchResults.albums?.items ?? []).filter((a: any) => !!a && !!a.uri);
                                                    const foundArtists = (searchResults.artists?.items ?? []).filter((a: any) => !!a);
                                                    const hasAny = foundTracks.length + foundPlaylists.length + foundAlbums.length + foundArtists.length > 0;
                                                    if (!hasAny) return <div className="rounded-md bg-white/[0.06] px-4 py-6 text-sm text-[#b3b3b3]">No results found for "{query}".</div>;
                                                    const topTrack = foundTracks[0] ?? null;
                                                    const topArtist = !topTrack ? (foundArtists[0] as any ?? null) : null;
                                                    const topAlbum = !topTrack && !topArtist ? (foundAlbums[0] as any ?? null) : null;
                                                    const topPlaylist = !topTrack && !topArtist && !topAlbum ? (foundPlaylists[0] ?? null) : null;
                                                    return (
                                                        <>
                                                            <section className="grid gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
                                                                <div>
                                                                    <h3 className="mb-3 text-xl font-bold text-white">Top result</h3>
                                                                    {topTrack && (
                                                                        <button type="button" onClick={() => playUri(topTrack.uri, topTrack)} className="group w-full rounded-xl bg-[#181818] p-5 text-left transition hover:bg-[#282828]">
                                                                            <div className="mb-4 h-24 w-24 overflow-hidden rounded-md bg-[#282828] shadow-lg">
                                                                                {topTrack.album?.images?.[0]?.url ? <img src={topTrack.album.images[0].url} alt="" className="h-full w-full object-cover" /> : null}
                                                                            </div>
                                                                            <p className="truncate text-3xl font-extrabold text-white">{topTrack.name}</p>
                                                                            <p className="mt-2 text-sm text-[#b3b3b3]">Song • {formatArtists(topTrack.artists)}</p>
                                                                            <div className="mt-4 inline-flex items-center gap-2">
                                                                                <span className="inline-flex h-12 w-12 items-center justify-center rounded-full text-black shadow-lg transition group-hover:scale-105" style={{ backgroundColor: accent }}><PlayIcon className="ml-0.5 h-5 w-5" /></span>
                                                                                <span className="text-sm font-medium text-white">Play</span>
                                                                            </div>
                                                                        </button>
                                                                    )}
                                                                    {topArtist && (
                                                                        <div className="rounded-xl bg-[#181818] p-5 transition hover:bg-[#282828]">
                                                                            <div className="mb-4 h-24 w-24 overflow-hidden rounded-full bg-[#282828] shadow-lg">
                                                                                {topArtist.images?.[0]?.url ? <img src={topArtist.images[0].url} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center text-[#b3b3b3]"><MusicNoteIcon className="h-10 w-10" /></div>}
                                                                            </div>
                                                                            <p className="truncate text-3xl font-extrabold text-white">{topArtist.name ?? 'Artist'}</p>
                                                                            <p className="mt-2 text-sm text-[#b3b3b3]">Artist</p>
                                                                        </div>
                                                                    )}
                                                                    {topAlbum && (
                                                                        <button type="button" onClick={() => playUri(topAlbum.uri)} className="group w-full rounded-xl bg-[#181818] p-5 text-left transition hover:bg-[#282828]">
                                                                            <div className="mb-4 h-24 w-24 overflow-hidden rounded-md bg-[#282828] shadow-lg">
                                                                                {topAlbum.images?.[0]?.url ? <img src={topAlbum.images[0].url} alt="" className="h-full w-full object-cover" /> : null}
                                                                            </div>
                                                                            <p className="truncate text-3xl font-extrabold text-white">{topAlbum.name ?? 'Album'}</p>
                                                                            <p className="mt-2 text-sm text-[#b3b3b3]">Album • {formatArtists(topAlbum.artists)}</p>
                                                                        </button>
                                                                    )}
                                                                    {topPlaylist && (
                                                                        <button type="button" onClick={() => playUri(topPlaylist.uri)} className="group w-full rounded-xl bg-[#181818] p-5 text-left transition hover:bg-[#282828]">
                                                                            <div className="mb-4 h-24 w-24 overflow-hidden rounded-md bg-[#282828] shadow-lg">
                                                                                {topPlaylist.images?.[0]?.url ? <img src={topPlaylist.images[0].url} alt="" className="h-full w-full object-cover" /> : null}
                                                                            </div>
                                                                            <p className="truncate text-3xl font-extrabold text-white">{topPlaylist.name ?? 'Playlist'}</p>
                                                                            <p className="mt-2 text-sm text-[#b3b3b3]">Playlist • {topPlaylist.owner?.display_name ?? 'Spotify'}</p>
                                                                        </button>
                                                                    )}
                                                                </div>
                                                                <div>
                                                                    <h3 className="mb-3 text-xl font-bold text-white">Songs</h3>
                                                                    <div className="space-y-1">
                                                                        {foundTracks.slice(0, 4).map((track, i) => (
                                                                            <div key={track.id ?? i} role="button" tabIndex={0} onClick={() => playUri(track.uri, track)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playUri(track.uri, track); } }} className="group flex w-full items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-white/10" style={{ minHeight: 'var(--song-row-h)' }}>
                                                                                <div className="h-10 w-10 overflow-hidden rounded bg-[#282828]">{track.album?.images?.[0]?.url ? <img src={track.album.images[0].url} alt="" className="h-full w-full object-cover" /> : null}</div>
                                                                                <div className="min-w-0 flex-1"><p className="truncate text-sm text-white">{track.name}</p><p className="truncate text-xs text-[#b3b3b3]">{formatArtists(track.artists)}</p></div>
                                                                                <button type="button" onClick={(e) => { e.stopPropagation(); void addToQueue(track.uri); }} className="invisible rounded px-2 py-1 text-[11px] text-[#b3b3b3] hover:bg-white/10 hover:text-white group-hover:visible" title="Add to Spotify queue">+ Queue</button>
                                                                                <span className="text-xs text-[#b3b3b3]">{formatDuration(track.duration_ms)}</span>
                                                                            </div>
                                                                        ))}
                                                                        {foundTracks.length === 0 && <p className="px-2 py-3 text-sm text-[#b3b3b3]">No song matches.</p>}
                                                                    </div>
                                                                </div>
                                                            </section>
                                                            {foundAlbums.length > 0 && (
                                                                <section>
                                                                    <h3 className="mb-3 text-xl font-bold text-white">Albums</h3>
                                                                    <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(var(--card-min-w), 1fr))" }}>
                                                                        {foundAlbums.slice(0, 6).map((album: any, i: number) => (
                                                                            <MediaCard key={album.id ?? i} title={album.name ?? 'Album'} description={formatArtists(album.artists)} image={album.images?.[0]?.url} onPlay={() => playUri(album.uri)} />
                                                                        ))}
                                                                    </div>
                                                                </section>
                                                            )}
                                                            {foundArtists.length > 0 && (
                                                                <section>
                                                                    <h3 className="mb-3 text-xl font-bold text-white">Artists</h3>
                                                                    <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(var(--card-min-w), 1fr))" }}>
                                                                        {foundArtists.slice(0, 6).map((artist: any, i: number) => (
                                                                            <div key={artist.id ?? i} className="rounded-lg bg-[#181818] p-4">
                                                                                <div className="mb-4 aspect-square overflow-hidden rounded-full bg-[#282828]">
                                                                                    {artist.images?.[0]?.url ? <img src={artist.images[0].url} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center text-[#b3b3b3]"><MusicNoteIcon className="h-10 w-10" /></div>}
                                                                                </div>
                                                                                <p className="truncate text-base font-bold text-white">{artist.name ?? 'Artist'}</p>
                                                                                <p className="mt-1 text-sm text-[#b3b3b3]">Artist</p>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                </section>
                                                            )}
                                                            {foundPlaylists.length > 0 && (
                                                                <section>
                                                                    <h3 className="mb-3 text-xl font-bold text-white">Playlists</h3>
                                                                    <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(var(--card-min-w), 1fr))" }}>
                                                                        {foundPlaylists.slice(0, 6).map((pl, i) => (
                                                                            <MediaCard key={pl.id ?? i} title={pl.name ?? 'Playlist'} description={`By ${pl.owner?.display_name ?? 'Spotify'}`} image={pl.images?.[0]?.url} onPlay={() => playUri(pl.uri)} />
                                                                        ))}
                                                                    </div>
                                                                </section>
                                                            )}
                                                        </>
                                                    );
                                                })()}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {nav === 'browse' && (
                                    <div className="mb-6 pt-2">
                                        <h2 className="text-2xl font-bold text-white">Browse</h2>
                                        <p className="mt-1 text-sm text-[#b3b3b3]">Browse uses your available Spotify data (playlists, top tracks, recently played). Some Spotify editorial/browse endpoints may be restricted/deprecated for apps; unavailable sections are omitted.</p>
                                    </div>
                                )}

                                {nav === 'home' && (
                                    <>
                                        <h1 className={`mb-4 font-extrabold tracking-tight ${compact ? 'text-[1.7rem]' : 'text-[2rem] sm:text-[2rem]'}`}>{getGreeting()}</h1>

                                        {settings.showQuickPicks && blockContainer('quick_picks') === 'main' && (
                                            <div data-section="home-quick-picks"
                                                style={{ order: (settings.homeSectionOrder ?? []).indexOf('quick_picks'), maxHeight: layoutEditing ? (settings.sectionHeights?.quick_picks ?? 180) : undefined, overflow: layoutEditing ? 'auto' : undefined }}
                                                draggable={layoutEditing}
                                                onDragStart={() => setDragSection('quick_picks')}
                                                onDragEnd={clearDragUi}
                                                onDragOver={(e) => { if (layoutEditing) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDragOverSection('quick_picks'); setDragOverContainer('main'); } }}
                                                onDragLeave={() => setDragOverSection((v) => v === 'quick_picks' ? null : v)}
                                                onDrop={(e) => { e.preventDefault(); if (layoutEditing && dragSection) reorderHomeSection(dragSection, 'quick_picks'); clearDragUi(); }}
                                                className={layoutEditing ? sectionDropClass('quick_picks') : ''}
                                            >
                                            {renderDropMarker('quick_picks')}
                                            {layoutEditing && <div className="mb-2 flex items-center justify-between px-1 text-[11px] text-[#b3b3b3]"><span>Drag to reorder · Quick picks</span><span>Snap + container drop</span></div>}
                                            <div className={`grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4 ${compact ? 'gap-1.5' : ''}`}>
                                                {(playlists.length ? playlists : []).slice(0, 8).map((playlist, index) => (
                                                    <button
                                                        key={playlist.id ?? `${playlist.name}-${index}`}
                                                        type="button"
                                                        onClick={() => playUri(playlist.uri)}
                                                        className={`group relative flex items-center overflow-hidden ${settings.cardStyle === 'rounded' ? 'rounded-lg' : 'rounded'} bg-white/10 transition hover:bg-white/20 ${compact ? 'h-12' : 'h-12 sm:h-16'}`}
                                                    >
                                                        <div className={`${compact ? 'h-12 w-12' : 'h-12 w-12 sm:h-16 sm:w-16'} shrink-0 bg-[#282828] shadow-[8px_0_24px_rgba(0,0,0,0.35)]`}>
                                                            {playlist.images?.[0]?.url ? (
                                                                <img src={playlist.images[0].url} alt="" className="h-full w-full object-cover" />
                                                            ) : (
                                                                <div className="flex h-full w-full items-center justify-center text-white" style={{ background: `linear-gradient(135deg, ${accent}, ${accent}88)` }}>
                                                                    <MusicNoteIcon className="h-6 w-6" />
                                                                </div>
                                                            )}
                                                        </div>
                                                        <p className="min-w-0 flex-1 truncate px-4 text-sm font-bold">{playlist.name ?? 'Playlist'}</p>
                                                        <div className="pr-2 opacity-0 transition duration-200 group-hover:opacity-100">
                                                            <span className="flex h-12 w-12 items-center justify-center rounded-full text-black shadow-[0_8px_16px_rgba(0,0,0,0.3)]" style={{ backgroundColor: accent }}>
                                                                <PlayIcon className="ml-0.5 h-5 w-5" />
                                                            </span>
                                                        </div>
                                                    </button>
                                                ))}
                                                {playlists.length === 0 && (
                                                    <div className="col-span-full rounded-md bg-white/[0.06] px-4 py-5 text-sm text-[#b3b3b3]">
                                                        Connect and start listening — your Spotify playlists will show up here.
                                                    </div>
                                                )}
                                            </div>
                                            {layoutEditing && (
                                                <div onMouseDown={(e) => { e.preventDefault(); setResizingSection('quick_picks'); sectionResizeRef.current = { key: 'quick_picks', startY: e.clientY, startH: settings.sectionHeights?.quick_picks ?? 180 }; document.body.style.cursor = 'row-resize'; document.body.style.userSelect = 'none'; }} className="mt-2 flex h-3 cursor-row-resize items-center justify-center rounded bg-white/10 text-[10px] text-[#b3b3b3]">⋯</div>
                                            )}
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>

                            {nav === 'home' && (
                            <div className={`flex flex-col space-y-8 px-4 pb-8 sm:px-6 ${compact ? 'space-y-6' : ''}`}>

                                {settings.showRecent && blockContainer('recent') === 'main' && (
                                    <div data-section="home-recent"
                                        style={{ order: (settings.homeSectionOrder ?? []).indexOf('recent'), maxHeight: layoutEditing ? (settings.sectionHeights?.recent ?? 320) : undefined, overflow: layoutEditing ? 'auto' : undefined }}
                                        draggable={layoutEditing}
                                        onDragStart={() => setDragSection('recent')}
                                        onDragEnd={clearDragUi}
                                        onDragOver={(e) => { if (layoutEditing) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDragOverSection('recent'); setDragOverContainer('main'); } }}
                                        onDragLeave={() => setDragOverSection((v) => v === 'recent' ? null : v)}
                                        onDrop={(e) => { e.preventDefault(); if (layoutEditing && dragSection) reorderHomeSection(dragSection, 'recent'); clearDragUi(); }}
                                        className={layoutEditing ? sectionDropClass('recent') : ''}
                                    >
                                    {renderDropMarker('recent')}
                                    {layoutEditing && <div className="mb-2 flex items-center justify-between px-1 text-[11px] text-[#b3b3b3]"><span>Drag to reorder · Recently played</span><span>Resize ↓</span></div>}
                                    <Shelf title="Recently played" subtitle="" showAll>
                                        <div className={`grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 ${compact ? 'gap-4' : ''}`}>
                                            {recentItems.slice(0, 6).map((item, index) => {
                                                const track = item.track;
                                                return (
                                                    <MediaCard
                                                        key={`${track?.id ?? 'recent'}-${index}`}
                                                        title={track?.name ?? 'Unknown track'}
                                                        description={formatArtists(track?.artists)}
                                                        image={track?.album?.images?.[0]?.url}
                                                        onPlay={() => playUri(track?.uri, track ?? null)}
                                                        rounded={imageRadius}
                                                    />
                                                );
                                            })}
                                        </div>
                                        {recentItems.length === 0 && <EmptyLine text="No recent listening yet." />}
                                    </Shelf>
                                    {layoutEditing && (
                                        <div
                                            onMouseDown={(e) => { e.preventDefault(); setResizingSection('recent'); sectionResizeRef.current = { key: 'recent', startY: e.clientY, startH: settings.sectionHeights?.recent ?? 320 }; document.body.style.cursor = 'row-resize'; document.body.style.userSelect = 'none'; }}
                                            className="mt-2 flex h-3 cursor-row-resize items-center justify-center rounded bg-white/10 text-[10px] text-[#b3b3b3]"
                                            title="Drag to resize section"
                                        >⋯</div>
                                    )}
                                    </div>
                                )}

                                {settings.showPlaylists && blockContainer('playlists') === 'main' && (
                                    <div
                                        style={{ order: (settings.homeSectionOrder ?? []).indexOf('playlists') + 0.1, maxHeight: layoutEditing ? (settings.sectionHeights?.playlists ?? 320) : undefined, overflow: layoutEditing ? 'auto' : undefined }}
                                        draggable={layoutEditing}
                                        onDragStart={() => setDragSection('playlists')}
                                        onDragEnd={clearDragUi}
                                        onDragOver={(e) => { if (layoutEditing) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDragOverSection('playlists'); setDragOverContainer('main'); } }}
                                        onDragLeave={() => setDragOverSection((v) => v === 'playlists' ? null : v)}
                                        onDrop={(e) => { e.preventDefault(); if (layoutEditing && dragSection) reorderHomeSection(dragSection, 'playlists'); clearDragUi(); }}
                                        className={layoutEditing ? sectionDropClass('playlists') : ''}
                                    >
                                    {renderDropMarker('playlists')}
                                    {layoutEditing && <div className="mb-2 flex items-center justify-between px-1 text-[11px] text-[#b3b3b3]"><span>Drag to reorder · Your playlists</span><span>Resize ↓</span></div>}
                                    <Shelf title="Your playlists" subtitle="" showAll>
                                        <div className={`grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 ${compact ? 'gap-4' : ''}`}>
                                            {playlists.slice(0, 6).map((playlist, index) => (
                                                <MediaCard
                                                    key={playlist.id ?? `${playlist.name}-shelf-${index}`}
                                                    title={playlist.name ?? 'Playlist'}
                                                    description={`By ${playlist.owner?.display_name ?? displayName}`}
                                                    image={playlist.images?.[0]?.url}
                                                    onPlay={() => playUri(playlist.uri)}
                                                    rounded={imageRadius}
                                                />
                                            ))}
                                        </div>
                                    </Shelf>
                                    </div>
                                )}

                                {settings.showRecommendationTable && blockContainer('recommendations') === 'main' && (
                                    <div data-section="home-recommendations"
                                        style={{ order: (settings.homeSectionOrder ?? []).indexOf('recommendations'), maxHeight: layoutEditing ? (settings.sectionHeights?.recommendations ?? 420) : undefined, overflow: layoutEditing ? 'auto' : undefined }}
                                        draggable={layoutEditing}
                                        onDragStart={() => setDragSection('recommendations')}
                                        onDragEnd={clearDragUi}
                                        onDragOver={(e) => { if (layoutEditing) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDragOverSection('recommendations'); setDragOverContainer('main'); } }}
                                        onDragLeave={() => setDragOverSection((v) => v === 'recommendations' ? null : v)}
                                        onDrop={(e) => { e.preventDefault(); if (layoutEditing && dragSection) reorderHomeSection(dragSection, 'recommendations'); clearDragUi(); }}
                                        className={layoutEditing ? sectionDropClass('recommendations') : ''}
                                    >
                                    {renderDropMarker('recommendations')}
                                    {layoutEditing && <div className="mb-2 flex items-center justify-between px-1 text-[11px] text-[#b3b3b3]"><span>Drag to reorder · Recommendations</span><span>Resize ↓</span></div>}
                                <section className="pt-2">
                                    <div className="mb-4 flex items-center justify-between">
                                        <h2 className="text-2xl font-bold">Recommended for today</h2>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <div className="min-w-[700px]">
                                            <div className="grid grid-cols-[40px_minmax(0,2fr)_minmax(0,1.5fr)_120px] gap-4 border-b border-white/10 px-4 py-2 text-sm text-[#b3b3b3]">
                                                <span className="text-center">#</span>
                                                <span>Title</span>
                                                <span>Album</span>
                                                <span className="flex justify-end pr-2"><ClockIcon /></span>
                                            </div>
                                            <div className="mt-2">
                                                {tracks.slice(0, 10).map((track, index) => {
                                                    const active = currentTrack?.id && track.id === currentTrack.id;
                                                    return (
                                                        <div
                                                            key={track.id ?? `${track.name}-row-${index}`}
                                                            role="button"
                                                            tabIndex={0}
                                                            onDoubleClick={() => playUri(track.uri, track)}
                                                            onClick={() => playUri(track.uri, track)}
                                                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playUri(track.uri, track); } }}
                                                            className="group grid w-full grid-cols-[40px_minmax(0,2fr)_minmax(0,1.5fr)_120px] items-center gap-4 rounded px-4 py-2 text-left hover:bg-white/10"
                                                        >
                                                            <div className="flex items-center justify-center text-sm text-[#b3b3b3]">
                                                                <span className="group-hover:hidden">{active && isPlaying ? <PlayingBars /> : index + 1}</span>
                                                                <span className="hidden text-white group-hover:block"><PlayIcon className="h-4 w-4" /></span>
                                                            </div>
                                                            <div className="flex min-w-0 items-center gap-3">
                                                                <div className="h-10 w-10 shrink-0 overflow-hidden rounded bg-[#282828]">
                                                                    {track.album?.images?.[0]?.url ? (
                                                                        <img src={track.album.images[0].url} alt="" className="h-full w-full object-cover" />
                                                                    ) : (
                                                                        <div className="flex h-full w-full items-center justify-center text-[#b3b3b3]"><MusicNoteIcon className="h-4 w-4" /></div>
                                                                    )}
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <p className={`truncate text-base ${active ? '' : isLight ? 'text-[#1f1f1f]' : 'text-white'}`} style={active ? { color: accent } : undefined}>{track.name ?? 'Unknown track'}</p>
                                                                    <p className="truncate text-sm text-[#b3b3b3] group-hover:text-white">{formatArtists(track.artists)}</p>
                                                                </div>
                                                            </div>
                                                            <div className="truncate text-sm text-[#b3b3b3] group-hover:text-white">{track.album?.name ?? '—'}</div>
                                                            <div className="flex items-center justify-end gap-3 text-sm tabular-nums text-[#b3b3b3]">
                                                                <button type="button" onClick={(e) => { e.stopPropagation(); void addToQueue(track.uri); }} className="invisible rounded px-2 py-1 text-[11px] text-[#b3b3b3] hover:bg-white/10 hover:text-white group-hover:visible" title="Add to Spotify queue">+ Queue</button>
                                                                <span>{formatDuration(track.duration_ms)}</span>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                                {tracks.length === 0 && <div className="px-4 py-8 text-sm text-[#b3b3b3]">No tracks to show.</div>}
                                            </div>
                                        </div>
                                    </div>
                                </section>
                                    {layoutEditing && (
                                        <div onMouseDown={(e) => { e.preventDefault(); setResizingSection('recommendations'); sectionResizeRef.current = { key: 'recommendations', startY: e.clientY, startH: settings.sectionHeights?.recommendations ?? 420 }; document.body.style.cursor = 'row-resize'; document.body.style.userSelect = 'none'; }} className="mt-2 flex h-3 cursor-row-resize items-center justify-center rounded bg-white/10 text-[10px] text-[#b3b3b3]">⋯</div>
                                    )}
                                    </div>
                                )}
                            </div>
                            )}
                        </div>
                    </main>

                    {nowPlayingOpen && (
                        <>
                            <div
                                className="group hidden w-2 shrink-0 cursor-col-resize items-stretch justify-center xl:flex"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    dragRef.current = { panel: 'right', startX: e.clientX, startWidth: rightWidth };
                                    setDraggingPanel('right');
                                    document.body.style.cursor = 'col-resize';
                                    document.body.style.userSelect = 'none';
                                }}
                                title="Drag to resize Now Playing"
                                aria-label="Resize now playing panel"
                                role="separator"
                                aria-orientation="vertical"
                            >
                                <div className={`my-1 w-[3px] rounded-full transition ${draggingPanel === 'right' ? 'bg-white/50' : 'bg-transparent group-hover:bg-white/30'}`} />
                            </div>
                            <aside
                                data-module="nowPlayingPanel"
                                data-section="now-playing-panel"
                                className={`hidden shrink-0 flex-col overflow-hidden rounded-lg ${t.panel} xl:flex ${draggingPanel ? '' : 'transition-[width] duration-150'}`}
                                style={{ width: rightWidth, minWidth: 240, maxWidth: 520 }}
                            >
                            {renderContainerDropHint('right', 'Now Playing panel')}
                            {movedBlocksFor('right')}
                            <div className="border-b border-white/5 px-4 py-3">
                                <p className="text-sm font-semibold text-white">Now Playing</p>
                            </div>
                            <div className="flex-1 overflow-y-auto p-4">
                                <div className="aspect-square overflow-hidden rounded-lg bg-[#282828]">
                                    {currentTrack?.album?.images?.[0]?.url ? (
                                        <img src={currentTrack.album.images[0].url} alt="" className="h-full w-full object-cover" />
                                    ) : (
                                        <div className="flex h-full w-full items-center justify-center text-[#727272]"><MusicNoteIcon className="h-12 w-12" /></div>
                                    )}
                                </div>
                                <div className="mt-4">
                                    <p className="text-xl font-bold text-white">{currentTrack?.name ?? 'Nothing playing'}</p>
                                    <p className="mt-1 text-sm text-[#b3b3b3]">{currentTrack ? formatArtists(currentTrack.artists) : 'Start playback from a track or playlist.'}</p>
                                </div>

                                <div className="mt-4 rounded-lg bg-[#1d1d1d] p-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="text-sm font-semibold text-white">Lyrics preview</p>
                                        <button type="button" onClick={() => setLyricsViewOpen((v) => !v)} className="text-[11px] text-[#b3b3b3] hover:text-white" aria-pressed={lyricsViewOpen}>
                                            {lyricsViewOpen ? 'Hide' : 'Open'}
                                        </button>
                                    </div>
                                    {lyricsLoading && <p className="mt-2 text-xs text-[#b3b3b3]">Loading lyrics...</p>}
                                    {!lyricsLoading && lyricsError && <p className="mt-2 text-xs text-[#b3b3b3]">{lyricsError}</p>}
                                    {!lyricsLoading && !lyricsError && lyrics?.found && lyrics.instrumental && <p className="mt-2 text-sm text-[#d8d8d8]">Instrumental.</p>}
                                    {!lyricsLoading && !lyricsError && lyrics?.found && !lyrics.instrumental && (
                                        parsedLyrics.lines.length > 0 ? (
                                            <div className="mt-2 space-y-1">
                                                <p className="text-sm font-medium text-white">{activeLyricLine?.text || '♪'}</p>
                                                <p className="text-xs text-[#b3b3b3]">{nextLyricLine?.text || ' '}</p>
                                            </div>
                                        ) : lyrics.plain ? (
                                            <p className="mt-2 line-clamp-4 whitespace-pre-line text-xs text-[#d0d0d0]">{lyrics.plain}</p>
                                        ) : (
                                            <p className="mt-2 text-xs text-[#b3b3b3]">No lyrics found for this track.</p>
                                        )
                                    )}
                                    {!lyricsLoading && !lyricsError && lyrics && !lyrics.found && <p className="mt-2 text-xs text-[#b3b3b3]">No lyrics found for this track.</p>}
                                    {!lyricsLoading && !lyrics && !currentTrack && <p className="mt-2 text-xs text-[#b3b3b3]">Play a track to see lyrics.</p>}
                                    <p className="mt-3 text-[10px] text-[#8f8f8f]">Lyrics: LRCLIB</p>
                                </div>
                                <div className="mt-4 rounded-lg bg-[#1d1d1d] p-3">
                                    <p className="text-sm font-semibold text-white">Device</p>
                                    <p className="mt-1 text-sm text-[#b3b3b3]">{activeDevice?.name ? `Playing on ${activeDevice.name}` : (webPlayerReady ? 'This web player is ready' : 'No active device')}</p>
                                </div>
                                <div className="mt-4 rounded-lg bg-[#1d1d1d] p-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="text-sm font-semibold text-white">Next in queue</p>
                                        <button type="button" onClick={() => void fetchQueue()} className="text-[11px] text-[#b3b3b3] hover:text-white">Refresh</button>
                                    </div>
                                    <p className="mt-1 text-[11px] text-[#8f8f8f]">Uses Spotify&apos;s actual queue.</p>
                                    <div className="mt-3 space-y-2">
                                        {queueLoading && queueItems.length === 0 && <p className="text-xs text-[#b3b3b3]">Loading queue...</p>}
                                        {!queueLoading && queueItems.length === 0 && <p className="text-xs text-[#b3b3b3]">Queue is empty. Add a song to queue to autoplay next.</p>}
                                        {queueItems.slice(0, 8).map((track, index) => (
                                            <button key={`${track.id ?? track.uri ?? 'q'}-${index}`} type="button" onClick={() => playUri(track.uri, track)} className="flex w-full items-center gap-2 rounded-md px-1 py-1 text-left hover:bg-white/5">
                                                <div className="h-9 w-9 shrink-0 overflow-hidden rounded bg-[#2a2a2a]">
                                                    {track.album?.images?.[0]?.url ? <img src={track.album.images[0].url} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center text-[#777]"><MusicNoteIcon className="h-4 w-4" /></div>}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-xs font-medium text-white">{track.name ?? 'Unknown track'}</p>
                                                    <p className="truncate text-[11px] text-[#b3b3b3]">{formatArtists(track.artists)}</p>
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </aside>
                        </>
                    )}
                </div>

                {/* Now playing bar */}
                <footer data-section="player-bar" data-module="playerBar" className={`flex h-[72px] items-center justify-between gap-3 px-4 ${isLight ? 'bg-[#e6e4e0] text-[#1f1f1f]' : 'bg-black'}`}>
                    <div className="flex w-[30%] min-w-0 items-center gap-3">
                        <div className="relative hidden h-14 w-14 shrink-0 overflow-hidden rounded bg-[#282828] sm:block">
                            {currentTrack?.album?.images?.[0]?.url ? (
                                <img src={currentTrack.album.images[0].url} alt="" className="h-full w-full object-cover" />
                            ) : (
                                <div className="flex h-full w-full items-center justify-center text-[#727272]">
                                    <MusicNoteIcon className="h-6 w-6" />
                                </div>
                            )}
                        </div>
                        <div className="min-w-0">
                            <p className="truncate text-sm text-white hover:underline">{currentTrack?.name ?? 'No song playing'}</p>
                            <p className="truncate text-xs text-[#b3b3b3] hover:text-white hover:underline">
                                {currentTrack ? formatArtists(currentTrack.artists) : 'Pick something to play'}
                            </p>
                            <p className="truncate text-[11px] text-[#8f8f8f]">{activeDevice?.name ? `Playing on ${activeDevice.name}` : (webPlayerReady ? 'Web player ready' : 'No active device')}</p>
                        </div>
                        <button className="ml-2 hidden text-[#b3b3b3] hover:text-white sm:inline-flex" aria-label="Save to liked songs">
                            <HeartIcon />
                        </button>
                    </div>

                    <div className="flex w-[40%] max-w-[722px] flex-col items-center justify-center">
                        <div className="mb-2 flex items-center gap-4">
                            <button
                                type="button"
                                onClick={() => {
                                    const prev = !!playback?.shuffle_state;
                                    const next = !prev;
                                    setPlayback((p) => (p ? { ...p, shuffle_state: next } : p));
                                    void runPlayerAction('/spotify/player/shuffle', { state: next }, 'shuffle').then((ok) => { if (!ok) setPlayback((p) => (p ? { ...p, shuffle_state: prev } : p)); });
                                }}
                                className={`group relative hover:text-white ${playback?.shuffle_state ? 'text-[var(--app-accent)]' : 'text-[#b3b3b3]'}`}
                                aria-label="Shuffle"
                                aria-pressed={!!playback?.shuffle_state}
                                title={playback?.shuffle_state ? 'Shuffle on' : 'Shuffle off'}
                            >
                                <ShuffleIcon />
                                {playback?.shuffle_state && <span className="absolute -bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[var(--app-accent)]" />}
                                <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#282828] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">{playback?.shuffle_state ? 'Shuffle on' : 'Shuffle off'}</span>
                            </button>
                            <button onClick={() => void runPlayerAction('/spotify/player/previous', {}, 'previous')} disabled={busy !== null} className="group relative text-[#b3b3b3] hover:text-white disabled:opacity-50" aria-label="Previous">
                                <PrevIcon />
                                <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#282828] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">Previous</span>
                            </button>
                            <button
                                onClick={() => {
                                    setPlayback((prev) => (prev ? { ...prev, is_playing: !isPlaying } : prev));
                                    void runPlayerAction(isPlaying ? '/spotify/player/pause' : '/spotify/player/play', {}, isPlaying ? 'pause' : 'play');
                                }}
                                disabled={busy !== null}
                                className="group relative flex h-8 w-8 items-center justify-center rounded-full bg-white text-black transition hover:scale-105 disabled:opacity-50"
                                aria-label={isPlaying ? 'Pause' : 'Play'}
                            >
                                {isPlaying ? <PauseIcon className="h-4 w-4" /> : <PlayIcon className="ml-0.5 h-4 w-4" />}
                                <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#282828] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">{isPlaying ? 'Pause' : 'Play'}</span>
                            </button>
                            <button onClick={() => void runPlayerAction('/spotify/player/next', {}, 'next')} disabled={busy !== null} className="group relative text-[#b3b3b3] hover:text-white disabled:opacity-50" aria-label="Next">
                                <NextIcon />
                                <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#282828] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">Next</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const order: Array<'off' | 'context' | 'track'> = ['off', 'context', 'track'];
                                    const prev = (playback?.repeat_state as 'off' | 'context' | 'track') ?? 'off';
                                    const next = order[(order.indexOf(prev) + 1) % order.length] ?? 'off';
                                    setPlayback((p) => (p ? { ...p, repeat_state: next } : p));
                                    void runPlayerAction('/spotify/player/repeat', { state: next }, 'repeat').then((ok) => { if (!ok) setPlayback((p) => (p ? { ...p, repeat_state: prev } : p)); });
                                }}
                                className={`group relative hover:text-white ${(playback?.repeat_state ?? 'off') !== 'off' ? 'text-[var(--app-accent)]' : 'text-[#b3b3b3]'}`}
                                aria-label="Repeat"
                                aria-pressed={(playback?.repeat_state ?? 'off') !== 'off'}
                                title={playback?.repeat_state === 'track' ? 'Repeat one' : playback?.repeat_state === 'context' ? 'Repeat all' : 'Repeat off'}
                            >
                                <RepeatIcon />
                                {(playback?.repeat_state ?? 'off') !== 'off' && <span className="absolute -bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[var(--app-accent)]" />}
                                {playback?.repeat_state === 'track' && <span className="absolute -right-1 -top-1 text-[9px] font-bold text-[var(--app-accent)]">1</span>}
                                <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#282828] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">{playback?.repeat_state === 'track' ? 'Repeat one' : playback?.repeat_state === 'context' ? 'Repeat all' : 'Repeat off'}</span>
                            </button>
                        </div>
                        <div className="flex w-full items-center gap-2 text-xs text-[#a7a7a7]">
                            <span className="w-10 text-right tabular-nums">{formatDuration(playback?.progress_ms)}</span>
                            <button
                                type="button"
                                className="group h-1 flex-1 rounded-full bg-[#4d4d4d]"
                                onClick={(e) => {
                                    if (!currentTrack?.duration_ms) return;
                                    const rect = (e.currentTarget as HTMLButtonElement).getBoundingClientRect();
                                    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                                    const position = Math.floor(ratio * currentTrack.duration_ms);
                                    void runPlayerAction('/spotify/player/seek', { position_ms: position }, 'seek');
                                }}
                                aria-label="Seek"
                            >
                                <div className="h-full rounded-full bg-white group-hover:opacity-90" style={{ width: `${progressPercent(playback?.progress_ms, currentTrack?.duration_ms)}%`, backgroundColor: 'var(--app-accent, #fff)' }} />
                            </button>
                            <span className="w-10 tabular-nums">{formatDuration(currentTrack?.duration_ms)}</span>
                        </div>
                    </div>

                    <div className="relative flex w-[30%] items-center justify-end gap-3 text-[#b3b3b3]">
                        <button type="button" onClick={() => setLyricsViewOpen((v) => !v)} className={`group relative hidden hover:text-white lg:inline-flex ${lyricsViewOpen ? 'text-white' : ''}`} aria-label="Lyrics" aria-pressed={lyricsViewOpen}>
                            <QueueIcon />
                            <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#282828] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">Lyrics (L)</span>
                        </button>
                        <button type="button" onClick={() => void openFullscreen()} className="group relative hidden hover:text-white lg:inline-flex" aria-label="Now playing view" title="Now playing">
                            <NowPlayingIcon />
                            <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#282828] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">Now playing</span>
                        </button>
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => { void fetchState(); const el = document.getElementById('device-picker'); if (el) el.classList.toggle('hidden'); }}
                                className={`group relative inline-flex items-center gap-2 rounded-full px-2 py-1 hover:text-white ${activeDevice ? '' : ''}`}
                                style={activeDevice ? { color: 'var(--app-accent, #9a8cff)' } : undefined}
                                aria-label="Device"
                            >
                                <DeviceIcon />
                                <span className="hidden max-w-[140px] truncate text-xs lg:inline">{activeDevice?.name ?? 'No device'}</span>
                                <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#282828] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">{activeDevice?.name ? `Playing on ${activeDevice.name}` : 'Select device'}</span>
                            </button>
                            <div id="device-picker" className="absolute right-0 bottom-full z-50 mb-3 hidden w-80 rounded-lg bg-[#282828] p-2 shadow-2xl ring-1 ring-black/30">
                                <div className="flex items-center justify-between px-2 py-2">
                                    <p className="text-sm font-semibold text-white">Connect to a device</p>
                                    <button type="button" className="text-xs text-[#b3b3b3] hover:text-white" onClick={() => void fetchState()}>Refresh</button>
                                </div>
                                {webPlayerDeviceId && (
                                    <button
                                        type="button"
                                        onClick={() => transferPlayback(webPlayerDeviceId, true)}
                                        className={`mb-2 flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-[#3a3a3a] ${webPlayerDeviceId === selectedDeviceId || webPlayerDeviceId === activeDevice?.id ? '' : 'text-[#ececec]'}`}
                                        style={webPlayerDeviceId === selectedDeviceId || webPlayerDeviceId === activeDevice?.id ? { color: 'var(--app-accent, #9a8cff)' } : undefined}
                                    >
                                        <span className="min-w-0 truncate">This web browser {webPlayerReady ? '' : '(connecting...)'}</span>
                                        <span className="ml-3 shrink-0 text-xs text-[#b3b3b3]">Web</span>
                                    </button>
                                )}
                                <div className="max-h-64 space-y-1 overflow-y-auto">
                                    {devices.filter(d => d.id !== webPlayerDeviceId).length === 0 && !webPlayerDeviceId ? (
                                        <p className="px-2 py-3 text-xs leading-5 text-[#b3b3b3]">No active devices found. Open in Spotify on your phone/desktop, or wait for this web player to connect, then refresh.</p>
                                    ) : (
                                        devices.filter(d => d.id !== webPlayerDeviceId).map((device) => (
                                            <button
                                                key={device.id ?? device.name}
                                                type="button"
                                                onClick={() => device.id && transferPlayback(device.id, true)}
                                                className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-[#3a3a3a] ${device.is_active || device.id === selectedDeviceId ? '' : 'text-[#ececec]'}`}
                                                style={device.is_active || device.id === selectedDeviceId ? { color: 'var(--app-accent, #9a8cff)' } : undefined}
                                            >
                                                <span className="min-w-0 truncate">{device.name ?? 'Unknown device'}</span>
                                                <span className="ml-3 shrink-0 text-xs text-[#b3b3b3]">{device.type ?? ''}</span>
                                            </button>
                                        ))
                                    )}
                                </div>
                                <p className="px-2 pt-2 text-[11px] leading-4 text-[#8a8a8a]">Playback control uses Spotify Connect. Premium required.</p>
                            </div>
                        </div>
                        <div className="hidden w-28 items-center gap-2 md:flex">
                            <VolumeIcon />
                            <input
                                type="range"
                                min={0}
                                max={100}
                                value={playback?.device?.volume_percent ?? 50}
                                onChange={(e) => {
                                    const value = Number(e.target.value);
                                    setPlayback((prev) => (prev ? { ...prev, device: { ...(prev.device ?? {}), volume_percent: value } } : prev));
                                }}
                                onMouseUp={(e) => void runPlayerAction('/spotify/player/volume', { volume_percent: Number((e.target as HTMLInputElement).value) }, 'volume')}
                                onTouchEnd={(e) => void runPlayerAction('/spotify/player/volume', { volume_percent: Number((e.target as HTMLInputElement).value) }, 'volume')}
                                className="h-1 w-full cursor-pointer"
                                style={{ accentColor: 'var(--app-accent, #7c6aff)' }}
                                data-module="volume" aria-label="Volume"
                            />
                        </div>
                        <button type="button" onClick={() => void openFullscreen()} className="group relative hidden hover:text-white lg:inline-flex" aria-label="Full screen" title="Fullscreen (F)">
                            <FullscreenIcon />
                            <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#282828] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">Full screen (F)</span>
                        </button>
                    </div>
                </footer>

                {fullscreenOpen && (
                    <div
                        ref={fullscreenRef}
                        role="dialog"
                        aria-label="Now playing fullscreen view"
                        className={`fixed inset-0 z-[100] overflow-hidden bg-black text-white ${fsIdle ? 'cursor-none' : ''}`}
                    >
                        <div className="absolute inset-0">
                            {currentTrack?.album?.images?.[0]?.url ? (
                                <img
                                    key={currentTrack?.id ?? currentTrack?.album?.images?.[0]?.url}
                                    src={currentTrack.album.images[0].url}
                                    alt=""
                                    className="h-full w-full scale-125 object-cover blur-3xl brightness-[0.45] saturate-125"
                                    style={(typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? undefined : { animation: 'fsDrift 45s ease-in-out infinite alternate', animationPlayState: (!isPlaying || (typeof document !== 'undefined' && document.hidden)) ? 'paused' : 'running', transition: 'opacity 600ms ease' }}
                                />
                            ) : (
                                <div className="h-full w-full bg-[#111]" />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/45 to-black/75" />
                        </div>

                        <div className="relative flex h-full flex-col px-6 py-6 sm:px-10">
                            <div className={`flex items-center justify-between gap-4 transition-opacity duration-300 ${fsIdle ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold tracking-[0.2em] text-white/70 uppercase">Now Playing</p>
                                    <p className="truncate text-sm text-white/80">{activeDevice?.name ? `Playing on ${activeDevice.name}` : 'Custify'}</p>
                                </div>
                                <button type="button" onClick={() => void closeFullscreen()} className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/15" aria-label="Exit fullscreen (Esc)">
                                    Exit
                                </button>
                            </div>

                            <div className="mx-auto flex w-full max-w-7xl flex-1 items-center py-8">
                                <div className={`grid w-full gap-10 ${fsShowLyrics && (lyrics?.found || lyricsLoading) ? 'lg:grid-cols-2' : 'grid-cols-1 justify-items-center'}`}>
                                    <div className={`flex min-w-0 flex-col ${fsShowLyrics && (lyrics?.found || lyricsLoading) ? '' : 'max-w-2xl items-center text-center'}`}>
                                        <div className="aspect-square w-full max-w-[560px] overflow-hidden rounded-xl bg-[#222] shadow-2xl">
                                            {currentTrack?.album?.images?.[0]?.url ? (
                                                <img key={currentTrack.id ?? currentTrack.album.images[0].url} src={currentTrack.album.images[0].url} alt="" className="h-full w-full object-cover" style={(typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? undefined : { transition: 'opacity 600ms ease' }} />
                                            ) : (
                                                <div className="flex h-full w-full items-center justify-center text-white/40"><MusicNoteIcon className="h-20 w-20" /></div>
                                            )}
                                        </div>
                                        <div className="mt-6 w-full max-w-[560px]">
                                            <p className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl">{currentTrack?.name ?? 'Nothing playing'}</p>
                                            <p className="mt-2 truncate text-lg text-white/75">{currentTrack ? formatArtists(currentTrack.artists) : 'Start playback to see it here.'}</p>
                                            <div className={`mt-5 transition-opacity duration-300 ${fsIdle ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
                                                <div className="h-1.5 w-full rounded-full bg-white/20">
                                                    <div className="h-full rounded-full" style={{ width: `${progressPercent(playback?.progress_ms, currentTrack?.duration_ms)}%`, backgroundColor: accent, transition: 'width 300ms linear' }} />
                                                </div>
                                                <div className="mt-2 flex items-center justify-between text-xs text-white/70 tabular-nums">
                                                    <span>{formatDuration(playback?.progress_ms)}</span>
                                                    <span>{formatDuration(currentTrack?.duration_ms)}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {fsShowLyrics && (
                                        <div className="min-h-0">
                                            <div className="mb-3 flex items-center justify-between gap-3">
                                                <p className="text-sm font-semibold text-white/85">Lyrics</p>
                                                <div className="flex items-center gap-2">
                                                    {Date.now() < lyricsManualScrollUntil && (
                                                        <button type="button" onClick={() => setLyricsManualScrollUntil(0)} className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-black">Jump to current line</button>
                                                    )}
                                                    <p className="text-[11px] text-white/55">Lyrics: LRCLIB</p>
                                                </div>
                                            </div>
                                            <div className="max-h-[55vh] overflow-y-auto pr-2" aria-label="Fullscreen lyrics" data-lyrics-scroll onScroll={() => setLyricsManualScrollUntil(Date.now() + 3000)}>
                                                {lyricsLoading && <p className="text-white/70">Loading lyrics...</p>}
                                                {!lyricsLoading && lyrics?.found && lyrics.instrumental && <p className="text-2xl font-semibold text-white">Instrumental</p>}
                                                {!lyricsLoading && lyrics?.found && !lyrics.instrumental && parsedLyrics.lines.length > 0 && (
                                                    <div className="space-y-4 text-2xl font-semibold sm:text-3xl">
                                                        {parsedLyrics.lines.map((line, i) => {
                                                            const active = i === activeLineIndex;
                                                            const past = i < activeLineIndex;
                                                            return (
                                                                <button
                                                                    key={`fs-${line.timeMs}-${i}`}
                                                                    type="button"
                                                                    data-lyric-index={i}
                                                                    aria-current={active ? 'true' : undefined}
                                                                    onClick={() => {
                                                                        const pos = Math.max(0, line.timeMs + parsedLyrics.offsetMs + lyricsOffsetMs);
                                                                        void runPlayerAction('/spotify/player/seek', { position_ms: pos }, 'seek');
                                                                    }}
                                                                    className={`block w-full text-left ${active ? 'text-white' : past ? 'text-white/30' : 'text-white/60 hover:text-white/85'}`}
                                                                >
                                                                    {line.text || '♪'}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                                {!lyricsLoading && lyrics?.found && !lyrics.instrumental && parsedLyrics.lines.length === 0 && lyrics.plain && (
                                                    <div>
                                                        <p className="mb-3 text-xs text-white/60">Unsynced lyrics</p>
                                                        <div className="whitespace-pre-line text-lg leading-8 text-white/85">{lyrics.plain}</div>
                                                    </div>
                                                )}
                                                {!lyricsLoading && (!lyrics || !lyrics.found) && (
                                                    <div className="flex h-full min-h-[200px] items-center justify-center">
                                                        <p className="text-white/60">No lyrics found for this track.</p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div data-fs-controls className={`mx-auto flex w-full max-w-4xl flex-col items-center gap-4 transition-opacity duration-300 ${fsIdle ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
                                <div className="flex items-center gap-5">
                                    <button type="button" onClick={() => { const prev = !!playback?.shuffle_state; const next = !prev; setPlayback((p) => (p ? { ...p, shuffle_state: next } : p)); void runPlayerAction('/spotify/player/shuffle', { state: next }, 'shuffle').then((ok) => { if (!ok) setPlayback((p) => (p ? { ...p, shuffle_state: prev } : p)); }); }} className={`${playback?.shuffle_state ? 'text-[var(--app-accent)]' : 'text-white/70'} hover:text-white`} aria-label="Shuffle" aria-pressed={!!playback?.shuffle_state}><ShuffleIcon /></button>
                                    <button type="button" onClick={() => void runPlayerAction('/spotify/player/previous', {}, 'previous')} className="text-white/80 hover:text-white" aria-label="Previous"><PrevIcon /></button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setPlayback((prev) => (prev ? { ...prev, is_playing: !isPlaying } : prev));
                                            void runPlayerAction(isPlaying ? '/spotify/player/pause' : '/spotify/player/play', {}, isPlaying ? 'pause' : 'play');
                                        }}
                                        className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-black hover:scale-105"
                                        aria-label={isPlaying ? 'Pause' : 'Play'}
                                    >
                                        {isPlaying ? <PauseIcon className="h-6 w-6" /> : <PlayIcon className="ml-0.5 h-6 w-6" />}
                                    </button>
                                    <button type="button" onClick={() => void runPlayerAction('/spotify/player/next', {}, 'next')} className="text-white/80 hover:text-white" aria-label="Next"><NextIcon /></button>
                                    <button type="button" onClick={() => { const order: Array<'off' | 'context' | 'track'> = ['off', 'context', 'track']; const prev = (playback?.repeat_state as 'off' | 'context' | 'track') ?? 'off'; const next = order[(order.indexOf(prev) + 1) % order.length] ?? 'off'; setPlayback((p) => (p ? { ...p, repeat_state: next } : p)); void runPlayerAction('/spotify/player/repeat', { state: next }, 'repeat').then((ok) => { if (!ok) setPlayback((p) => (p ? { ...p, repeat_state: prev } : p)); }); }} className={`${(playback?.repeat_state ?? 'off') !== 'off' ? 'text-[var(--app-accent)]' : 'text-white/70'} hover:text-white`} aria-label="Repeat" aria-pressed={(playback?.repeat_state ?? 'off') !== 'off'}><RepeatIcon /></button>
                                </div>
                                <div className="flex w-full items-center gap-4">
                                    <div className="flex items-center gap-2">
                                        <button type="button" onClick={() => setFsShowLyrics((v) => !v)} className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition ${fsShowLyrics ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/15'}`} aria-pressed={fsShowLyrics} aria-label="Toggle lyrics" title="Toggle lyrics">
                                            <MicIcon className="h-4 w-4" />
                                            <span className="hidden sm:inline">Lyrics</span>
                                        </button>
                                        <button type="button" onClick={() => setFsDevicePickerOpen((v) => !v)} className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15" aria-label="Device picker">Device</button>
                                    </div>
                                    <div className="mx-auto flex w-full max-w-md items-center gap-2 text-xs text-white/70">
                                        <VolumeIcon />
                                        <input type="range" min={0} max={100} value={playback?.device?.volume_percent ?? 50} onChange={(e) => { const v = Number(e.target.value); setPlayback((prev) => (prev ? { ...prev, device: { ...(prev.device ?? {}), volume_percent: v } } : prev)); }} onMouseUp={(e) => void runPlayerAction('/spotify/player/volume', { volume_percent: Number((e.target as HTMLInputElement).value) }, 'volume')} className="h-1 w-full cursor-pointer" style={{ accentColor: accent }} aria-label="Volume" />
                                    </div>
                                    <p className="text-[11px] text-white/55">Lyrics: LRCLIB</p>
                                </div>
                                {fsDevicePickerOpen && (
                                    <div className="w-full max-w-md rounded-lg bg-[#1f1f1f]/95 p-2 ring-1 ring-white/10">
                                        {devices.map((device) => (
                                            <button key={device.id ?? device.name} type="button" onClick={() => { if (device.id) transferPlayback(device.id, true); setFsDevicePickerOpen(false); }} className="flex w-full items-center justify-between rounded px-3 py-2 text-left text-sm hover:bg-white/10">
                                                <span className="truncate">{device.name ?? 'Unknown device'}</span>
                                                <span className="text-xs text-white/50">{device.type ?? ''}</span>
                                            </button>
                                        ))}
                                        {devices.length === 0 && <p className="px-3 py-2 text-sm text-white/60">No devices found.</p>}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                <style>{`@keyframes fsDrift { 0% { transform: scale(1.2) translate3d(0%, 0%, 0); } 100% { transform: scale(1.3) translate3d(-2%, -2%, 0); } } @keyframes eq { 0%,100%{transform:scaleY(.3);opacity:.7} 50%{transform:scaleY(1);opacity:1} } @media (prefers-reduced-motion: reduce) { .eq-bar { animation: none !important; transform: scaleY(0.7) !important; } }`}</style>
            </div>
        </>
    );
}

function Shelf({ title, subtitle, showAll, children }: { title: string; subtitle?: string; showAll?: boolean; children: React.ReactNode }) {
    return (
        <section>
            <div className="mb-4 flex items-end justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-white hover:underline">{title}</h2>
                    {subtitle ? <p className="mt-1 text-sm text-[#b3b3b3]">{subtitle}</p> : null}
                </div>
                {showAll && <button className="text-sm font-bold text-[#b3b3b3] hover:underline">Show all</button>}
            </div>
            {children}
        </section>
    );
}

function MediaCard({
    title,
    description,
    image,
    onPlay,
    rounded = 'rounded-md',
}: {
    title: string;
    description: string;
    image?: string;
    onPlay: () => void;
    rounded?: string;
}) {
    return (
        <button
            type="button"
            onClick={onPlay}
            className="group rounded-lg bg-[#181818] p-4 text-left transition duration-300 hover:bg-[#282828]"
        >
            <div className={`relative mb-4 aspect-square overflow-hidden ${rounded} bg-[#282828] shadow-[0_8px_24px_rgba(0,0,0,0.5)]`}>
                {image ? (
                    <img src={image} alt="" className="h-full w-full object-cover" />
                ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#333] text-[#b3b3b3]">
                        <MusicNoteIcon className="h-12 w-12" />
                    </div>
                )}
                <div className="absolute right-2 bottom-2 translate-y-2 opacity-0 shadow-xl transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full text-black shadow-[0_8px_8px_rgba(0,0,0,0.3)] hover:scale-105" style={{ backgroundColor: 'var(--app-accent, #7c6aff)' }}>
                        <PlayIcon className="ml-0.5 h-6 w-6" />
                    </span>
                </div>
            </div>
            <p className="truncate text-base font-bold text-white">{title}</p>
            <p className="mt-2 line-clamp-2 text-sm leading-5 text-[#b3b3b3]">{description}</p>
        </button>
    );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
    return (
        <button type="button" onClick={onClick} aria-label={label} title={label} className="group relative rounded-full p-2 text-[#b3b3b3] transition hover:bg-[#1a1a1a] hover:text-white">
            {children}
            <span className="pointer-events-none absolute top-full left-1/2 z-30 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#282828] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">{label}</span>
        </button>
    );
}

function Banner({ text }: { text: string }) {
    return <div className="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{text}</div>;
}
function EmptyLine({ text }: { text: string }) {
    return <div className="rounded-md bg-[#181818] px-4 py-6 text-sm text-[#b3b3b3]">{text}</div>;
}
function progressPercent(progress?: number, duration?: number): number {
    if (!progress || !duration || duration <= 0) return 0;
    return Math.max(0, Math.min(100, (progress / duration) * 100));
}
function formatArtists(artists?: SpotifyArtist[]): string {
    if (!artists || artists.length === 0) return 'Unknown artist';
    return artists.map((artist) => artist.name).filter(Boolean).join(', ') || 'Unknown artist';
}
function formatRetryRemaining(ms: number): string {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
}

function formatDurationLong(ms?: number): string {
    if (!ms || ms <= 0) return '0 min 0 sec';
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const sec = totalSec % 60;
    if (h > 0) return `${h} hr ${m} min`;
    return `${m} min ${sec} sec`;
}

function formatCount(n?: number | null): string | null {
    if (n === null || n === undefined) return null;
    try { return new Intl.NumberFormat().format(n); } catch { return String(n); }
}

function formatDateAdded(iso?: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

async function extractDominantColor(url: string): Promise<string | null> {
    try {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const loaded = await new Promise<HTMLImageElement>((resolve, reject) => {
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('img'));
            img.src = url;
        });
        const size = 32;
        const canvas = document.createElement('canvas');
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return null;
        ctx.drawImage(loaded, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;
        let r = 0, g = 0, b = 0, count = 0;
        for (let i = 0; i < data.length; i += 4) {
            const a = data[i + 3];
            if (a < 128) continue;
            const rr = data[i], gg = data[i + 1], bb = data[i + 2];
            const max = Math.max(rr, gg, bb), min = Math.min(rr, gg, bb);
            const sat = max === 0 ? 0 : (max - min) / max;
            const lum = (rr + gg + bb) / 3;
            if (lum < 20 || lum > 235) continue;
            // prefer saturated colors but still include others
            const weight = 0.5 + sat;
            r += rr * weight; g += gg * weight; b += bb * weight; count += weight;
        }
        if (count === 0) return null;
        r = Math.round(r / count); g = Math.round(g / count); b = Math.round(b / count);
        // darken/desaturate a bit for background
        r = Math.round(r * 0.55); g = Math.round(g * 0.55); b = Math.round(b * 0.55);
        return `rgb(${r}, ${g}, ${b})`;
    } catch {
        return null;
    }
}

function formatDuration(ms?: number): string {
    if (!ms || ms < 0) return '0:00';
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
function getGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
}
function getXsrfToken(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}
function HomeIcon({ active }: { active?: boolean }) {
    return active ? (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true"><path d="M13.5 1.515a3 3 0 0 0-3 0L3 5.845a2 2 0 0 0-1 1.732V21a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-6h4v6a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V7.577a2 2 0 0 0-1-1.732l-7.5-4.33Z" /></svg>
    ) : (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true"><path d="M12.5 3.247a1 1 0 0 0-1 0L4 7.577V20h4.5v-6a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v6H20V7.577l-7.5-4.33Zm-2-1.732a3 3 0 0 1 3 0l7.5 4.33a2 2 0 0 1 1 1.732V21a1 1 0 0 1-1 1h-6.5a1 1 0 0 1-1-1v-6h-3v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7.577a2 2 0 0 1 1-1.732l7.5-4.33Z" /></svg>
    );
}
function SearchNavIcon({ active }: { active?: boolean }) {
    return active ? (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true"><path d="M15.356 10.558c0 2.623-2.16 4.75-4.823 4.75-2.664 0-4.824-2.127-4.824-4.75s2.16-4.75 4.824-4.75c2.664 0 4.823 2.127 4.823 4.75Z" /><path d="M1.126 10.558c0-5.14 4.226-9.28 9.407-9.28 5.18 0 9.407 4.14 9.407 9.28a9.157 9.157 0 0 1-2.077 5.816l4.344 4.344a1 1 0 0 1-1.414 1.414l-4.353-4.353a9.454 9.454 0 0 1-5.907 2.058c-5.18 0-9.407-4.14-9.407-9.28Z" /></svg>
    ) : (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true"><path d="M10.533 1.27893C5.35215 1.27893 1.12598 5.41887 1.12598 10.5579C1.12598 15.697 5.35215 19.8369 10.533 19.8369C12.767 19.8369 14.8235 19.0671 16.4402 17.7794L20.7929 22.132C21.1834 22.5226 21.8166 22.5226 22.2071 22.132C22.5976 21.7415 22.5976 21.1083 22.2071 20.7178L17.8634 16.3741C19.1616 14.7849 19.94 12.7634 19.94 10.5579C19.94 5.41887 15.7138 1.27893 10.533 1.27893ZM3.12598 10.5579C3.12598 6.55226 6.42768 3.27893 10.533 3.27893C14.6383 3.27893 17.94 6.55226 17.94 10.5579C17.94 14.5636 14.6383 17.8369 10.533 17.8369C6.42768 17.8369 3.12598 14.5636 3.12598 10.5579Z" /></svg>
    );
}
function LibraryIcon() { return <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true"><path d="M3 22a1 1 0 0 1-1-1V3a1 1 0 0 1 2 0v18a1 1 0 0 1-1 1ZM15.5 2.134A1 1 0 0 0 14 3v18a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V6.464a1 1 0 0 0-.5-.866l-6-3.464ZM9 2a1 1 0 0 0-1 1v18a1 1 0 1 0 2 0V3a1 1 0 0 0-1-1Z" /></svg>; }
function PlusIcon() { return <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M15.25 8a.75.75 0 0 1-.75.75H8.75v5.75a.75.75 0 0 1-1.5 0V8.75H1.5a.75.75 0 0 1 0-1.5h5.75V1.5a.75.75 0 0 1 1.5 0v5.75h5.75a.75.75 0 0 1 .75.75Z" /></svg>; }
function ArrowRightIcon() { return <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M7.19 1A.749.749 0 0 1 8.47.47L16 7.999l-7.53 7.521a.75.75 0 0 1-1.234-.815.75.75 0 0 1 .174-.243l5.72-5.714H.75a.75.75 0 1 1 0-1.498h12.38L7.41 1.529a.749.749 0 0 1-.22-.53Z" /></svg>; }
function SmallSearchIcon({ className = 'h-4 w-4' }: { className?: string }) { return <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true"><path d="M7 1.75a5.25 5.25 0 1 0 0 10.5 5.25 5.25 0 0 0 0-10.5zM.25 7a6.75 6.75 0 1 1 12.096 4.12l3.184 3.185a.75.75 0 1 1-1.06 1.06L11.304 12.2A6.75 6.75 0 0 1 .25 7z" /></svg>; }
function ListIcon() { return <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M15 14.5H5V13h10v1.5zm0-5.75H5v-1.5h10v1.5zM15 3H5V1.5h10V3zM3 3H1V1.5h2V3zm0 5.75H1v-1.5h2v1.5zm0 5.75H1V13h2v1.5z" /></svg>; }
function BellIcon() { return <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M8 1.5a4 4 0 0 0-4 4v3.27l-.59.88-.14.2a.5.5 0 0 0 .41.8h8.64a.5.5 0 0 0 .41-.8l-.14-.2-.59-.88V5.5a4 4 0 0 0-4-4Zm-5.5 4a5.5 5.5 0 0 1 11 0v2.8l.66.99c.85 1.27-.06 2.96-1.58 2.96H3.42c-1.52 0-2.43-1.69-1.58-2.96l.66-.99V5.5ZM5.75 13.5a.75.75 0 0 0 0 1.5h4.5a.75.75 0 0 0 0-1.5h-4.5Z" /></svg>; }
function DownloadIcon() { return <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M4.995 8.745a.75.75 0 0 1 1.06 0L7.25 9.939V4a.75.75 0 0 1 1.5 0v5.94l1.195-1.195a.75.75 0 1 1 1.06 1.06L8 12.811l-3.005-3.006a.75.75 0 0 1 0-1.06Z" /><path d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8-6.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Z" /></svg>; }
function PlayIcon({ className = 'h-5 w-5' }: { className?: string }) { return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="m7.05 3.606 13.49 7.788a.7.7 0 0 1 0 1.212L7.05 20.394A.7.7 0 0 1 6 19.788V4.212a.7.7 0 0 1 1.05-.606Z" /></svg>; }
function PauseIcon({ className = 'h-5 w-5' }: { className?: string }) { return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M5.7 3a.7.7 0 0 0-.7.7v16.6a.7.7 0 0 0 .7.7h2.6a.7.7 0 0 0 .7-.7V3.7a.7.7 0 0 0-.7-.7H5.7zm10 0a.7.7 0 0 0-.7.7v16.6a.7.7 0 0 0 .7.7h2.6a.7.7 0 0 0 .7-.7V3.7a.7.7 0 0 0-.7-.7h-2.6z" /></svg>; }
function PrevIcon() { return <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M3.3 1a.7.7 0 0 1 .7.7v5.15l9.95-5.744a.7.7 0 0 1 1.05.606v12.575a.7.7 0 0 1-1.05.607L4 9.149V14.3a.7.7 0 0 1-.7.7H1.7a.7.7 0 0 1-.7-.7V1.7a.7.7 0 0 1 .7-.7h1.6z" /></svg>; }
function NextIcon() { return <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M12.7 1a.7.7 0 0 0-.7.7v5.15L2.05 1.107A.7.7 0 0 0 1 1.712v12.575a.7.7 0 0 0 1.05.607L12 9.149V14.3a.7.7 0 0 0 .7.7h1.6a.7.7 0 0 0 .7-.7V1.7a.7.7 0 0 0-.7-.7h-1.6z" /></svg>; }
function ShuffleIcon() { return <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M13.151.922a.75.75 0 1 0-1.06 1.06L13.109 3H11.16a3.75 3.75 0 0 0-2.873 1.34l-6.173 7.356A2.25 2.25 0 0 1 .39 12.5H0V14h.391a3.75 3.75 0 0 0 2.873-1.34l6.173-7.356a2.25 2.25 0 0 1 1.724-.804h1.947l-1.017 1.018a.75.75 0 0 0 1.06 1.06L15.98 3.75 13.15.922zM.391 3.5H0V2h.391c1.109 0 2.16.49 2.873 1.34L4.89 5.277l-.979 1.167-1.796-2.14A2.25 2.25 0 0 0 .39 3.5z" /><path d="m7.5 10.723.98-1.167.957 1.14a2.25 2.25 0 0 0 1.724.804h1.947l-1.017-1.018a.75.75 0 1 1 1.06-1.06l2.829 2.828-2.829 2.828a.75.75 0 1 1-1.06-1.06L13.109 13H11.16a3.75 3.75 0 0 1-2.873-1.34l-.787-.938z" /></svg>; }
function RepeatIcon() { return <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M0 4.75A3.75 3.75 0 0 1 3.75 1h8.5a.75.75 0 0 1 0 1.5h-8.5A2.25 2.25 0 0 0 1.5 4.75v5A2.25 2.25 0 0 0 3.75 12H5v1.5H3.75A3.75 3.75 0 0 1 0 9.75v-5zM12.25 2.5a.75.75 0 0 0-.75.75v.5c0 .414.336.75.75.75h.5a.75.75 0 0 0 .75-.75v-.5a.75.75 0 0 0-.75-.75h-.5zM3.75 12a.75.75 0 0 0-.75.75v.5c0 .414.336.75.75.75h.5a.75.75 0 0 0 .75-.75v-.5a.75.75 0 0 0-.75-.75h-.5z" /><path d="M12.25 5a.75.75 0 0 1 .75.75v4.5A2.25 2.25 0 0 1 10.75 12.5H5.81l.72.72a.75.75 0 1 1-1.06 1.06L3.22 12.03l2.25-2.25a.75.75 0 1 1 1.06 1.06l-.72.72h4.94a.75.75 0 0 0 .75-.75v-4.5a.75.75 0 0 1 .75-.75z" /><path d="M15.78 3.97a.75.75 0 0 1 0 1.06l-2.25 2.25a.75.75 0 0 1-1.06-1.06l.72-.72h-4.94a.75.75 0 0 0-.75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A2.25 2.25 0 0 1 8.25 4h4.94l-.72-.72a.75.75 0 0 1 1.06-1.06l2.25 2.25z" /></svg>; }
function ChevronLeftIcon() { return <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M11.03.47a.75.75 0 0 1 0 1.06L4.56 8l6.47 6.47a.75.75 0 1 1-1.06 1.06L2.44 8 9.97.47a.75.75 0 0 1 1.06 0Z" /></svg>; }
function ChevronRightIcon() { return <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M4.97.47a.75.75 0 0 0 0 1.06L11.44 8l-6.47 6.47a.75.75 0 1 0 1.06 1.06L13.56 8 6.03.47a.75.75 0 0 0-1.06 0Z" /></svg>; }
function MusicNoteIcon({ className = 'h-5 w-5' }: { className?: string }) { return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M6 3h15v15.167a3.5 3.5 0 1 1-3.5-3.5H19V5H8v13.167a3.5 3.5 0 1 1-3.5-3.5H6V3Z" /></svg>; }
function HeartIcon({ className = 'h-4 w-4', filled = false }: { className?: string; filled?: boolean }) {
    return filled ? (
        <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true"><path d="M15.724 4.22A4.313 4.313 0 0 0 12.192.814a4.269 4.269 0 0 0-3.622 1.13.837.837 0 0 1-1.14 0 4.272 4.272 0 0 0-6.21 5.855l5.916 7.05a1.128 1.128 0 0 0 1.727 0l5.916-7.05a4.228 4.228 0 0 0 .945-3.577z"/></svg>
    ) : (
        <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true"><path d="M1.69 2A4.582 4.582 0 0 1 8 2.023 4.583 4.583 0 0 1 11.88.817h.002a4.618 4.618 0 0 1 3.782 3.65v.003a4.543 4.543 0 0 1-1.011 3.84L9.35 14.629a1.765 1.765 0 0 1-2.093.464 1.762 1.762 0 0 1-.605-.463L1.348 8.309A4.582 4.582 0 0 1 1.689 2zm3.158.252A3.082 3.082 0 0 0 2.49 7.337l.005.005L7.8 13.664a.264.264 0 0 0 .311.069.262.262 0 0 0 .09-.069l5.312-6.33a3.043 3.043 0 0 0 .68-2.573 3.118 3.118 0 0 0-2.551-2.463 3.079 3.079 0 0 0-2.612.816l-.007.007a1.501 1.501 0 0 1-2.045 0l-.009-.008a3.082 3.082 0 0 0-2.121-.861z" /></svg>
    );
}
function ClockIcon({ className = 'h-4 w-4' }: { className?: string }) { return <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true"><path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8z" /><path d="M8 3.25a.75.75 0 0 1 .75.75v3.25H11a.75.75 0 0 1 0 1.5H8A.75.75 0 0 1 7.25 8V4A.75.75 0 0 1 8 3.25z" /></svg>; }
function CheckIcon({ className = 'h-4 w-4' }: { className?: string }) { return <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.75.75 0 1 1 1.06-1.06L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"/></svg>; }
function PlusCircleIcon({ className = 'h-8 w-8' }: { className?: string }) { return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM1 12C1 5.925 5.925 1 12 1s11 4.925 11 11-4.925 11-11 11S1 18.075 1 12Z"/><path d="M12 6.5a1 1 0 0 1 1 1V11h3.5a1 1 0 1 1 0 2H13v3.5a1 1 0 1 1-2 0V13H7.5a1 1 0 1 1 0-2H11V7.5a1 1 0 0 1 1-1Z"/></svg>; }
function DotsIcon({ className = 'h-6 w-6' }: { className?: string }) { return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M4.5 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm7.5 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm7.5 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z"/></svg>; }
function EqualizerGlyph() { return <span className="inline-flex items-end gap-[2px] h-3 text-[var(--app-accent)]" aria-hidden="true"><span className="eq-bar w-[3px] bg-current" style={{height:'40%', animation:'eq 0.8s ease-in-out infinite'}} /><span className="eq-bar w-[3px] bg-current" style={{height:'100%', animation:'eq 0.8s ease-in-out 0.2s infinite'}} /><span className="eq-bar w-[3px] bg-current" style={{height:'60%', animation:'eq 0.8s ease-in-out 0.4s infinite'}} /></span>; }
function QueueIcon() { return <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M15 15H1v-1.5h14V15zm0-4.5H1V9h14v1.5zm-14-7A2.5 2.5 0 0 1 3.5 1h9a2.5 2.5 0 0 1 0 5h-9A2.5 2.5 0 0 1 1 3.5zm2.5-1a1 1 0 0 0 0 2h9a1 1 0 1 0 0-2h-9z" /></svg>; }
function DeviceIcon() { return <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M6 2.75C6 1.784 6.784 1 7.75 1h6.5c.966 0 1.75.784 1.75 1.75v10.5A1.75 1.75 0 0 1 14.25 15h-6.5A1.75 1.75 0 0 1 6 13.25V2.75zm1.75-.25a.25.25 0 0 0-.25.25v10.5c0 .138.112.25.25.25h6.5a.25.25 0 0 0 .25-.25V2.75a.25.25 0 0 0-.25-.25h-6.5zm-6 0a.25.25 0 0 0-.25.25v6.5c0 .138.112.25.25.25H4V11H1.75A1.75 1.75 0 0 1 0 9.25v-6.5C0 1.784.784 1 1.75 1H4v1.5H1.75zM4 15H2v-1.5h2V15z" /><path d="M13 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm-1-5a1 1 0 1 1-2 0 1 1 0 0 1 2 0z" /></svg>; }
function VolumeIcon() { return <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="currentColor" aria-hidden="true"><path d="M9.741.85a.75.75 0 0 1 .375.65v13a.75.75 0 0 1-1.125.65l-6.925-4a3.642 3.642 0 0 1-1.33-4.967 3.639 3.639 0 0 1 1.33-1.332l6.925-4a.75.75 0 0 1 .75 0zm-6.924 5.3a2.139 2.139 0 0 0 0 3.7l5.8 3.35V2.8l-5.8 3.35zm8.683 4.29V5.56a2.75 2.75 0 0 1 0 4.88z" /><path d="M11.5 13.614a5.752 5.752 0 0 0 0-11.228v1.55a4.252 4.252 0 0 1 0 8.127v1.55z" /></svg>; }
function NowPlayingIcon() { return <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M11.196 8 6 5v6l5.196-3z" /><path d="M15.002 1.75A1.75 1.75 0 0 0 13.252 0h-10.5a1.75 1.75 0 0 0-1.75 1.75v12.5c0 .966.783 1.75 1.75 1.75h10.5a1.75 1.75 0 0 0 1.75-1.75V1.75zm-1.75-.25a.25.25 0 0 1 .25.25v12.5a.25.25 0 0 1-.25.25h-10.5a.25.25 0 0 1-.25-.25V1.75a.25.25 0 0 1 .25-.25h10.5z" /></svg>; }
function MicIcon({ className = 'h-4 w-4' }: { className?: string }) { return <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true"><path d="M8 1a2 2 0 0 0-2 2v4a2 2 0 1 0 4 0V3a2 2 0 0 0-2-2Z"/><path d="M4.5 7a.75.75 0 0 0-1.5 0 5 5 0 0 0 4.25 4.944V13.5h-1.5a.75.75 0 0 0 0 1.5h4.5a.75.75 0 0 0 0-1.5h-1.5v-1.556A5 5 0 0 0 13 7a.75.75 0 0 0-1.5 0 3.5 3.5 0 1 1-7 0Z"/></svg>; }
function FullscreenIcon() { return <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M6.53 9.47a.75.75 0 0 1 0 1.06l-2.72 2.72h1.018a.75.75 0 0 1 0 1.5H1.25v-3.579a.75.75 0 0 1 1.5 0v1.018l2.72-2.72a.75.75 0 0 1 1.06 0zm2.94-2.94a.75.75 0 0 1 0-1.06l2.72-2.72h-1.018a.75.75 0 1 1 0-1.5h3.578v3.579a.75.75 0 0 1-1.5 0V3.81l-2.72 2.72a.75.75 0 0 1-1.06 0z" /></svg>; }
function PlayingBars() {
    return (
        <span className="inline-flex items-end gap-[2px]" style={{ color: 'var(--app-accent, #9a8cff)' }} aria-label="Playing">
            <span className="h-3 w-[3px] animate-pulse bg-current" />
            <span className="h-4 w-[3px] animate-pulse bg-current [animation-delay:120ms]" />
            <span className="h-2 w-[3px] animate-pulse bg-current [animation-delay:240ms]" />
            <span className="h-3.5 w-[3px] animate-pulse bg-current [animation-delay:360ms]" />
        </span>
    );
}
