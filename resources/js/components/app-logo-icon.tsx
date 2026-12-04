import { usePage } from '@inertiajs/react';
import { SVGAttributes, useId } from 'react';

import { cn } from '@/lib/utils';

/**
 * Das Bildzeichen nach der Konstruktion aus dem Styleguide.
 *
 * Raster 64 x 64, Eckradius Teich 17, Ufer 6,5 (bleibt rundum geschlossen),
 * Mittelpunkt 25/39, Tropfen Radius 6, Wellenringe Radius 15 und 27 bei
 * Staerke 5,5. Die Wellen werden auf die um das Ufer eingerueckte Teichform
 * beschnitten - so enden sie am Ufer.
 *
 * Es ist eine reine Silhouette: der Teich traegt die Farbe, das Wasser ist
 * ausgespart. Damit nimmt das Zeichen jeden Untergrund an und ist nie
 * mehrfarbig.
 */

const TEICH_RADIUS = 17;
const UFER = 6.5;
const MITTE = { x: 25, y: 39 };

const HAUPTFASSUNG = { tropfen: 6, ringe: [15, 27], staerke: 5.5 };
/** Ab 32 px: ein Ring statt zwei, kraeftigere Formen. */
const KLEINFASSUNG = { tropfen: 7, ringe: [18], staerke: 7 };

type Props = SVGAttributes<SVGElement> & {
    /** Kleinfassung erzwingen - sonst ab 32 px und darunter einsetzen. */
    klein?: boolean;
    /**
     * Immer das Pondshare-Zeichen, auch wenn ein eigenes Logo hinterlegt
     * ist. Gebraucht fuer die Zeile "Bereitgestellt mit Pondshare": Dort
     * stuende sonst das Logo der Installation und die Zeile liefe leer.
     */
    forceDefault?: boolean;
};

export default function AppLogoIcon({
    klein = false,
    forceDefault = false,
    className,
    ...props
}: Props) {
    const id = useId().replace(/:/g, '');
    const { app_logo, app_name } = usePage().props as {
        app_logo?: string;
        app_name?: string;
    };

    if (!forceDefault && app_logo && app_logo !== 'default') {
        return (
            <img
                src={app_logo}
                alt={app_name ?? 'App Logo'}
                className={cn('h-10 w-10 object-contain', className)}
            />
        );
    }

    const fassung = klein ? KLEINFASSUNG : HAUPTFASSUNG;

    return (
        <svg
            viewBox="0 0 64 64"
            fill="none"
            role="img"
            aria-label={app_name ?? 'Pondshare'}
            className={cn('text-[var(--ps-logo)]', className)}
            {...props}
        >
            <defs>
                <clipPath id={`${id}-ufer`}>
                    <rect
                        x={UFER}
                        y={UFER}
                        width={64 - 2 * UFER}
                        height={64 - 2 * UFER}
                        rx={TEICH_RADIUS - UFER}
                    />
                </clipPath>
                <mask
                    id={`${id}-maske`}
                    maskUnits="userSpaceOnUse"
                    x="0"
                    y="0"
                    width="64"
                    height="64"
                >
                    <rect
                        width="64"
                        height="64"
                        rx={TEICH_RADIUS}
                        fill="#fff"
                    />
                    <g clipPath={`url(#${id}-ufer)`}>
                        <circle
                            cx={MITTE.x}
                            cy={MITTE.y}
                            r={fassung.tropfen}
                            fill="#000"
                        />
                        {fassung.ringe.map((r) => (
                            <circle
                                key={r}
                                cx={MITTE.x}
                                cy={MITTE.y}
                                r={r}
                                fill="none"
                                stroke="#000"
                                strokeWidth={fassung.staerke}
                            />
                        ))}
                    </g>
                </mask>
            </defs>
            <rect
                width="64"
                height="64"
                rx={TEICH_RADIUS}
                fill="currentColor"
                mask={`url(#${id}-maske)`}
            />
        </svg>
    );
}
