import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

declare global {
    interface Window {
        Pusher: typeof Pusher;
        Echo: any;
    }
}

function getXsrfToken(): string {
    if (typeof document === 'undefined') return '';
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

export function makeEcho() {
    if (typeof window === 'undefined') return null;

    (window as any).Pusher = Pusher;

    const key = import.meta.env.VITE_REVERB_APP_KEY as string | undefined;
    if (!key) return null;

    const configuredHost = (import.meta.env.VITE_REVERB_HOST as string | undefined) ?? '';
    const configuredScheme = (import.meta.env.VITE_REVERB_SCHEME as string | undefined) ?? window.location.protocol.replace(':', '');
    const configuredPort = Number(import.meta.env.VITE_REVERB_PORT ?? (configuredScheme === 'https' ? 443 : 8080));

    // Avoid noisy failed WS attempts when running behind a single ngrok tunnel without a public Reverb endpoint.
    const isLocalConfigured = !configuredHost || configuredHost === 'localhost' || configuredHost === '127.0.0.1';
    const pageIsPublic = !['localhost', '127.0.0.1'].includes(window.location.hostname);
    if (isLocalConfigured && pageIsPublic) {
        return null;
    }

    const scheme = configuredScheme;
    const host = isLocalConfigured ? window.location.hostname : configuredHost;
    const port = configuredPort;

    return new Echo({
        broadcaster: 'reverb',
        key,
        wsHost: host,
        wsPort: port,
        wssPort: port,
        forceTLS: scheme === 'https',
        enabledTransports: ['ws', 'wss'],
        authEndpoint: '/broadcasting/auth',
        auth: {
            headers: {
                'X-XSRF-TOKEN': getXsrfToken(),
                'X-Requested-With': 'XMLHttpRequest',
            },
        },
    });
}
