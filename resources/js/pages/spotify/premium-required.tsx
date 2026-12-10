import { Head, Link, router, usePage } from '@inertiajs/react';
import type { SharedProps } from '@/types';

type Props = SharedProps & {
    spotify: {
        product: string | null;
        displayName: string | null;
    };
};

export default function PremiumRequired() {
    const { spotify, auth } = usePage<Props>().props;
    const name = spotify.displayName ?? auth.user?.name ?? 'there';

    return (
        <>
            <Head title="Spotify Premium required" />
            <div className="min-h-screen bg-[#0b0d10] px-6 py-10 text-[#f2f4f1]">
                <div className="mx-auto w-full max-w-2xl">
                    <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8 shadow-[0_20px_80px_rgba(0,0,0,0.35)]">
                        <p className="text-xs tracking-[0.16em] text-[#8fa096] uppercase">Account check</p>
                        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#f5f7f4]">Spotify Premium is required</h1>
                        <p className="mt-4 text-sm leading-7 text-[#b0bbb2]">
                            Hi {name} — you’re logged in with Spotify, but this account is on{' '}
                            <span className="font-medium text-[#eef4ef]">{spotify.product ?? 'a non-premium plan'}</span>.
                            Spotify’s Web API playback controls require a Premium account.
                        </p>

                        <div className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-400/[0.07] p-4 text-sm leading-6 text-[#e8dcc0]">
                            Upgrade to Premium to use this client. After upgrading, come back and refresh your account status.
                        </div>

                        <div className="mt-7 flex flex-wrap items-center gap-3">
                            <a
                                href="https://www.spotify.com/premium/"
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-full bg-[#1db954] px-6 py-3 text-sm font-semibold text-black transition hover:bg-[#1ed760]"
                            >
                                Get Spotify Premium
                            </a>
                            <button
                                type="button"
                                onClick={() => router.post('/spotify/refresh-account')}
                                className="rounded-full border border-white/12 px-6 py-3 text-sm font-medium text-[#e4ebe4] transition hover:bg-white/[0.06]"
                            >
                                I upgraded — refresh status
                            </button>
                            <button
                                type="button"
                                onClick={() => router.post('/logout')}
                                className="px-2 py-2 text-sm text-[#aab6ac] underline underline-offset-4 hover:text-[#e5efe7]"
                            >
                                Use a different Spotify account
                            </button>
                        </div>

                        <p className="mt-6 text-xs text-[#819086]">
                            We only check your plan from your own Spotify profile after you log in. No credentials are stored except your Spotify tokens for this app session.
                        </p>
                    </div>
                </div>
            </div>
        </>
    );
}
