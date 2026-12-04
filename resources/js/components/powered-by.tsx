import { usePage } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';

import AppLogoIcon from './app-logo-icon';

/**
 * Nennt Pondshare auf den öffentlichen Seiten.
 *
 * Erscheint nur, wenn die Installation eine fremde Marke trägt — sonst
 * stünde zweimal dasselbe auf der Seite. Wer über einen Freigabe-Link
 * kommt, sieht sonst ausschliesslich das Logo der Agentur und erführe nie,
 * womit die Dateien eigentlich bereitgestellt werden.
 *
 * Bewusst ohne Abschaltmöglichkeit.
 */
export default function PoweredBy({ className = '' }: { className?: string }) {
    const { white_labelled } = usePage().props as { white_labelled?: boolean };
    const { t } = useTranslation('public');

    if (!white_labelled) return null;

    return (
        <p
            className={`flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground ${className}`}
        >
            {/* Das Bildzeichen in der Textfarbe, nicht in der Markenfarbe der
                Installation: Es gehört zu dieser Zeile, nicht zum Kopf. */}
            <AppLogoIcon
                klein
                forceDefault
                className="size-3.5 text-current opacity-70"
            />
            {t('powered_by')}
        </p>
    );
}
