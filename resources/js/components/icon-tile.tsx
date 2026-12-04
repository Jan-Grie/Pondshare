import AppLogoIcon from '@/components/app-logo-icon';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

/**
 * Das abgerundete Quadrat, das im App-Design vor jedem Pond, jeder
 * Kennzahl und jeder Aktivitaetszeile steht.
 *
 * "marke" ist die helle Markenflaeche mit dem Zeichen in der Primaerfarbe -
 * fuer alles, was zur Sache gehoert: Ponds, Ordner, Aktivitaeten.
 * "ruhig" ist die neutrale Flaeche fuer die kleinen Zeichen oben rechts in
 * den Kennzahlkarten, die nur begleiten und nichts betonen sollen.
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
 * Die Kachel, die im App-Design vor jedem Pond steht: das Bildzeichen auf
 * heller Markenflaeche. Immer das Pondshare-Zeichen, nie das Logo der
 * Installation - dieses Zeichen steht hier fuer "Pond", nicht fuer die Marke.
 *
 * "bare" laesst die Kachel weg und gibt nur das Zeichen zurueck, fuer die
 * Stellen, an denen schon eine Kachel drumherum ist.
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
