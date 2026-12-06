import '../css/app.css';

import '@/bootstrap';
import { createInertiaApp } from '@inertiajs/react';
import { configureEcho } from '@laravel/echo-react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initializeTheme } from './hooks/use-appearance';
import i18n from './i18n';

/**
 * Verbindungsdaten aus den meta-Tags lesen, die der Server ausliefert.
 *
 * Bewusst nicht aus import.meta.env: Diese Werte landen beim Bauen fest im
 * Bundle, und das Image waere dann an eine Domain gebunden.
 */
function meta(name: string): string {
    return (
        document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)
            ?.content ?? ''
    );
}

const broadcastEnabled = meta('broadcast-enabled') === '1';

if (broadcastEnabled) {
    const scheme = meta('broadcast-scheme') || 'https';
    const port =
        Number(meta('broadcast-port')) || (scheme === 'https' ? 443 : 80);

    configureEcho({
        broadcaster: 'reverb',
        key: meta('broadcast-key'),
        wsHost: meta('broadcast-host'),
        wsPort: port,
        wssPort: port,
        forceTLS: scheme === 'https',
        enabledTransports: ['ws', 'wss'],
    });
}

let appName = import.meta.env.VITE_APP_NAME || 'Pondshare';

createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    resolve: (name) =>
        resolvePageComponent(
            `./pages/${name}.tsx`,
            import.meta.glob('./pages/**/*.tsx'),
        ),
    setup({ el, App, props }) {
        const root = createRoot(el);

        // Was der Server entschieden hat — Konto, sonst Browsersprache,
        // sonst die Vorgabe der Installation. Siehe SetLocale.
        const locale =
            (props.initialPage.props as any)?.locale ??
            (props.initialPage.props as any)?.auth?.user?.locale ??
            'en';

        const sharedAppName =
            (props.initialPage.props as any)?.app_name ??
            (props.initialPage.props as any)?.name;
        if (sharedAppName) {
            appName = sharedAppName as string;
        }

        (async () => {
            await i18n.changeLanguage(locale);

            root.render(
                <StrictMode>
                    <App {...props} />
                </StrictMode>,
            );
        })();
    },
    progress: {
        color: '#2F4A3A', // Moor
    },
});

// This will set light / dark mode on load...
initializeTheme();
