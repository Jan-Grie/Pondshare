import AppLogoIcon from '@/components/app-logo-icon';
import BrandBackground from '@/components/brand-background';
import PoweredBy from '@/components/powered-by';
import { Card, CardContent } from '@/components/ui/card';
import { home } from '@/routes';
import { Link } from '@inertiajs/react';
import { type PropsWithChildren } from 'react';

export default function AuthCardLayout({
    children,
    title,
    description,
}: PropsWithChildren<{
    name?: string;
    title?: string;
    description?: string;
}>) {
    // Light: a muted surface with a white card on top.
    // Dark: a dark background, the card takes the deeper tone.
    //
    // Mark, title and sentence centred in the card, the form below. The
    // submit button is sized here once instead of repeating the class in
    // every sign-in form.
    return (
        <div className="flex min-h-svh flex-col items-center justify-center gap-6 ps-outer-surface p-6 md:p-10">
            <BrandBackground />

            <Card className="w-full max-w-md">
                <CardContent className="px-8 py-8 [&_button[type=submit]]:h-10">
                    <div className="flex flex-col items-center gap-4 text-center">
                        <Link href={home()} aria-label={title}>
                            <AppLogoIcon className="size-14" />
                        </Link>

                        <div className="space-y-2">
                            <h1 className="text-h2 text-foreground">{title}</h1>
                            {description && (
                                <p className="text-body text-muted-foreground">
                                    {description}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="mt-6">{children}</div>
                </CardContent>
            </Card>

            <PoweredBy />
        </div>
    );
}
