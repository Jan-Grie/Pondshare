// resources/js/pages/dashboard/card-list.tsx

import { Badge } from '@/components/ui/badge';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import clsx from 'clsx';
import {
    ActivityIcon,
    ClockIcon,
    EllipsisVertical,
    FileMinusIcon,
    FilesIcon,
    FileUpIcon,
    FolderMinusIcon,
    FolderPlusIcon,
    TrendingUpIcon,
    UploadIcon,
} from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import { formatBytes } from '@/lib/formatBytes';
import { router } from '@inertiajs/react';
import { ClockAlert, FolderOpen, FolderUp, HardDrive } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export interface RecentActivity {
    type: string;
    description: string;
    when: string;
    metadata?: Record<string, any> | null;
}

export interface DashboardStats {
    totalPonds: number;
    totalFiles: number;
    maxBytes: number;
    usedBytes: number;
    remainingBytes: number;
    expiringLinksCount: number;
    expiringLinks: {
        id: number;
        pondID: number;
        pondName: string;
        type: string;
        name: string;
        expires_at: string;
    }[];
    activeUploadLinksCount: number;
    expiringUploadLinksCount: number;
    recentActivities: RecentActivity[];
    usedPercentage: number;
    showWarning?: boolean;
}

interface SectionCardsProps extends DashboardStats {}

export function SectionCards({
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
}: SectionCardsProps) {
    const { t, i18n } = useTranslation('dashboard');

    const extendLink = (id: number, days: number) => {
        router.patch(
            `/share-links/${id}/extend`,
            { days },
            { preserveScroll: true },
        );
    };

    const usedPercent =
        remainingBytes + usedBytes > 0
            ? Math.round((usedBytes / maxBytes) * 100)
            : 0;

    return (
        <section className="space-y-6">
            <div className="grid grid-cols-1 gap-4 px-4 lg:grid-cols-2 lg:px-6 xl:grid-cols-3 2xl:grid-cols-4">
                {/* Speicherkarte */}
                <Card className="@container/card">
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardDescription className="flex items-center gap-2">
                                <HardDrive className="size-5 text-muted-foreground" />
                                {t('used_space_heading')}
                            </CardDescription>

                            <Badge
                                className={clsx(
                                    'text-xs',
                                    usedPercent < 80
                                        ? 'ps-status-erfolg'
                                        : usedPercent < 85
                                          ? 'ps-status-warnung'
                                          : usedPercent < 90
                                            ? 'ps-status-warnung'
                                            : usedPercent < 100
                                              ? 'ps-status-fehler'
                                              : 'ps-status-fehler',
                                )}
                            >
                                {usedPercent}% {t('used')}
                            </Badge>
                        </div>

                        <CardTitle className="mt-2 text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                            {formatBytes(usedBytes)} / {formatBytes(maxBytes)}
                        </CardTitle>
                    </CardHeader>

                    <CardFooter className="flex-col items-start gap-1 text-sm">
                        {usedPercent < 80 && (
                            <div className="flex items-center gap-2 font-medium text-erfolg">
                                {t('plenty_of_space')}{' '}
                                <TrendingUpIcon className="size-4" />
                            </div>
                        )}

                        {usedPercent >= 80 && usedPercent < 85 && (
                            <div className="flex items-center gap-2 font-medium text-warnung">
                                {t('more_than_half_occupied')}{' '}
                                <ClockIcon className="size-4" />
                            </div>
                        )}

                        {usedPercent >= 85 && usedPercent < 90 && (
                            <div className="flex items-center gap-2 font-medium text-warnung">
                                {t('slowly_getting_tight')}{' '}
                                <ClockIcon className="size-4" />
                            </div>
                        )}

                        {usedPercent >= 90 && usedPercent < 100 && (
                            <div className="flex items-center gap-2 font-medium text-fehler">
                                {t('soon_no_more_storage_space')}{' '}
                                <ClockIcon className="size-4" />
                            </div>
                        )}

                        {usedPercent >= 100 && (
                            <div className="flex items-center gap-2 font-medium text-fehler">
                                {t('no_storage_space_available')}
                                <ClockIcon className="size-4 animate-pulse" />
                            </div>
                        )}
                    </CardFooter>
                </Card>

                {/* Anzahl Ponds */}
                <Card className="@container/card">
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardDescription className="flex items-center gap-2">
                                <FolderOpen className="size-5 text-muted-foreground" />
                                {t('your_ponds')}
                            </CardDescription>

                            <Badge
                                className={`flex items-center gap-1 text-xs ${
                                    totalPonds > 0
                                        ? 'ps-status-info'
                                        : 'ps-status-neutral'
                                }`}
                            >
                                <UploadIcon className="size-3" />
                                {totalPonds > 0 ? t('active') : t('inactive')}
                            </Badge>
                        </div>

                        <CardTitle className="text-2xl tabular-nums @[250px]/card:text-3xl">
                            {totalPonds > 0
                                ? t('count_your_ponds', { count: totalPonds })
                                : t('no_ponds')}
                        </CardTitle>
                    </CardHeader>

                    <CardFooter className="flex-col items-start gap-1 text-sm">
                        {totalPonds > 0 ? (
                            <div className="flex items-center gap-2 font-medium">
                                {t('total_ponds', { count: totalPonds })}
                            </div>
                        ) : (
                            <div className="text-muted-foreground">
                                {t('you_have_not_created_any_ponds_yet')}
                            </div>
                        )}
                    </CardFooter>
                </Card>

                {/* Ablaufende Links */}
                <Card className="@container/card">
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardDescription className="flex items-center gap-2">
                                <ClockAlert className="size-5 text-muted-foreground" />
                                {t('expiring_shared_links')}
                            </CardDescription>

                            <Badge
                                className={`flex items-center gap-1 text-xs ${
                                    expiringLinksCount === 0
                                        ? 'ps-status-erfolg'
                                        : expiringLinksCount < 5
                                          ? 'ps-status-warnung'
                                          : 'ps-status-fehler'
                                } `}
                            >
                                <ClockIcon className="size-3" />

                                {expiringLinksCount === 0
                                    ? t('everything_valid')
                                    : expiringLinksCount < 5
                                      ? t('expiring_soon')
                                      : t('expires_today')}
                            </Badge>
                        </div>

                        <CardTitle className="text-2xl tabular-nums @[250px]/card:text-3xl">
                            {t('count_links', { count: expiringLinksCount })}
                        </CardTitle>
                    </CardHeader>

                    <CardFooter className="text-sm">
                        {expiringLinksCount === 0
                            ? t('all_links_valid')
                            : t('links_expiring_soon', {
                                  count: expiringLinksCount,
                              })}
                    </CardFooter>
                </Card>

                {/* Externe Upload Links */}
                <Card className="@container/card">
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardDescription className="flex items-center gap-2">
                                <FolderUp className="size-5 text-muted-foreground" />
                                {t('external_upload_links')}
                            </CardDescription>

                            <Badge
                                className={`flex items-center gap-1 text-xs ${activeUploadLinksCount > 0 ? 'ps-status-info' : 'ps-status-neutral'} `}
                            >
                                <FilesIcon className="size-3" />

                                {activeUploadLinksCount > 0
                                    ? t('active')
                                    : t('inactive')}
                            </Badge>
                        </div>

                        <CardTitle className="text-2xl tabular-nums @[250px]/card:text-3xl">
                            {activeUploadLinksCount > 0
                                ? `${activeUploadLinksCount} ${t('active')}`
                                : `0 ${t('active')}`}
                        </CardTitle>
                    </CardHeader>

                    <CardFooter className="flex-col items-start gap-1 text-sm">
                        {activeUploadLinksCount > 0 ? (
                            <div className="flex items-center gap-2 font-medium">
                                {activeUploadLinksCount} Link(s) aktiv
                            </div>
                        ) : (
                            <div className="text-muted-foreground">
                                {t(
                                    'there_are_currently_no_active_external_upload_links',
                                )}
                            </div>
                        )}
                    </CardFooter>
                </Card>
            </div>

            {/* Liste ablaufender Links */}
            <div className="grid grid-cols-1 gap-4 px-4 lg:px-6">
                <Card>
                    <CardHeader>
                        <CardTitle>
                            {t('dashboard:expiring_links_heading')}
                        </CardTitle>
                    </CardHeader>

                    <CardContent>
                        {expiringLinksCount > 0 ? (
                            <div className="overflow-hidden rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>
                                                {t('dashboard:name')}
                                            </TableHead>
                                            <TableHead>
                                                {t('dashboard:type')}
                                            </TableHead>
                                            <TableHead>
                                                {t('dashboard:pond')}
                                            </TableHead>
                                            <TableHead>
                                                {t('dashboard:expires_at')}
                                            </TableHead>
                                            <TableHead className="text-right">
                                                {t('dashboard:actions')}
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>

                                    <TableBody>
                                        {expiringLinks.map((link) => (
                                            <TableRow key={link.id}>
                                                <TableCell className="font-medium">
                                                    {link.name}
                                                </TableCell>

                                                <TableCell>
                                                    {link.type === 'share'
                                                        ? t(
                                                              'dashboard:type_share',
                                                          )
                                                        : t(
                                                              'dashboard:type_upload',
                                                          )}
                                                </TableCell>

                                                <TableCell>
                                                    {link.pondName}
                                                </TableCell>

                                                <TableCell className="text-muted-foreground tabular-nums">
                                                    {new Date(
                                                        link.expires_at,
                                                    ).toLocaleString(
                                                        i18n.language,
                                                        {
                                                            day: '2-digit',
                                                            month: '2-digit',
                                                            year: 'numeric',
                                                            hour: '2-digit',
                                                            minute: '2-digit',
                                                        },
                                                    )}
                                                </TableCell>

                                                <TableCell className="text-right">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger
                                                            asChild
                                                        >
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                            >
                                                                <EllipsisVertical />
                                                            </Button>
                                                        </DropdownMenuTrigger>

                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuLabel>
                                                                {t(
                                                                    'dashboard:extend_link',
                                                                )}
                                                            </DropdownMenuLabel>

                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    extendLink(
                                                                        link.id,
                                                                        1,
                                                                    )
                                                                }
                                                            >
                                                                +1{' '}
                                                                {t(
                                                                    'dashboard:day',
                                                                )}
                                                            </DropdownMenuItem>

                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    extendLink(
                                                                        link.id,
                                                                        7,
                                                                    )
                                                                }
                                                            >
                                                                +7{' '}
                                                                {t(
                                                                    'dashboard:days',
                                                                )}
                                                            </DropdownMenuItem>

                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    extendLink(
                                                                        link.id,
                                                                        14,
                                                                    )
                                                                }
                                                            >
                                                                +14{' '}
                                                                {t(
                                                                    'dashboard:days',
                                                                )}
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                {t('dashboard:no_links_expiring')}
                            </p>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Recent Activities */}
            <div className="grid grid-cols-1 gap-4 px-4 lg:px-6">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <ActivityIcon className="size-4" />
                            {t('dashboard:recent_activities_title')}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {recentActivities.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                {t('dashboard:recent_activities_empty')}
                            </p>
                        ) : (
                            <ul className="space-y-3">
                                {recentActivities.map((activity, idx) => {
                                    const iconMap: Record<
                                        string,
                                        React.ReactNode
                                    > = {
                                        pond_created: (
                                            <FolderPlusIcon className="size-4 text-erfolg" />
                                        ),
                                        pond_deleted: (
                                            <FolderMinusIcon className="size-4 text-fehler" />
                                        ),
                                        file_uploaded: (
                                            <FileUpIcon className="size-4 text-info" />
                                        ),
                                        file_deleted: (
                                            <FileMinusIcon className="size-4 text-warnung" />
                                        ),
                                    };
                                    return (
                                        <li
                                            key={idx}
                                            className="flex items-start gap-3 text-sm"
                                        >
                                            <span className="mt-0.5 shrink-0">
                                                {iconMap[activity.type] ?? (
                                                    <ActivityIcon className="size-4 text-muted-foreground" />
                                                )}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <p className="leading-snug">
                                                    {activity.description}
                                                </p>
                                                <p className="text-xs text-muted-foreground tabular-nums">
                                                    {new Date(
                                                        activity.when,
                                                    ).toLocaleString(
                                                        i18n.language,
                                                    )}
                                                </p>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </CardContent>
                </Card>
            </div>
        </section>
    );
}
