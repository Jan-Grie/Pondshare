import { getFileIconPath } from '@/lib/getIconPath';
import { cn } from '@/lib/utils';
import { useEffect, useState } from 'react';

/**
 * Dateisymbol in der Primaerfarbe.
 *
 * Die mitgelieferten SVGs unter /icons bringen je Dateiart eine eigene
 * Buntfarbe mit - HTML gruen, XML blau, PDF rot und so fort. Das App-Design
 * kennt aber nur eine Markenfarbe, und eine Installation darf die aendern.
 * Deshalb wird das SVG hier eingebettet statt in ein <img> gehaengt: nur so
 * greifen die Variablen des Dokuments. Beim Einbetten werden die festen
 * Hexwerte durch --ps-icon-* ersetzt, die ihrerseits aus --ps-primary
 * gemischt sind.
 */
const FARBEN: Record<string, string> = {
    // Blatt, Eselsohr und dessen Schatten
    '#E2E5E7': 'var(--ps-icon-paper)',
    '#B0B7BD': 'var(--ps-icon-fold)',
    '#CAD1D8': 'var(--ps-icon-fold-shadow)',
    // Das Band mit dem Kuerzel - je Dateiart eine andere Buntfarbe
    '#84BD5A': 'var(--ps-icon-band)',
    '#50BEE8': 'var(--ps-icon-band)',
    '#576D7E': 'var(--ps-icon-band)',
    '#F15642': 'var(--ps-icon-band)',
    '#F7B84E': 'var(--ps-icon-band)',
    '#A066AA': 'var(--ps-icon-band)',
    // Die Buchstaben auf dem Band
    '#FFFFFF': 'var(--ps-icon-letter)',
};

/** Einmal geladene Symbole bleiben im Speicher - die Dateiliste zeigt
 *  dieselbe Dateiart gern hundertfach. */
const speicher = new Map<string, Promise<string>>();

function einfaerben(quelltext: string): string {
    let svg = quelltext;

    for (const [hex, variable] of Object.entries(FARBEN)) {
        svg = svg.replace(new RegExp(`fill:${hex}`, 'gi'), `fill:${variable}`);
    }

    // Die Vorlagen stehen auf 800 px. Die Groesse kommt hier aus der
    // umgebenden Kachel, deshalb fliegen die festen Masse raus.
    svg = svg.replace(/\s(width|height)="[^"]*"/g, '');

    return svg;
}

function laden(pfad: string): Promise<string> {
    let vorhanden = speicher.get(pfad);

    if (!vorhanden) {
        vorhanden = fetch(pfad)
            .then((antwort) => (antwort.ok ? antwort.text() : ''))
            .then(einfaerben)
            .catch(() => '');

        speicher.set(pfad, vorhanden);
    }

    return vorhanden;
}

export function FileIcon({
    extension,
    className,
}: {
    extension?: string | null;
    className?: string;
}) {
    const pfad = getFileIconPath(extension ?? '');
    const [svg, setSvg] = useState('');

    useEffect(() => {
        let aktuell = true;

        laden(pfad).then((inhalt) => {
            if (aktuell) {
                setSvg(inhalt);
            }
        });

        return () => {
            aktuell = false;
        };
    }, [pfad]);

    return (
        <span
            aria-hidden="true"
            className={cn('ps-dateisymbol size-8', className)}
            dangerouslySetInnerHTML={{ __html: svg }}
        />
    );
}

export default FileIcon;
