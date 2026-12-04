import { Head } from '@inertiajs/react';
import {
    CircleAlertIcon,
    PlugZap,
    ShieldAlertIcon,
    ShieldCheckIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { IconTile } from '@/components/icon-tile';
import { SettingsRow, SettingsSection } from '@/components/settings-section';
import { Badge } from '@/components/ui/badge';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { cn } from '@/lib/utils';
import { security } from '@/routes/profile';
import { type BreadcrumbItem } from '@/types';

type LaravelDateObject = {
    date: string;
    timezone_type: number;
    timezone: string;
};

interface ClamavInfo {
    engine_version: string;
    signature_version: number;
    signature_date: string | LaravelDateObject;
    signature_age_days: number;
}

interface Props {
    clamavEnabled: boolean;
    clamav?: ClamavInfo | null;
}

export default function SecuritySettings({ clamavEnabled, clamav }: Props) {
    const { t, i18n } = useTranslation('settings');

    const breadcrumbs: BreadcrumbItem[] = [
        {
            title: t('security.breadcrumb'),
            href: security().url,
        },
    ];

    const age = clamav?.signature_age_days ?? null;

    // "unknown" heisst hier nicht mehr "wir wissen es nicht", sondern
    // "clamd hat nicht geantwortet" — der Server fragt inzwischen selbst
    // nach, statt auf den Hintergrunddienst zu warten.
    const status =
        age === null
            ? 'unreachable'
            : age <= 3
              ? 'ok'
              : age <= 7
                ? 'warning'
                : 'critical';

    const StatusIcon =
        status === 'ok'
            ? ShieldCheckIcon
            : status === 'unreachable'
              ? PlugZap
              : ShieldAlertIcon;

    const statusKlasse = {
        ok: 'bg-erfolg-flaeche text-erfolg',
        warning: 'bg-warnung-flaeche text-warnung',
        critical: 'bg-fehler-flaeche text-fehler',
        unreachable: 'bg-muted text-muted-foreground',
    }[status];

    const pilleKlasse = {
        ok: 'ps-status-erfolg',
        warning: 'ps-status-warnung',
        critical: 'ps-status-fehler',
        unreachable: 'ps-status-neutral',
    }[status];

    const signaturDatum = (() => {
        const raw = clamav?.signature_date;

        if (!raw) return '—';

        const value = typeof raw === 'string' ? raw : raw.date;
        const d = new Date(value);

        return isNaN(d.getTime()) ? '—' : d.toLocaleString(i18n.language);
    })();

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('settings:security.page_title')} />

            <SettingsLayout>
                {!clamavEnabled ? (
                    <SettingsSection
                        title={t('settings:security.page_title')}
                        description={t('settings:security.page_description')}
                        bodyClassName="flex flex-row items-start gap-3 p-5"
                    >
                        <CircleAlertIcon className="mt-0.5 size-[18px] shrink-0 text-info" />
                        <div className="space-y-1">
                            <p className="text-body font-semibold text-foreground">
                                {t('settings:security.clamav_disabled_title')}
                            </p>
                            <p className="text-body text-muted-foreground">
                                {t(
                                    'settings:security.clamav_disabled_description',
                                )}
                            </p>
                        </div>
                    </SettingsSection>
                ) : (
                    <SettingsSection
                        title={t('settings:security.page_title')}
                        description={t('settings:security.page_description')}
                        bodyClassName="p-0"
                    >
                        <div className="flex flex-wrap items-center gap-4 border-b border-border p-5">
                            <IconTile
                                variant="ruhig"
                                className={cn(
                                    'size-11 [&>svg]:size-5',
                                    statusKlasse,
                                )}
                            >
                                <StatusIcon />
                            </IconTile>

                            <div className="min-w-0 flex-1">
                                <p className="text-h2 text-foreground">
                                    {t('settings:security.clamav_status_title')}
                                </p>
                                <p className="text-small text-muted-foreground">
                                    {status === 'unreachable'
                                        ? t(
                                              'settings:security.status_unreachable_hint',
                                          )
                                        : t(
                                              'settings:security.signature_age_days',
                                              { count: age ?? 0 },
                                          )}
                                </p>
                            </div>

                            <Badge className={cn(pilleKlasse, 'px-2.5 py-1')}>
                                {t(`settings:security.status_${status}`)}
                            </Badge>
                        </div>

                        <div className="px-5 py-2">
                            <SettingsRow
                                label={t('settings:security.engine_version')}
                            >
                                {clamav?.engine_version ?? '—'}
                            </SettingsRow>

                            <SettingsRow
                                label={t('settings:security.signature_version')}
                            >
                                <span className="ps-zahlen">
                                    {clamav?.signature_version ?? '—'}
                                </span>
                            </SettingsRow>

                            <SettingsRow
                                label={t('settings:security.signature_date')}
                            >
                                <span className="ps-zahlen">
                                    {signaturDatum}
                                </span>
                            </SettingsRow>
                        </div>
                    </SettingsSection>
                )}
            </SettingsLayout>
        </AppLayout>
    );
}
