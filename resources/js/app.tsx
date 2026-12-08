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
 * Reads the connection details from the meta tags the server delivers.
 *
 * Not from import.meta.env: those values are fixed into the bundle while
 * building, which would tie the image to one domain.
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

        // What the server decided — account, otherwise browser language,
        // otherwise the default of the installation. See SetLocale.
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
