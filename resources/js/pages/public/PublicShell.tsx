import AppLogoIcon from '@/components/app-logo-icon';
import BrandBackground from '@/components/brand-background';
import PoweredBy from '@/components/powered-by';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

/**
 * Der Rahmen der aeusseren Seiten nach Seite 09 des App-Designs: eine Karte
 * auf Nebel, das Bildzeichen darueber, Titel und Satz mittig, darunter der
 * Inhalt. Ganz unten die Zeile "Sicher geteilt mit Pondshare".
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
