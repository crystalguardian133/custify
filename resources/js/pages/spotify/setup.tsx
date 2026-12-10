import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import type { SharedProps } from '@/types';

type SetupProps = SharedProps & {
    configured: boolean;
    clientId: string;
    redirectUri: string;
    defaultRedirectUri: string;
};

export default function SpotifySetup() {
    const { configured, clientId, redirectUri, defaultRedirectUri, flash } = usePage<SetupProps>().props;
    const form = useForm({
        client_id: clientId,
        redirect_uri: redirectUri,
    });
    const [copied, setCopied] = useState(false);

    const copyRedirectUri = async () => {
        try {
            await navigator.clipboard.writeText(redirectUri);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
        } catch {
            setCopied(false);
        }
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/spotify/setup');
    };

    return (
        <>
            <Head title="Spotify setup" />
            <div className="min-h-screen bg-[#0b0d10] px-6 py-10 text-[#f2f4f1]">
                <div className="mx-auto w-full max-w-2xl">
                    <Link href="/" className="text-sm text-[#9fb0a2] underline underline-offset-4 hover:text-[#d7e6da]">
                        ← Back
                    </Link>

                    <div className="mt-6 rounded-3xl border border-white/10 bg-white/[0.04] p-7 shadow-[0_20px_80px_rgba(0,0,0,0.35)]">
                        <p className="text-xs tracking-[0.16em] text-[#8fa096] uppercase">One-time setup</p>
                        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#f5f7f4]">Enable Spotify login</h1>
                        <p className="mt-3 text-sm leading-6 text-[#aab6ac]">
                            Spotify requires each app to have its own Client ID. Paste yours once and the app will remember it.
                            No client secret is needed (PKCE). After this, you just log in with Spotify.
                        </p>

                        {flash?.error && (
                            <div className="mt-5 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                                {flash.error}
                            </div>
                        )}
                        {flash?.success && (
                            <div className="mt-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
                                {flash.success}
                            </div>
                        )}

                        <div className="mt-6 rounded-2xl border border-[#1db954]/20 bg-[#1db954]/[0.06] p-4">
                            <p className="text-sm font-medium text-[#dff5e7]">Do this once</p>
                            <ol className="mt-2 space-y-2 text-sm leading-6 text-[#b7c7ba]">
                                <li>
                                    1. Open the{' '}
                                    <a
                                        href="https://developer.spotify.com/dashboard"
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-[#8fe0ab] underline underline-offset-4"
                                    >
                                        Spotify Developer Dashboard
                                    </a>{' '}
                                    and create an app.
                                </li>
                                <li>
                                    2. Add this Redirect URI in the app settings (must match exactly):
                                    <div className="mt-2 flex items-center gap-2 rounded-xl bg-black/25 px-3 py-2">
                                        <code className="min-w-0 flex-1 break-all text-[#e3eee5]">{redirectUri}</code>
                                        <button
                                            type="button"
                                            onClick={() => void copyRedirectUri()}
                                            className="shrink-0 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-[#d7e3d9] hover:bg-white/[0.06]"
                                        >
                                            {copied ? 'Copied' : 'Copy'}
                                        </button>
                                    </div>
                                    <p className="mt-2 text-xs text-[#93a297]">
                                        Use the exact value above (same host/port, no extra slash). For ngrok, use your https ngrok URL.
                                    </p>
                                </li>
                                <li>3. Copy the app’s <span className="text-[#eef5ef]">Client ID</span> (from Basic Information / app settings) and paste it below. Do <span className="text-[#eef5ef]">not</span> use the Client Secret.</li>
                            </ol>
                        </div>

                        <form onSubmit={submit} className="mt-6 space-y-4">
                            <div>
                                <label htmlFor="client_id" className="block text-sm font-medium text-[#e6ece6]">
                                    Spotify Client ID
                                </label>
                                <input
                                    id="client_id"
                                    name="client_id"
                                    type="text"
                                    value={form.data.client_id}
                                    onChange={(e) => form.setData('client_id', e.target.value)}
                                    placeholder="Paste your Spotify Client ID"
                                    className="mt-2 w-full rounded-xl border border-white/12 bg-black/20 px-4 py-3 text-sm text-[#f2f5f2] outline-none ring-0 placeholder:text-[#748178] focus:border-[#1db954]/60"
                                    autoComplete="off"
                                    required
                                />
                                {form.errors.client_id && <p className="mt-2 text-sm text-red-300">{form.errors.client_id}</p>}
                            </div>

                            <div>
                                <label htmlFor="redirect_uri" className="block text-sm font-medium text-[#e6ece6]">
                                    Redirect URI (use your ngrok https URL)
                                </label>
                                <input
                                    id="redirect_uri"
                                    name="redirect_uri"
                                    type="url"
                                    value={form.data.redirect_uri}
                                    onChange={(e) => form.setData('redirect_uri', e.target.value)}
                                    placeholder={defaultRedirectUri}
                                    className="mt-2 w-full rounded-xl border border-white/12 bg-black/20 px-4 py-3 text-sm text-[#f2f5f2] outline-none ring-0 placeholder:text-[#748178] focus:border-[#1db954]/60"
                                    autoComplete="off"
                                />
                                {form.errors.redirect_uri && <p className="mt-2 text-sm text-red-300">{form.errors.redirect_uri}</p>}
                                <p className="mt-2 text-xs text-[#93a297]">
                                    This must be the same URL you register in Spotify. Example: <code className="rounded bg-black/20 px-1 py-0.5 text-[#dceadf]">https://your-ngrok.ngrok-free.app/auth/spotify/callback</code>
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                <button
                                    type="submit"
                                    disabled={form.processing}
                                    className="rounded-full bg-[#1db954] px-6 py-3 text-sm font-semibold text-black transition hover:bg-[#1ed760] disabled:opacity-60"
                                >
                                    {form.processing ? 'Saving...' : configured ? 'Save and continue' : 'Save & continue to Spotify login'}
                                </button>
                                {configured && (
                                    <a href="/login" className="text-sm text-[#b9c8bc] underline underline-offset-4 hover:text-[#e5efe7]">
                                        Already configured? Log in with Spotify
                                    </a>
                                )}
                            </div>
                        </form>

                        <p className="mt-6 text-xs leading-5 text-[#819086]">
                            This is the only manual step Spotify allows for third-party apps. The Client ID is not a secret; it only identifies this app to Spotify.
                        </p>
                    </div>
                </div>
            </div>
        </>
    );
}
