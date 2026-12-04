import { IconTile } from '@/components/icon-tile';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

/**
 * Kennzahlkarte aus dem App-Design.
 *
 * Oben die Beschriftung und rechts davon ein ruhiges Zeichen, darunter die
 * Zahl gross und mit Tabellenziffern, dahinter optional ein Zusatz in
 * normaler Groesse ("von 9,77 TB"). Ganz unten eine Zeile, die die Zahl
 * einordnet - als Satz oder als Statuspille.
 */
export function StatCard({
    label,
    icon,
    value,
    suffix,
    children,
    footer,
    className,
    iconClassName,
}: {
    label: ReactNode;
    icon?: ReactNode;
    value: ReactNode;
    suffix?: ReactNode;
    /** Platz zwischen Zahl und Fusszeile, etwa fuer einen Balken. */
    children?: ReactNode;
    footer?: ReactNode;
    className?: string;
    /** Eigene Farben fuer die Kachel, etwa Rot bei "Infiziert". */
    iconClassName?: string;
}) {
    return (
        <Card className={cn('gap-0 p-5', className)}>
            <div className="flex items-start justify-between gap-3">
                <span className="text-small text-muted-foreground">
                    {label}
                </span>

                {icon && (
                    <IconTile
                        variant="ruhig"
                        className={cn('size-8 [&>svg]:size-4', iconClassName)}
                    >
                        {icon}
                    </IconTile>
                )}
            </div>

            <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-h1 ps-zahlen text-foreground">
                    {value}
                </span>

                {suffix && (
                    <span className="text-body text-muted-foreground">
                        {suffix}
                    </span>
                )}
            </div>

            {children}

            {footer && (
                <div className="mt-3 text-small text-muted-foreground">
                    {footer}
                </div>
            )}
        </Card>
    );
}

export default StatCard;
