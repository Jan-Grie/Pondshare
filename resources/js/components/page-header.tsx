import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

/**
 * Page header: title as an H1, below it a sentence explaining what the
 * page shows, and the actions of the page to its right. On narrow screens
 * the actions move below the text.
 */
export function PageHeader({
    title,
    description,
    actions,
    className,
}: {
    title: ReactNode;
    description?: ReactNode;
    actions?: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn(
                'flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between',
                className,
            )}
        >
            <div className="min-w-0 space-y-1">
                <h1 className="text-h1 text-foreground">{title}</h1>

                {description && (
                    <p className="text-body text-muted-foreground">
                        {description}
                    </p>
                )}
            </div>

            {actions && (
                <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    {actions}
                </div>
            )}
        </div>
    );
}

export default PageHeader;
