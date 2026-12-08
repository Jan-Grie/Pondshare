import { usePage } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';

import AppLogoIcon from './app-logo-icon';

/**
 * The "shared securely with Pondshare" line below the public pages.
 *
 * Always there, even when the installation carries a brand of its own.
 * Whoever arrives through a share link has no account and no context — the
 * line tells them what the files are provided with and that the access is
 * secured.
 *
 * Deliberately without a way to switch it off.
 */
export default function PoweredBy({ className = '' }: { className?: string }) {
    const { app_background } = usePage().props as {
        app_background?: string | null;
    };
    const { t } = useTranslation('public');

    // On a background image the line gets a surface of its own. Without it
    // its readability would depend on what the image shows underneath, and
    // with the veil switched off it would disappear entirely.
    const aufBild = Boolean(app_background);

    return (
        <p
            className={`flex items-center justify-center gap-1.5 text-center text-small text-muted-foreground ${
                aufBild
                    ? 'rounded-full bg-background/85 px-3 py-1.5 backdrop-blur-sm'
                    : ''
            } ${className}`}
        >
            {/* The mark in the text colour, not in the brand colour of the
                installation: it belongs to this line, not to the header. */}
            <AppLogoIcon
                klein
                forceDefault
                className="size-3.5 text-current opacity-70"
            />
            {t('powered_by')}
        </p>
    );
}
