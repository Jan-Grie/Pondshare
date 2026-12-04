// resources/js/pages/dashboard/card-list.tsx

import { IconTile, PondTile } from '@/components/icon-tile';
import { Panel } from '@/components/panel';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatBytes } from '@/lib/formatBytes';
import { getDateFnsLocale } from '@/lib/getDateFnsLocale';
import { cn } from '@/lib/utils';
import { show as pondShow, index as pondsIndex } from '@/routes/ponds';
import { Link, router } from '@inertiajs/react';
import { formatDistanceToNow } from 'date-fns';
import {
    ActivityIcon,
    ChevronRight,
    ClockIcon,
    EllipsisVertical,
    FileMinusIcon,
    FileUpIcon,
    FolderMinusIcon,
    FolderPlusIcon,
    HardDrive,
    Link2,
    Upload,
    User,
    Users,
} from 'lucide-react';
import React from 'react';
import { useTranslation } from 'react-i18next';

export interface RecentActivity {
    type: string;
    description: string;
    when: string;
    metadata?: Record<string, any> | null;
}

export interface RecentPond {
    id: number;
    name: string;
    visibility: 'private' | 'team';
    files_count: number;
    size_bytes: number;
    last_used: string | null;
}

export interface DashboardStats {
    totalPonds: number;
    teamPondsCount: number;
    privatePondsCount: number;
    recentPonds: RecentPond[];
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
    activeShareLinksCount: number;
    activeUploadLinksCount: number;
    expiringUploadLinksCount: number;
    recentActivities: RecentActivity[];
    usedPercentage: number;
    showWarning?: boolean;
}

interface SectionCardsProps extends DashboardStats {}

/** Pille "Team" oder "Privat", wie sie im App-Design neben jedem Pond steht. */
export function VisibilityBadge({
    visibility,
    className,
}: {
    visibility: 'private' | 'team';
    className?: string;
}) {
    const { t } = useTranslation('ponds');

    return (
        <Badge className={cn('ps-status-marke gap-1 px-2.5 py-1', className)}>
            {visibility === 'team' ? (
                <Users className="size-3" />
            ) : (
                <User className="size-3" />
            )}
            {visibility === 'team'
                ? t('visibility.badge_team')
                : t('visibility.badge_private')}
        </Badge>
    );
}

export function SectionCards({
    totalPonds,
    teamPondsCount,
    privatePondsCount,
    recentPonds,
    usedBytes,
    maxBytes,
    expiringLinksCount,
    expiringLinks,
    activeShareLinksCount,
    activeUploadLinksCount,
    recentActivities,
}: SectionCardsProps) {
    const { t, i18n } = useTranslation('dashboard');
    const locale = getDateFnsLocale(i18n.language);

    const extendLink = (id: number, days: number) => {
        router.patch(
            `/share-links/${id}/extend`,
            { days },
            { preserveScroll: true },
        );
    };

    const usedPercent =
        maxBytes > 0 ? Math.min(100, (usedBytes / maxBytes) * 100) : 0;

    /** 0,2 % statt 0 % — unter einem Prozent waere die Zahl sonst gerundet weg. */
    const percentText = new Intl.NumberFormat(i18n.language, {
        maximumFractionDigits: usedPercent < 10 ? 1 : 0,
    }).format(usedPercent);

    const relativ = (wert?: string | null) => {
        if (!wert) return '—';

        const datum = new Date(wert);
        if (isNaN(datum.getTime())) return '—';

        return formatDistanceToNow(datum, { addSuffix: true, locale });
    };

    return (
        <>
            {/* Kennzahlen */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                    label={t('cards.storage')}
                    icon={<HardDrive />}
                    value={formatBytes(usedBytes)}
                    suffix={t('cards.storage_of', {
                        max: formatBytes(maxBytes),
                    })}
                    footer={
                        usedPercent < 80
                            ? t('cards.storage_fine', { percent: percentText })
                            : t('cards.storage_tight', { percent: percentText })
                    }
                >
                    <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                            className={cn(
                                'h-full rounded-full',
                                usedPercent < 90 ? 'bg-primary' : 'bg-fehler',
                            )}
                            style={{
                                width: `${Math.max(usedPercent, 1.5)}%`,
                            }}
                        />
                    </div>
                </StatCard>

                <StatCard
                    label={t('cards.ponds')}
                    icon={<PondTile bare />}
                    value={totalPonds}
                    footer={t('cards.ponds_split', {
                        team: teamPondsCount,
                        private: privatePondsCount,
                    })}
                />

                <StatCard
                    label={t('cards.share_links')}
                    icon={<Link2 />}
                    value={activeShareLinksCount}
                    footer={
                        expiringLinksCount > 0 ? (
                            <Badge className="ps-status-warnung gap-1 px-2.5 py-1">
                                <ClockIcon className="size-3" />
                                {t('cards.links_expiring', {
                                    count: expiringLinksCount,
                                })}
                            </Badge>
                        ) : (
                            t('all_links_valid')
                        )
                    }
                />

                <StatCard
                    label={t('cards.upload_links')}
                    icon={<Upload />}
                    value={activeUploadLinksCount}
                    footer={t('cards.upload_links_hint')}
                />
            </div>

            {/* Zuletzt genutzte Ponds und ablaufende Links */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <Panel
                    className="lg:col-span-2"
                    title={t('recent_ponds_title')}
                    icon={<PondTile bare />}
                    bodyClassName="p-0"
                    action={
                        <Link
                            href={pondsIndex()}
                            className="text-small font-medium text-foreground underline underline-offset-4"
                        >
                            {t('all_ponds')}
                        </Link>
                    }
                >
                    {recentPonds.length === 0 ? (
                        <p className="p-5 text-small text-muted-foreground">
                            {t('you_have_not_created_any_ponds_yet')}
                        </p>
                    ) : (
                        <ul>
                            {recentPonds.map((pond) => (
                                <li
                                    key={pond.id}
                                    className="border-b border-border last:border-0"
                                >
                                    <Link
                                        href={pondShow.url(pond.id)}
                                        className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-muted/60"
                                    >
                                        <PondTile />

                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-body font-semibold text-foreground">
                                                {pond.name}
                                            </span>
                                            <span className="block text-small text-muted-foreground">
                                                {t('pond_meta', {
                                                    count: pond.files_count,
                                                    size: formatBytes(
                                                        pond.size_bytes,
                                                    ),
                                                })}
                                            </span>
                                        </span>

                                        <VisibilityBadge
                                            visibility={pond.visibility}
                                            className="hidden sm:inline-flex"
                                        />

                                        <span className="hidden text-small text-muted-foreground md:inline">
                                            {relativ(pond.last_used)}
                                        </span>

                                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </Panel>

                <Panel
                    title={t('expiring_links_heading')}
                    icon={<ClockIcon />}
                    bodyClassName="p-0"
                >
                    {expiringLinksCount === 0 ? (
                        <p className="p-5 text-small text-muted-foreground">
                            {t('no_links_expiring')}
                        </p>
                    ) : (
                        <ul>
                            {expiringLinks.map((link) => (
                                <li
                                    key={link.id}
                                    className="flex items-center gap-3 border-b border-border px-5 py-3.5 last:border-0"
                                >
                                    <Link2 className="size-4 shrink-0 text-muted-foreground" />

                                    <Link
                                        href={pondShow.url(link.pondID)}
                                        className="min-w-0 flex-1"
                                    >
                                        <span className="block truncate text-body font-semibold text-foreground">
                                            {link.name ||
                                                t(
                                                    link.type === 'upload'
                                                        ? 'type_upload'
                                                        : 'type_share',
                                                )}
                                        </span>
                                        <span className="block truncate text-small text-muted-foreground">
                                            {link.pondName}
                                        </span>
                                    </Link>

                                    <Badge className="ps-status-warnung shrink-0 gap-1 px-2.5 py-1">
                                        <ClockIcon className="size-3" />
                                        {relativ(link.expires_at)}
                                    </Badge>

                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                aria-label={t('extend_link')}
                                            >
                                                <EllipsisVertical className="size-4" />
                                            </Button>
                                        </DropdownMenuTrigger>

                                        <DropdownMenuContent align="end">
                                            <DropdownMenuLabel>
                                                {t('extend_link')}
                                            </DropdownMenuLabel>

                                            {[1, 7, 14].map((tage) => (
                                                <DropdownMenuItem
                                                    key={tage}
                                                    onClick={() =>
                                                        extendLink(
                                                            link.id,
                                                            tage,
                                                        )
                                                    }
                                                >
                                                    +{tage}{' '}
                                                    {tage === 1
                                                        ? t('day')
                                                        : t('days')}
                                                </DropdownMenuItem>
                                            ))}
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </li>
                            ))}
                        </ul>
                    )}
                </Panel>
            </div>

            {/* Letzte Aktivitaeten */}
            <Panel
                title={t('recent_activities_title')}
                icon={<ActivityIcon />}
                bodyClassName="p-0"
            >
                {recentActivities.length === 0 ? (
                    <p className="p-5 text-small text-muted-foreground">
                        {t('recent_activities_empty')}
                    </p>
                ) : (
                    <ul>
                        {recentActivities.map((activity, idx) => {
                            const zeichen: Record<
                                string,
                                { icon: React.ReactNode; klasse: string }
                            > = {
                                pond_created: {
                                    icon: <FolderPlusIcon />,
                                    klasse: 'bg-erfolg-flaeche text-erfolg',
                                },
                                pond_deleted: {
                                    icon: <FolderMinusIcon />,
                                    klasse: 'bg-fehler-flaeche text-fehler',
                                },
                                file_uploaded: {
                                    icon: <FileUpIcon />,
                                    klasse: 'bg-info-flaeche text-info',
                                },
                                file_deleted: {
                                    icon: <FileMinusIcon />,
                                    klasse: 'bg-warnung-flaeche text-warnung',
                                },
                            };

                            const eintrag = zeichen[activity.type];

                            return (
                                <li
                                    key={idx}
                                    className="flex items-start gap-3 border-b border-border px-5 py-3.5 last:border-0"
                                >
                                    <IconTile
                                        variant="ruhig"
                                        className={cn(
                                            'rounded-full',
                                            eintrag?.klasse,
                                        )}
                                    >
                                        {eintrag?.icon ?? <ActivityIcon />}
                                    </IconTile>

                                    <div className="min-w-0 flex-1">
                                        <p className="text-body leading-snug text-foreground">
                                            {activity.description}
                                        </p>
                                        <p className="text-small text-muted-foreground">
                                            {relativ(activity.when)}
                                        </p>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </Panel>
        </>
    );
}
