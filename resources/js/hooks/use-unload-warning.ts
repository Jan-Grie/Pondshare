import { router } from '@inertiajs/react';
import * as React from 'react';

/**
 * Warnt beim Verlassen der Seite, solange etwas läuft.
 *
 * Gedacht für laufende Uploads: Der Server hält die Teildatei zwar 24
 * Stunden vor, aber der Browser vergisst beim Schliessen des Tabs das
 * `File`-Objekt — fortsetzen lässt sich die Übertragung danach nicht mehr.
 *
 * Deckt zwei verschiedene Wege ab, die Seite zu verlassen:
 *
 *   1. Tab schliessen, neu laden, externe Adresse — `beforeunload`
 *   2. Navigation innerhalb der Anwendung — Inertia tauscht nur die
 *      Komponente aus, `beforeunload` feuert dabei gar nicht
 *
 * Fall 2 ist im Alltag der häufigere: Ein Klick auf „Meine Ponds" während
 * des Uploads beendet ihn ebenso, nur ohne jede Rückfrage.
 */
export function useUnloadWarning(active: boolean, message?: string): void {
    // Über eine Ref, damit die Listener nicht bei jeder Änderung neu
    // registriert werden müssen.
    const activeRef = React.useRef(active);

    React.useEffect(() => {
        activeRef.current = active;
    }, [active]);

    // --- Tab schliessen, neu laden, externe Adresse ---
    React.useEffect(() => {
        if (!active) return;

        const handler = (event: BeforeUnloadEvent) => {
            event.preventDefault();

            // Für Browser vor Chrome/Edge 119, die preventDefault allein
            // ignorieren. Entscheidend ist ein Wert, der NICHT der leere
            // String ist — den wertet die Spezifikation als „nicht
            // nachfragen". Der Text selbst wird von keinem Browser mehr
            // angezeigt.
            event.returnValue = true;

            // Bewusst kein return: Was der Handler zurückgibt, schreibt der
            // Browser erneut in returnValue und würde das Obige wieder
            // aufheben.
        };

        window.addEventListener('beforeunload', handler);

        return () => window.removeEventListener('beforeunload', handler);
    }, [active]);

    // --- Navigation innerhalb der Anwendung ---
    React.useEffect(() => {
        const stop = router.on('before', (event) => {
            if (!activeRef.current) return;

            const confirmed = window.confirm(
                message ??
                    'Es läuft noch ein Upload. Wenn du die Seite verlässt, geht er verloren.',
            );

            if (!confirmed) {
                // false bricht den Inertia-Besuch ab.
                event.preventDefault();
            }
        });

        return () => stop();
    }, [message]);
}
