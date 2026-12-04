import { usePage } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';

import AppLogoIcon from './app-logo-icon';

/**
 * Die Zeile "Sicher geteilt mit Pondshare" unter den öffentlichen Seiten.
 *
 * Steht immer da, auch wenn die Installation eine eigene Marke trägt. Wer
 * über einen Freigabe-Link kommt, hat kein Konto und keinen Kontext — die
 * Zeile sagt ihm, womit die Dateien bereitgestellt werden und dass der
 * Zugang abgesichert ist.
 *
 * Bewusst ohne Abschaltmöglichkeit.
 */
export default function PoweredBy({ className = '' }: { className?: string }) {
    const { app_background } = usePage().props as {
        app_background?: string | null;
    };
    const { t } = useTranslation('public');

    // Auf einem Hintergrundbild bekommt die Zeile einen eigenen Untergrund.
    // Ohne ihn hinge ihre Lesbarkeit davon ab, was im Bild gerade darunter
    // liegt — und bei abgeschaltetem Schleier verschwände sie ganz.
    const aufBild = Boolean(app_background);

    return (
        <p
            className={`flex items-center justify-center gap-1.5 text-center text-small text-muted-foreground ${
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
