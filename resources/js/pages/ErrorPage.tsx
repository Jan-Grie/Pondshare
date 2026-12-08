import AppLogoIcon from '@/components/app-logo-icon';
import BrandBackground from '@/components/brand-background';
import { IconTile } from '@/components/icon-tile';
import PoweredBy from '@/components/powered-by';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Construction,
    Home,
    SearchX,
    ServerCrash,
    ShieldAlert,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function ErrorPage({ status }: { status: number }) {
    const { t } = useTranslation();
    const statusKey = String(status);

    const title = t(`errors:${statusKey}.title`);
    const description = t(`errors:${statusKey}.description`);
    const Icon =
        {
            '404': SearchX,
            '403': ShieldAlert,
            '500': ServerCrash,
            '503': Construction,
        }[statusKey] || AlertTriangle;

    return (
        <>
            <Head title={title || 'Error'} />

            {/* The same frame as the share pages: a card on a muted
                surface, the mark above it. */}
            <div className="flex min-h-svh flex-col items-center justify-center gap-6 ps-outer-surface p-6 md:p-10">
                <BrandBackground />

                <Card className="w-full max-w-md">
                    <CardContent className="px-8 py-8">
                        <div className="flex flex-col items-center gap-4 text-center">
                            <AppLogoIcon className="size-14" />

                            <IconTile
                                variant="ruhig"
                                className="size-11 [&>svg]:size-5"
                            >
                                <Icon />
                            </IconTile>

                            <div className="space-y-2">
                                <p className="text-small ps-zahlen text-muted-foreground">
                                    {status}
                                </p>
                                <h1 className="text-h2 text-foreground">
                                    {title || 'Error'}
                                </h1>
                                <p className="text-body text-muted-foreground">
                                    {description}
                                </p>
                            </div>
                        </div>

                        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
                            <Button asChild size="lg">
                                <Link href="/">
                                    <Home className="size-4" />
                                    {t('common:actions.home')}
                                </Link>
                            </Button>

                            <Button
                                variant="outline"
                                size="lg"
                                onClick={() => window.history.back()}
                            >
                                <ArrowLeft className="size-4" />
                                {t('common:actions.back')}
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                <PoweredBy />
            </div>
        </>
    );
}
