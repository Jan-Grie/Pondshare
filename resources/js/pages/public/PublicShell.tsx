import AppLogoIcon from '@/components/app-logo-icon';
import BrandBackground from '@/components/brand-background';
import PoweredBy from '@/components/powered-by';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

/**
 * The frame of the outer pages: a card on a muted surface, the mark above
 * it, title and sentence centred, the content below. At the very bottom
 * the "shared securely with Pondshare" line.
 */
export function PublicShell({
    title,
    description,
    children,
    className,
}: {
    title: ReactNode;
    description?: ReactNode;
    children?: ReactNode;
    className?: string;
}) {
    return (
        <div className="flex min-h-svh flex-col items-center justify-center gap-6 ps-outer-surface p-6 md:p-10">
            <BrandBackground />

            <Card className={cn('w-full max-w-md', className)}>
                <CardContent className="px-8 py-8">
                    <div className="flex flex-col items-center gap-4 text-center">
                        <AppLogoIcon className="size-14" />

                        <div className="space-y-2">
                            <h1 className="text-h2 text-foreground">{title}</h1>
                            {description && (
                                <p className="text-body text-muted-foreground">
                                    {description}
                                </p>
                            )}
                        </div>
                    </div>

                    {children}
                </CardContent>
            </Card>

            <PoweredBy />
        </div>
    );
}

export default PublicShell;
