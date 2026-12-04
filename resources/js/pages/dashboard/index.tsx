import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { SectionCards, type DashboardStats } from '@/pages/dashboard/card-list';
import NewPondDialog from '@/pages/ponds/NewPondDialog';
import { type BreadcrumbItem } from '@/types';
import { Head, usePage } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { dashboard } from '@/routes';
import { AlertTriangle, Plus } from 'lucide-react';

/**
 * Die Begruessung richtet sich nach der Uhrzeit des Geraets - so wie das
 * App-Design sie zeigt ("Guten Morgen, Jan").
 */
function tageszeit(): 'morning' | 'day' | 'evening' {
    const stunde = new Date().getHours();

    if (stunde < 11) return 'morning';
    if (stunde < 18) return 'day';

    return 'evening';
}

export default function Dashboard() {
    const { t } = useTranslation();
    const page = usePage();

    const props = page.props as any as DashboardStats;
    const user = (page.props as any).auth?.user;

    const { usedPercentage, showWarning } = props;

    const breadcrumbs: BreadcrumbItem[] = [
        {
            title: t('dashboard:title'),
            href: dashboard().url,
        },
    ];

    const storageKey =
        Math.ceil(usedPercentage) >= 90
            ? 'common:storage_full'
            : 'common:storage_almost_full';
    const almost = Math.ceil(usedPercentage) >= 90 ? '' : t('common:almost');
    const percent = Math.ceil(usedPercentage);

    // Nur der Rufname, wie im App-Design.
    const vorname = (user?.name ?? '').trim().split(/\s+/)[0] ?? '';

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('dashboard:title')} />

            <PageHeader
                title={t(`dashboard:greeting.${tageszeit()}`, {
                    name: vorname,
                })}
                description={t('dashboard:greeting_subtitle')}
                actions={
                    <NewPondDialog
                        trigger={
                            <Button size="lg">
                                <Plus className="size-4" />
                                {t('ponds:create_short')}
                            </Button>
                        }
                    />
                }
            />

            {showWarning && (
                <Alert
                    variant={
                        Math.ceil(usedPercentage) >= 90
                            ? 'destructive'
                            : undefined
                    }
                    className={
                        Math.ceil(usedPercentage) >= 90
                            ? 'border-fehler/50 text-fehler [&>svg]:text-fehler'
                            : 'border-warnung/50 text-warnung [&>svg]:text-warnung'
                    }
                >
                    <AlertTriangle />
                    <AlertTitle>{t(storageKey)}</AlertTitle>
                    <AlertDescription
                        className={
                            Math.ceil(usedPercentage) >= 90
                                ? 'text-fehler'
                                : 'text-warnung'
                        }
                    >
                        <p>{t('storage_warning', { almost, percent })}</p>
                    </AlertDescription>
                </Alert>
            )}

            <SectionCards {...props} />
        </AppLayout>
    );
}
