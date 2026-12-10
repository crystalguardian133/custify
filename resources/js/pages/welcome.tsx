import { Head, Link, usePage } from '@inertiajs/react';
import type { SharedProps } from '@/types';

export default function Welcome() {
    const { auth, flash, name } = usePage<SharedProps>().props;
    const user = auth.user;

    return (
        <>
            <Head title="Welcome" />
            <div className="min-h-screen bg-[#0b0d10] text-[#f5f3ee]">
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                    <div className="absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-[#1db954]/25 blur-3xl" />
                    <div className="absolute top-40 -left-16 h-64 w-64 rounded-full bg-[#f0b35a]/10 blur-3xl" />
                    <div className="absolute right-0 bottom-0 h-96 w-96 rounded-full bg-[#6ee7b7]/10 blur-3xl" />
                </div>

                <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col px-6 py-8 lg:px-10">
                    <header className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1db954] text-black shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_12px_30px_rgba(29,185,84,0.35)]">
                                <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
                                    <path d="M12 2a10 10 0 1 0 .001 20.001A10 10 0 0 0 12 2Zm4.59 14.42a.75.75 0 0 1-1.03.25c-2.82-1.72-6.37-2.11-10.55-1.16a.75.75 0 1 1-.33-1.46c4.57-1.04 8.5-.59 11.66 1.34.35.22.47.68.25 1.03Zm1.47-3.27a.9.9 0 0 1-1.24.3c-3.23-1.99-8.15-2.56-11.97-1.4a.9.9 0 1 1-.52-1.72c4.36-1.33 9.78-.68 13.43 1.57.42.26.55.81.3 1.25Zm.13-3.41c-3.87-2.3-10.26-2.51-13.96-1.39a1.05 1.05 0 1 1-.61-2.01c4.25-1.29 11.33-1.04 15.79 1.61a1.05 1.05 0 1 1-1.22 1.79Z" />
                                </svg>
                            </div>
                            <div>
                                <p className="text-sm font-medium tracking-[0.18em] text-[#9aa39a] uppercase">{name}</p>
                                <p className="text-xs text-[#7f8a7f]">A personal Spotify client</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            {user ? (
                                <>
                                    <span className="hidden text-sm text-[#b8c2b8] sm:inline">Signed in as {user.name}</span>
                                    <Link
                                        href="/dashboard"
                                        className="rounded-full bg-[#1db954] px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-[#1ed760]"
                                    >
                                        Open dashboard
                                    </Link>
                                </>
                            ) : (
                                <a
                                    href="/login"
                                    className="rounded-full bg-[#1db954] px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-[#1ed760]"
                                >
                                    Log in with Spotify
                                </a>
                            )}
                        </div>
                    </header>

                    {flash?.error && (
                        <div className="mt-6 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                            {flash.error}
                        </div>
                    )}

                    <main className="grid flex-1 items-center gap-10 py-14 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
                        <div>
                            <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs tracking-[0.16em] text-[#b8c2b8] uppercase">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#1db954]" />
                                Your account. Your data.
                            </p>
                            <h1 className="mt-6 max-w-2xl text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
                                A clean Spotify client that runs on
                                <span className="text-[#1db954]"> your own </span>
                                account.
                            </h1>
                            <p className="mt-6 max-w-xl text-base leading-7 text-[#b4beb4] sm:text-lg">
                                Connect with Spotify, see what you’re playing, browse your playlists and top tracks,
                                and control playback from a simple web dashboard. No shared accounts, no fake data —
                                everything comes from your Spotify profile via the official API.
                            </p>

                            <div className="mt-8 flex flex-wrap items-center gap-4">
                                {user ? (
                                    <Link
                                        href="/dashboard"
                                        className="inline-flex items-center gap-2 rounded-full bg-[#1db954] px-7 py-3 text-sm font-semibold text-black transition hover:bg-[#1ed760]"
                                    >
                                        Go to your dashboard
                                        <ArrowIcon />
                                    </Link>
                                ) : (
                                    <a
                                        href="/login"
                                        className="inline-flex items-center gap-2 rounded-full bg-[#1db954] px-7 py-3 text-sm font-semibold text-black transition hover:bg-[#1ed760]"
                                    >
                                        Log in with Spotify
                                        <ArrowIcon />
                                    </a>
                                )}
                                <p className="text-sm text-[#8e9890]">Log in with your own Spotify account. Premium required for playback.</p>
                            </div>

                            <div className="mt-10 grid gap-4 sm:grid-cols-3">
                                <Feature
                                    title="Your library"
                                    text="Playlists, top tracks, and recently played, pulled from your account."
                                />
                                <Feature
                                    title="Live playback"
                                    text="See what’s playing now and control it from the dashboard."
                                />
                                <Feature
                                    title="Private by default"
                                    text="Tokens are stored per-user on this app and used only for your session."
                                />
                            </div>
                        </div>

                        <div className="relative">
                            <div className="rounded-3xl border border-white/10 bg-[#14181d]/90 p-5 shadow-[0_20px_80px_rgba(0,0,0,0.45)] backdrop-blur">
                                <div className="flex items-center justify-between border-b border-white/8 pb-4">
                                    <div>
                                        <p className="text-xs tracking-[0.16em] text-[#8e9890] uppercase">Now playing</p>
                                        <p className="mt-1 text-sm text-[#dce5dc]">Your Spotify, in one place</p>
                                    </div>
                                    <div className="flex gap-1.5">
                                        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                                        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                                        <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
                                    </div>
                                </div>

                                <div className="mt-5 flex items-center gap-4">
                                    <div className="h-20 w-20 shrink-0 rounded-2xl bg-gradient-to-br from-[#2a3a2f] via-[#1a2a22] to-[#3a2f1f] p-4 ring-1 ring-white/10">
                                        <div className="h-full w-full rounded-lg bg-[#1db954]/20 ring-1 ring-[#1db954]/30" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-lg font-medium text-[#f2f5f1]">Connect to see your music</p>
                                        <p className="mt-1 truncate text-sm text-[#98a39a]">Artist • Album</p>
                                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                                            <div className="h-full w-1/3 rounded-full bg-[#1db954]" />
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-6 grid grid-cols-3 gap-3">
                                    <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/6">
                                        <p className="text-xs text-[#8e9890]">Playlists</p>
                                        <p className="mt-2 text-2xl font-semibold text-[#eef3ee]">—</p>
                                    </div>
                                    <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/6">
                                        <p className="text-xs text-[#8e9890]">Top tracks</p>
                                        <p className="mt-2 text-2xl font-semibold text-[#eef3ee]">—</p>
                                    </div>
                                    <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/6">
                                        <p className="text-xs text-[#8e9890]">Recent</p>
                                        <p className="mt-2 text-2xl font-semibold text-[#eef3ee]">—</p>
                                    </div>
                                </div>

                                <div className="mt-5 rounded-2xl border border-[#1db954]/20 bg-[#1db954]/[0.07] p-4">
                                    <p className="text-sm font-medium text-[#dff5e7]">Quick start</p>
                                    <ol className="mt-2 space-y-1.5 text-sm text-[#b7c7ba]">
                                        <li>1. Click <span className="text-[#e6efe7]">Log in with Spotify</span>.</li>
                                        <li>2. If prompted once, paste your Spotify app Client ID (we’ll show the redirect URI to add).</li>
                                        <li>3. Authorize your own Spotify account.</li>
                                        <li>4. Premium accounts get full access; non-premium accounts will be prompted to upgrade.</li>
                                    </ol>
                                    <p className="mt-3 text-xs text-[#8ea093]">Login uses official Spotify OAuth (PKCE). No password is handled by this app.</p>
                                </div>
                            </div>
                        </div>
                    </main>

                    <footer className="border-t border-white/8 pt-6 text-xs text-[#7f8a81]">
                        Built with the Spotify Web API. This app is not affiliated with Spotify.
                    </footer>
                </div>
            </div>
        </>
    );
}

function Feature({ title, text }: { title: string; text: string }) {
    return (
        <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-4">
            <p className="text-sm font-medium text-[#edf2ec]">{title}</p>
            <p className="mt-1.5 text-sm leading-6 text-[#9aa59c]">{text}</p>
        </div>
    );
}

function ArrowIcon() {
    return (
        <svg viewBox="0 0 16 16" className="h-4 w-4 fill-none stroke-current" aria-hidden="true">
            <path d="M3 8h9m-4-4 4 4-4 4" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}
