import AppLayout from '@/layouts/app-layout';
import { SectionCards, type DashboardStats } from '@/pages/dashboard/card-list';
import { type BreadcrumbItem } from '@/types';
import { Head, usePage } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { dashboard } from '@/routes';
import { AlertTriangle } from 'lucide-react';

export default function Dashboard() {
    const { t } = useTranslation();
    const page = usePage();

    const props = page.props as any as DashboardStats;

    const {
        totalPonds,
        totalFiles,
        usedBytes,
        maxBytes,
        remainingBytes,
        expiringLinksCount,
        expiringLinks,
        activeUploadLinksCount,
        expiringUploadLinksCount,
        recentActivities,
        usedPercentage,
        showWarning,
    } = props;

    const breaccrumbs: BreadcrumbItem[] = [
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

    return (
        <AppLayout breadcrumbs={breaccrumbs}>
            <Head title={t('dashboard:title')} />
            <div className="flex flex-1 flex-col gap-4 p-4">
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

                <SectionCards
                    totalPonds={totalPonds}
                    totalFiles={totalFiles}
                    usedBytes={usedBytes}
                    remainingBytes={remainingBytes}
                    expiringLinksCount={expiringLinksCount}
                    expiringLinks={expiringLinks}
                    activeUploadLinksCount={activeUploadLinksCount}
                    expiringUploadLinksCount={expiringUploadLinksCount}
                    recentActivities={recentActivities}
                    maxBytes={maxBytes}
                    usedPercentage={usedPercentage}
                />
            </div>
        </AppLayout>
    );
}
