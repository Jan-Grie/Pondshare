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
    const { white_labelled, app_background } = usePage().props as {
        white_labelled?: boolean;
        app_background?: string | null;
    };
    const { t } = useTranslation('public');

    if (!white_labelled) return null;

    // Auf einem Hintergrundbild bekommt die Zeile einen eigenen Untergrund.
    // Ohne ihn hinge ihre Lesbarkeit davon ab, was im Bild gerade darunter
    // liegt — und bei abgeschaltetem Schleier verschwände sie ganz.
    const aufBild = Boolean(app_background);

    return (
        <p
            className={`flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground ${
                aufBild
                    ? 'rounded-full bg-background/85 px-3 py-1.5 backdrop-blur-sm'
                    : ''
            } ${className}`}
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
