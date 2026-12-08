import { getFileIconPath } from '@/lib/getIconPath';
import { cn } from '@/lib/utils';
import { useEffect, useState } from 'react';

/**
 * File icon in the primary colour.
 *
 * The shipped SVGs under /icons bring a colour of their own per file type
 * — HTML green, XML blue, PDF red and so on. The design knows one brand
 * colour, and an installation may change it. The SVG is therefore inlined
 * instead of put into an <img>: only then do the document variables apply.
 * While inlining, the fixed hex values are replaced by --ps-icon-*, which
 * are mixed from --ps-primary.
 */
const FARBEN: Record<string, string> = {
    // Sheet, dog-ear and its shadow
    '#E2E5E7': 'var(--ps-icon-paper)',
    '#B0B7BD': 'var(--ps-icon-fold)',
    '#CAD1D8': 'var(--ps-icon-fold-shadow)',
    // The band with the abbreviation — a different colour per file type
    '#84BD5A': 'var(--ps-icon-band)',
    '#50BEE8': 'var(--ps-icon-band)',
    '#576D7E': 'var(--ps-icon-band)',
    '#F15642': 'var(--ps-icon-band)',
    '#F7B84E': 'var(--ps-icon-band)',
    '#A066AA': 'var(--ps-icon-band)',
    // The letters on the band
    '#FFFFFF': 'var(--ps-icon-letter)',
};

/** Icons stay in memory once loaded — a file list often shows the same
 *  file type many times over. */
const speicher = new Map<string, Promise<string>>();

function einfaerben(quelltext: string): string {
    let svg = quelltext;

    for (const [hex, variable] of Object.entries(FARBEN)) {
        svg = svg.replace(new RegExp(`fill:${hex}`, 'gi'), `fill:${variable}`);
    }

    // The templates are 800 px. The size comes from the surrounding tile
    // here, so the fixed measurements go out.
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
