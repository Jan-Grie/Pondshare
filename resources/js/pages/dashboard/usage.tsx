'use client';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
} from '@/components/ui/chart';
import AppLayout from '@/layouts/app-layout';
import { formatBytes } from '@/lib/formatBytes';
import { usage } from '@/routes';
import { BreadcrumbItem } from '@/types';
import { Head, usePage } from '@inertiajs/react';
import clsx from 'clsx';
import {
    AlertTriangle,
    DownloadIcon,
    FileIcon,
    FolderIcon,
    LinkIcon,
    UploadIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CartesianGrid, Line, LineChart, XAxis } from 'recharts';

export default function UsageTab() {
    const { t } = useTranslation();

    const breadcrumbs: BreadcrumbItem[] = [
        { title: t('sidebar:usage_title'), href: usage().url },
    ];

    const {
        usedBytes,
        maxBytes,
        fileCount,
        downloadCount,
        averageFileSize,
        largestFile,
        lastUpload,
        topFileType,
        activeLinks,
        downloadChartData,
        usedPercentage,
        showWarning,
        pondNames,
    } = usePage<any>().props;

    const percentUsed = (usedBytes / maxBytes) * 100;
    const remainingBytes = maxBytes - usedBytes;

    const getProgressColor = () => {
        const p = percentUsed;

        if (p >= 100) return 'bg-fehler-flaeche';
        if (p >= 90) return 'bg-fehler-flaeche';
        if (p >= 85) return 'bg-warnung-flaeche';
        if (p >= 80) return 'bg-warnung-flaeche';
        return 'bg-erfolg-flaeche';
    };
    const getBadgeColor = () => {
        const p = percentUsed;

        // Drei Stufen statt fuenf: Die Palette kennt genau eine Warn- und
        // eine Fehlerfarbe, und vier Abstufungen in Rot und Gelb waren
        // ohnehin nicht auseinanderzuhalten.
        if (p >= 90) return 'ps-status-fehler';
        if (p >= 80) return 'ps-status-warnung';
        return 'ps-status-erfolg';
    };

    const chartConfig: Record<string, { label: string; color: string }> = {};
    pondNames.forEach((pond: string, idx: number) => {
        const colorIndex = (idx % 5) + 1;
        chartConfig[pond] = {
            label: pond,
            color: `var(--chart-${colorIndex})`,
        };
    });

    const storageKey =
        Math.ceil(usedPercentage) >= 100
            ? 'common:storage_full'
            : 'common:storage_almost_full';
    const almost = Math.ceil(usedPercentage) >= 100 ? '' : t('common:almost');
    const percent = Math.ceil(usedPercentage);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('dashboard:usage.title')} />
            <div className="flex flex-1 flex-col gap-4 p-4">
                <section className="space-y-6 px-4 lg:px-6">
                    <div className="space-y-1">
                        <h1 className="text-2xl font-bold">
                            {t('dashboard:usage.title')}
                        </h1>
                        <p className="text-muted-foreground">
                            {t('dashboard:usage.subtitle', {
                                used: formatBytes(usedBytes),
                                max: formatBytes(maxBytes),
                            })}
                        </p>
                    </div>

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
                                <p>
                                    {t('storage_warning', { almost, percent })}
                                </p>
                            </AlertDescription>
                        </Alert>
                    )}

                    <Card>
                        <CardHeader className="relative">
                            <CardTitle>{t('dashboard:usage.title')}</CardTitle>
                            <div className="absolute top-4 right-4">
                                <Badge
                                    className={clsx(
                                        'rounded-lg text-xs',
                                        getBadgeColor(),
                                    )}
                                >
                                    {t(
                                        'dashboard:usage.progress.used_percent',
                                        {
                                            percent: percentUsed.toFixed(0),
                                        },
                                    )}
                                </Badge>
                            </div>
                        </CardHeader>

                        <CardContent>
                            <div className="mb-2 text-sm text-muted-foreground">
                                {formatBytes(usedBytes)} {t('common:used')} –{' '}
                                {formatBytes(maxBytes)} {t('common:used')}
                            </div>

                            <div className="relative h-4 w-full overflow-hidden rounded-full bg-muted">
                                <div
                                    className={clsx(
                                        'h-full transition-all',
                                        getProgressColor(),
                                    )}
                                    style={{ width: `${percentUsed}%` }}
                                />
                            </div>
                        </CardContent>
                    </Card>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-sm font-medium">
                                    {t('dashboard:usage.cards.total_files')}
                                </CardTitle>
                                <FolderIcon className="h-4 w-4" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">
                                    {fileCount}
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-sm font-medium">
                                    {t('dashboard:usage.cards.total_downloads')}
                                </CardTitle>
                                <DownloadIcon className="h-4 w-4" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">
                                    {downloadCount}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                    {t(
                                        'dashboard:usage.stats.downloads_description',
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-sm font-medium">
                                    {t(
                                        'dashboard:usage.cards.average_file_size',
                                    )}
                                </CardTitle>
                                <FileIcon className="h-4 w-4" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">
                                    {formatBytes(averageFileSize)}
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-sm font-medium">
                                    {t('dashboard:usage.cards.largest_file')}
                                </CardTitle>
                                <FileIcon className="h-4 w-4" />
                            </CardHeader>
                            <CardContent>
                                <div className="max-w-xs truncate text-sm">
                                    {largestFile.name}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                    {formatBytes(largestFile.size)}
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-sm font-medium">
                                    {t('dashboard:usage.cards.last_upload')}
                                </CardTitle>
                                <UploadIcon className="h-4 w-4" />
                            </CardHeader>
                            <CardContent>
                                <div className="max-w-xs truncate text-sm">
                                    {lastUpload.name}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                    {new Date(
                                        lastUpload.createdAt,
                                    ).toLocaleString()}
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-sm font-medium">
                                    {t('dashboard:usage.cards.top_file_type')}
                                </CardTitle>
                                <FileIcon className="h-4 w-4" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">
                                    {topFileType}
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-sm font-medium">
                                    {t('dashboard:usage.cards.active_links')}
                                </CardTitle>
                                <LinkIcon className="h-4 w-4" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">
                                    {activeLinks}
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>
                                {t('dashboard:usage.charts.downloads_per_day')}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ChartContainer
                                className="aspect-[8/3] h-full w-full"
                                config={chartConfig}
                            >
                                <LineChart
                                    data={downloadChartData}
                                    margin={{ left: 12, right: 12 }}
                                >
                                    <CartesianGrid vertical={false} />
                                    <XAxis
                                        dataKey="date"
                                        tickLine={false}
                                        axisLine={false}
                                        tickMargin={8}
                                        minTickGap={32}
                                    />
                                    <ChartTooltip
                                        content={
                                            <ChartTooltipContent
                                                className="w-[150px]"
                                                nameKey="date"
                                            />
                                        }
                                    />
                                    {pondNames.map(
                                        (pond: string, idx: number) => {
                                            const colorIndex = (idx % 5) + 1;
                                            return (
                                                <Line
                                                    key={pond}
                                                    type="monotone"
                                                    dataKey={pond}
                                                    stroke={`var(--chart-${colorIndex})`}
                                                    strokeWidth={2}
                                                    dot={false}
                                                />
                                            );
                                        },
                                    )}
                                </LineChart>
                            </ChartContainer>
                        </CardContent>
                    </Card>
                </section>
            </div>
        </AppLayout>
    );
}
