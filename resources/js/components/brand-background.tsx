import { usePage } from '@inertiajs/react';

/**
 * Hintergrundbild der Installation.
 *
 * Liegt hinter dem Inhalt und nur auf den Seiten, die Externe zu sehen
 * bekommen: Anmeldung und Freigabe-Links. In der angemeldeten Oberfläche
 * bleibt es bewusst weg — dort stehen Tabellen und Dialoge, und der
 * Styleguide hält die Arbeitsfläche überwiegend hell und still.
 *
 * Über dem Bild liegt ein Schleier in der Hintergrundfarbe. Ohne ihn hinge
 * die Lesbarkeit der Karte davon ab, welches Bild jemand hochlädt.
 */
export default function BrandBackground() {
    const { app_background } = usePage().props as {
        app_background?: string | null;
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
            <div className="absolute inset-0 bg-background/70 backdrop-blur-[2px]" />
        </div>
    );
}
