import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

/**
 * One section of the settings: heading above, content in a card, like
 * everywhere else in the application.
 */
export function SettingsSection({
    title,
    description,
    actions,
    children,
    className,
    bodyClassName,
}: {
    title: ReactNode;
    description?: ReactNode;
    /** Sits right of the heading, for instance "create user". */
    actions?: ReactNode;
    children: ReactNode;
    className?: string;
    bodyClassName?: string;
}) {
    return (
        <section className={cn('space-y-4', className)}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                    <h2 className="text-h2 text-foreground">{title}</h2>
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

            <Card className={cn('p-5', bodyClassName)}>{children}</Card>
        </section>
    );
}

/**
 * A "label — value" row inside a card, as the security overview and the
 * system management need it.
 */
export function SettingsRow({
    label,
    children,
}: {
    label: ReactNode;
    children: ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-border py-3 first:pt-0 last:border-0 last:pb-0">
            <span className="text-body text-muted-foreground">{label}</span>
            <span className="text-body font-medium text-foreground">
                {children}
            </span>
        </div>
    );
}

export default SettingsSection;
