import { IconTile } from '@/components/icon-tile';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

/**
 * Metric card.
 *
 * The label on top with a quiet icon to its right, below it the number,
 * large and with tabular figures, optionally followed by an addition in
 * normal size ("of 9.77 TB"). At the bottom a line that puts the number
 * into context — as a sentence or as a status pill.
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
    /** Space between number and footer, for instance for a bar. */
    children?: ReactNode;
    footer?: ReactNode;
    className?: string;
    /** Own colours for the tile, for instance red for "infected". */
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
