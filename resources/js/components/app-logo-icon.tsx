import { usePage } from '@inertiajs/react';
import { SVGAttributes, useId } from 'react';

import { cn } from '@/lib/utils';

/**
 * The mark, built as described in the style guide.
 *
 * Grid 64 x 64, corner radius pond 17, shore 6.5 (stays closed all round),
 * centre 25/39, drop radius 6, wave rings radius 15 and 27 at width 5.5.
 * The waves are clipped to the pond shape inset by the shore, so they end
 * at the shore.
 *
 * It is a pure silhouette: the pond carries the colour, the water is cut
 * out. The mark therefore takes on any background and is never
 * multicoloured.
 */

const TEICH_RADIUS = 17;
const UFER = 6.5;
const MITTE = { x: 25, y: 39 };

const HAUPTFASSUNG = { tropfen: 6, ringe: [15, 27], staerke: 5.5 };
/** From 32 px down: one ring instead of two, stronger shapes. */
const KLEINFASSUNG = { tropfen: 7, ringe: [18], staerke: 7 };

type Props = SVGAttributes<SVGElement> & {
    /** Forces the small variant — otherwise used at 32 px and below. */
    klein?: boolean;
    /**
     * Always the Pondshare mark, even with a custom logo in place. Needed
     * for the "provided with Pondshare" line, which would otherwise carry
     * the logo of the installation and say nothing.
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
