import { usePage } from '@inertiajs/react';

/**
 * Hintergrundbild der Installation.
 *
 * Liegt hinter dem Inhalt und nur auf den Seiten, die Externe zu sehen
 * bekommen: Anmeldung und Freigabe-Links. In der angemeldeten Oberfläche
 * bleibt es bewusst weg — dort stehen Tabellen und Dialoge, und der
 * Styleguide hält die Arbeitsfläche überwiegend hell und still.
 *
 * Über dem Bild liegt auf Wunsch ein Schleier in der Hintergrundfarbe. Er
 * hält die Karte lesbar, unabhängig vom hochgeladenen Bild — nimmt einem
 * gestalteten Bild aber die Wirkung. Abschaltbar in den Einstellungen.
 */
export default function BrandBackground() {
    const { app_background, app_background_veil } = usePage().props as {
        app_background?: string | null;
        app_background_veil?: boolean;
    };

    if (!app_background) return null;

    return (
        // Negative Ebene, damit der Inhalt darüber liegt: Eine positionierte
        // Ebene auf z-0 zeichnet nach den nicht positionierten Geschwistern
        // und verdeckte damit die Karte. Dass die Ebene nicht hinter dem
        // Seitenhintergrund verschwindet, regelt app.css — dort werden html
        // und body durchsichtig, sobald ein Bild hinterlegt ist.
        <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
            <div
                className="absolute inset-0 bg-cover bg-center"
                style={{ backgroundImage: `url(${app_background})` }}
            />
            {app_background_veil !== false && (
                <div className="absolute inset-0 bg-background/70 backdrop-blur-[2px]" />
            )}
        </div>
    );
}
