'use client';

import { PondTile } from '@/components/icon-tile';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { StatCard } from '@/components/stat-card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
} from '@/components/ui/chart';
import AppLayout from '@/layouts/app-layout';
import { formatBytes } from '@/lib/formatBytes';
import { cn } from '@/lib/utils';
import { usage } from '@/routes';
import { BreadcrumbItem } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    BarChart3,
    DownloadIcon,
    FileIcon,
    UploadIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts';

type Zeitraum = '14' | '30' | '365';

export default function UsageTab() {
    const { t, i18n } = useTranslation();

    const breadcrumbs: BreadcrumbItem[] = [
        { title: t('sidebar:usage_title'), href: usage().url },
    ];

    const {
        usedBytes,
        maxBytes,
        binBytes,
        fileCount,
        pondCount,
        averageFileSize,
        largestFile,
        lastUpload,
        topFileType,
        topFileTypeCount,
        storageByPond,
        downloadsPerDay,
        downloadsInRange,
        range,
        usedPercentage,
        showWarning,
    } = usePage<any>().props;

    const percentUsed = maxBytes > 0 ? (usedBytes / maxBytes) * 100 : 0;
    const binPercent = maxBytes > 0 ? (binBytes / maxBytes) * 100 : 0;
    const pondPercent = Math.max(percentUsed - binPercent, 0);
    const freeBytes = Math.max(maxBytes - usedBytes, 0);

    const percentText = new Intl.NumberFormat(i18n.language, {
        maximumFractionDigits: percentUsed < 10 ? 1 : 0,
    }).format(percentUsed);

    const badgeKlasse =
        percentUsed >= 90
            ? 'ps-status-fehler'
            : percentUsed >= 80
              ? 'ps-status-warnung'
              : 'ps-status-erfolg';

    const storageKey =
        Math.ceil(usedPercentage) >= 100
            ? 'common:storage_full'
            : 'common:storage_almost_full';
    const almost = Math.ceil(usedPercentage) >= 100 ? '' : t('common:almost');
    const percent = Math.ceil(usedPercentage);

    // Die Balken tragen im App-Design ihren Wert als Beschriftung; die
    // x-Achse zeigt nur den Tag.
    const diagrammDaten = (downloadsPerDay ?? []).map(
        (eintrag: { date: string; count: number }) => ({
            ...eintrag,
            label: new Date(eintrag.date).toLocaleDateString(i18n.language, {
                day: '2-digit',
                month: range === '365' ? '2-digit' : undefined,
            }),
        }),
    );

    const groesstePondGroesse = Math.max(
        1,
        ...(storageByPond ?? []).map((p: { bytes: number }) => p.bytes),
    );

    const zeitraeume: { wert: Zeitraum; text: string }[] = [
        { wert: '14', text: t('dashboard:usage.ranges.days14') },
        { wert: '30', text: t('dashboard:usage.ranges.days30') },
        { wert: '365', text: t('dashboard:usage.ranges.months12') },
    ];

    const wechsleZeitraum = (wert: Zeitraum) =>
        router.get(
            usage().url,
            { range: wert },
            { preserveScroll: true, preserveState: true },
        );

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('dashboard:usage.title')} />

            <PageHeader
                title={t('sidebar:usage_title')}
                description={t('dashboard:usage.explainer')}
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

            {/* Belegter Speicher */}
            <Card className="gap-0 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <p className="text-small text-muted-foreground">
                            {t('dashboard:usage.used_storage')}
                        </p>
                        <p className="mt-1 flex items-baseline gap-1.5">
                            <span className="text-h1 ps-zahlen text-foreground">
                                {formatBytes(usedBytes)}
                            </span>
                            <span className="text-body text-muted-foreground">
                                {t('dashboard:cards.storage_of', {
                                    max: formatBytes(maxBytes),
                                })}
                            </span>
                        </p>
                    </div>

                    <Badge className={cn(badgeKlasse, 'px-2.5 py-1')}>
                        {t('dashboard:usage.progress.used_percent', {
                            percent: percentText,
                        })}
                    </Badge>
                </div>

                {/* Ein Balken, zwei Anteile: Ponds und Papierkorb. */}
                <div className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                        className="h-full bg-primary"
                        style={{ width: `${pondPercent}%` }}
                    />
                    <div
                        className="h-full bg-schilf"
                        style={{ width: `${binPercent}%` }}
                    />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-small text-muted-foreground">
                    <span className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-primary" />
                        {t('dashboard:usage.legend.ponds')}{' '}
                        <span className="ps-zahlen text-foreground">
                            {formatBytes(usedBytes - binBytes)}
                        </span>
                    </span>
                    <span className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-schilf" />
                        {t('dashboard:usage.legend.bin')}{' '}
                        <span className="ps-zahlen text-foreground">
                            {formatBytes(binBytes)}
                        </span>
                    </span>
                    <span className="flex items-center gap-2">
                        <span className="size-2 rounded-full border border-border" />
                        {t('dashboard:usage.legend.free')}{' '}
                        <span className="ps-zahlen text-foreground">
                            {formatBytes(freeBytes)}
                        </span>
                    </span>
                </div>
            </Card>

            {/* Kennzahlen */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                    label={t('dashboard:usage.cards.total_files')}
                    icon={<FileIcon />}
                    value={fileCount}
                    footer={t('dashboard:usage.in_ponds', {
                        count: pondCount,
                    })}
                />

                <StatCard
                    label={t('dashboard:usage.cards.total_downloads')}
                    icon={<DownloadIcon />}
                    value={downloadsInRange}
                    footer={t('dashboard:usage.in_last_days', {
                        count: Number(range),
                    })}
                />

                <StatCard
                    label={t('dashboard:usage.cards.average_file_size')}
                    icon={<BarChart3 />}
                    value={formatBytes(averageFileSize)}
                />

                <StatCard
                    label={t('dashboard:usage.cards.largest_file')}
                    icon={<FileIcon />}
                    value={formatBytes(largestFile?.size ?? 0)}
                    footer={
                        <span className="block truncate">
                            {largestFile?.name ?? '—'}
                        </span>
                    }
                />

                <StatCard
                    label={t('dashboard:usage.cards.last_upload')}
                    icon={<UploadIcon />}
                    value={
                        lastUpload?.createdAt
                            ? new Date(lastUpload.createdAt).toLocaleString(
                                  i18n.language,
                                  {
                                      day: '2-digit',
                                      month: '2-digit',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                  },
                              )
                            : '—'
                    }
                    footer={
                        <span className="block truncate">
                            {lastUpload?.name ?? '—'}
                        </span>
                    }
                />

                <StatCard
                    label={t('dashboard:usage.cards.top_file_type')}
                    icon={<FileIcon />}
                    value={topFileType ?? '—'}
                    footer={t('dashboard:usage.file_count', {
                        count: topFileTypeCount ?? 0,
                    })}
                />
            </div>

            {/* Diagramm und Speicher je Pond */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <Panel
                    className="lg:col-span-2"
                    title={t('dashboard:usage.charts.downloads_per_day')}
                    icon={<DownloadIcon />}
                    action={
                        <div className="inline-flex items-center rounded-md bg-muted p-1">
                            {zeitraeume.map((zeitraum) => (
                                <button
                                    key={zeitraum.wert}
                                    type="button"
                                    onClick={() =>
                                        wechsleZeitraum(zeitraum.wert)
                                    }
                                    className={cn(
                                        'cursor-pointer rounded-sm px-3 py-1.5 text-small font-medium transition-colors',
                                        range === zeitraum.wert
                                            ? 'bg-background text-foreground shadow-sm'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    {zeitraum.text}
                                </button>
                            ))}
                        </div>
                    }
                >
                    <ChartContainer
                        className="aspect-[8/3] h-full w-full"
                        config={{
                            count: {
                                label: t(
                                    'dashboard:usage.cards.total_downloads',
                                ),
                                color: 'var(--chart-1)',
                            },
                        }}
                    >
                        <BarChart
                            data={diagrammDaten}
                            margin={{ left: 12, right: 12, top: 8 }}
                        >
                            <CartesianGrid vertical={false} />
                            <XAxis
                                dataKey="label"
                                tickLine={false}
                                axisLine={false}
                                tickMargin={8}
                                minTickGap={16}
                            />
                            <ChartTooltip
                                content={
                                    <ChartTooltipContent
                                        className="w-[160px]"
                                        nameKey="label"
                                    />
                                }
                            />
                            <Bar
                                dataKey="count"
                                fill="var(--chart-1)"
                                radius={[4, 4, 0, 0]}
                            />
                        </BarChart>
                    </ChartContainer>
                </Panel>

                <Panel
                    title={t('dashboard:usage.storage_by_pond')}
                    icon={<PondTile bare />}
                >
                    {(storageByPond ?? []).length === 0 ? (
                        <p className="text-small text-muted-foreground">
                            {t('dashboard:you_have_not_created_any_ponds_yet')}
                        </p>
                    ) : (
                        <ul className="space-y-4">
                            {storageByPond.map(
                                (pond: { name: string; bytes: number }) => (
                                    <li key={pond.name} className="space-y-1.5">
                                        <div className="flex items-baseline justify-between gap-3">
                                            <span className="truncate text-body font-medium text-foreground">
                                                {pond.name}
                                            </span>
                                            <span className="shrink-0 text-small ps-zahlen text-muted-foreground">
                                                {formatBytes(pond.bytes)}
                                            </span>
                                        </div>

                                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                            <div
                                                className="h-full rounded-full bg-schilf"
                                                style={{
                                                    width: `${Math.max(
                                                        (pond.bytes /
                                                            groesstePondGroesse) *
                                                            100,
                                                        1,
                                                    )}%`,
                                                }}
                                            />
                                        </div>
                                    </li>
                                ),
                            )}
                        </ul>
                    )}
                </Panel>
            </div>
        </AppLayout>
    );
}
