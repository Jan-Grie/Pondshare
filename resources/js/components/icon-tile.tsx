import AppLogoIcon from '@/components/app-logo-icon';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

/**
 * The rounded square that stands in front of every pond, every metric and
 * every activity row.
 *
 * "marke" is the light brand surface with the mark in the primary colour,
 * for everything that belongs to the subject: ponds, folders, activities.
 * "ruhig" is the neutral surface for the small icons in the metric cards,
 * which only accompany and should not emphasise anything.
 */
export function IconTile({
    children,
    variant = 'marke',
    className,
}: {
    children: ReactNode;
    variant?: 'marke' | 'ruhig';
    className?: string;
}) {
    return (
        <span
            className={cn(
                'inline-flex flex-none items-center justify-center rounded-md',
                variant === 'marke'
                    ? 'ps-kachel'
                    : 'bg-muted text-muted-foreground',
                'size-9 [&>svg]:size-[18px]',
                className,
            )}
        >
            {children}
        </span>
    );
}

/**
 * The tile that stands in front of every pond: the mark on a light brand
 * surface. Always the Pondshare mark, never the logo of the installation —
 * here the mark stands for "pond", not for the brand.
 *
 * "bare" leaves the tile out and returns the mark alone, for places that
 * already have a tile around them.
 */
export function PondTile({
    bare = false,
    className,
}: {
    bare?: boolean;
    className?: string;
}) {
    const zeichen = (
        <AppLogoIcon
            forceDefault
            klein
            className={cn('text-current', bare && className)}
        />
    );

    if (bare) {
        return zeichen;
    }

    return (
        <IconTile className={cn('[&>svg]:size-[18px]', className)}>
            {zeichen}
        </IconTile>
    );
}

export default IconTile;
