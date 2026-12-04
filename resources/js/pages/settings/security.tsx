import { Head, Link, router } from '@inertiajs/react';
import {
    CircleAlertIcon,
    PlugZap,
    RefreshCw,
    ShieldAlertIcon,
    ShieldCheckIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { IconTile } from '@/components/icon-tile';
import { SettingsRow, SettingsSection } from '@/components/settings-section';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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

interface Tally {
    total: number;
    clean: number;
    infected: number;
    failed: number;
    pending: number;
    skipped: number;
}

interface Props {
    clamavEnabled: boolean;
    clamav?: ClamavInfo | null;
    socket?: string | null;
    tally: Tally;
}

export default function SecuritySettings({
    clamavEnabled,
    clamav,
    socket,
    tally,
}: Props) {
    const { t, i18n } = useTranslation('settings');
    const [fragtNach, setFragtNach] = useState(false);

    const breadcrumbs: BreadcrumbItem[] = [
        {
            title: t('security.breadcrumb'),
            href: security().url,
        },
    ];

    const age = clamav?.signature_age_days ?? null;

    // "unreachable" heisst: clamd hat nicht geantwortet — der Server fragt
    // inzwischen selbst nach, statt auf den Hintergrunddienst zu warten.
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

    const neuAbfragen = () =>
        router.post(
            '/settings/security/refresh',
            {},
            {
                preserveScroll: true,
                onStart: () => setFragtNach(true),
                onFinish: () => setFragtNach(false),
            },
        );

    if (!clamavEnabled) {
        return (
            <AppLayout breadcrumbs={breadcrumbs}>
                <Head title={t('settings:security.page_title')} />

                <SettingsLayout>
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
                </SettingsLayout>
            </AppLayout>
        );
    }

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('settings:security.page_title')} />

            <SettingsLayout>
                <SettingsSection
                    title={t('settings:security.page_title')}
                    description={t('settings:security.page_description')}
                    bodyClassName="p-0"
                    actions={
                        <Button
                            variant="outline"
                            size="lg"
                            onClick={neuAbfragen}
                            disabled={fragtNach}
                        >
                            <RefreshCw
                                className={cn(
                                    'size-4',
                                    fragtNach && 'animate-spin',
                                )}
                            />
                            {t('settings:security.refresh')}
                        </Button>
                    }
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
                                    : age === 0
                                      ? t(
                                            'settings:security.signature_age_today',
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
                            <span className="ps-zahlen">{signaturDatum}</span>
                        </SettingsRow>

                        <SettingsRow label={t('settings:security.socket')}>
                            <span className="ps-zahlen">{socket ?? '—'}</span>
                        </SettingsRow>
                    </div>

                    {/* Pondshare aktualisiert die Signaturen nicht selbst —
                        das macht freshclam im ClamAV-Dienst. Ohne diesen Satz
                        sucht ein Administrator die Einstellung dafuer hier. */}
                    <p className="border-t border-border px-5 py-4 text-body text-muted-foreground">
                        {t('settings:security.update_hint')}
                    </p>
                </SettingsSection>

                <SettingsSection
                    title={t('settings:security.tally_title')}
                    description={t('settings:security.tally_description')}
                    bodyClassName="p-0"
                    actions={
                        <Button variant="outline" size="lg" asChild>
                            <Link href="/admin/file-security">
                                {t('settings:security.tally_link')}
                            </Link>
                        </Button>
                    }
                >
                    <div className="px-5 py-2">
                        <SettingsRow label={t('settings:security.tally_total')}>
                            <span className="ps-zahlen">{tally.total}</span>
                        </SettingsRow>

                        {(
                            [
                                ['clean', 'text-erfolg'],
                                ['infected', 'text-fehler'],
                                ['failed', 'text-warnung'],
                                ['pending', 'text-info'],
                                ['skipped', 'text-muted-foreground'],
                            ] as const
                        ).map(([schluessel, farbe]) => (
                            <SettingsRow
                                key={schluessel}
                                label={t(
                                    `settings:security.tally_${schluessel}`,
                                )}
                            >
                                <span
                                    className={cn(
                                        'ps-zahlen',
                                        tally[schluessel] > 0 && farbe,
                                    )}
                                >
                                    {tally[schluessel]}
                                </span>
                            </SettingsRow>
                        ))}
                    </div>
                </SettingsSection>
            </SettingsLayout>
        </AppLayout>
    );
}
