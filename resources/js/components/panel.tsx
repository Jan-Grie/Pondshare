import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

/**
 * The large surfaces of the design: a card with a heading, a small icon
 * in front of it, a link to more on the right, then a line and the
 * content.
 */
export function Panel({
    title,
    icon,
    action,
    children,
    bodyClassName,
    className,
}: {
    title?: ReactNode;
    icon?: ReactNode;
    action?: ReactNode;
    children: ReactNode;
    bodyClassName?: string;
    className?: string;
}) {
    return (
        <Card className={cn('gap-0 overflow-hidden py-0', className)}>
            {(title || action) && (
                <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
                    <h2 className="flex min-w-0 items-center gap-2.5 text-h2 text-foreground">
                        {icon && (
                            <span className="text-muted-foreground [&>svg]:size-[18px]">
                                {icon}
                            </span>
                        )}
                        <span className="truncate">{title}</span>
                    </h2>

                    {action && <div className="shrink-0">{action}</div>}
                </div>
            )}

            <div className={cn('p-5', bodyClassName)}>{children}</div>
        </Card>
    );
}

export default Panel;
