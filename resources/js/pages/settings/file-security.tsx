import { FileIcon } from '@/components/file-icon';
import { IconTile } from '@/components/icon-tile';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import AppLayout from '@/layouts/app-layout';
import { formatBytes } from '@/lib/formatBytes';
import { cn } from '@/lib/utils';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import {
    AlertTriangle,
    Check,
    Clock,
    RefreshCw,
    Search,
    ShieldAlert,
    ShieldCheck,
    Trash2,
    TriangleAlertIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface LatestScan {
    status: string;
    message: string | null;
}

interface SecurityFile {
    id: number;
    name: string;
    extension: string;
    size: number;
    scan_status: 'infected' | 'failed' | 'pending';
    scanned_at: string | null;
    created_at: string;
    uploaded_by: string | null;
    pond: { id: number; name: string } | null;
    user: { id: number; name: string } | null;
    latest_scan: LatestScan | null;
}

interface PaginatedFiles {
    data: SecurityFile[];
    current_page: number;
    last_page: number;
    prev_page_url: string | null;
    next_page_url: string | null;
    total: number;
}

interface Counts {
    infected: number;
    failed: number;
    pending: number;
}

interface Overview {
    total: number;
    scanned: number;
    last_scan_at: string | null;
}

interface Filters {
    status: string | null;
    search: string | null;
}

interface FileSecurityProps {
    files: PaginatedFiles;
    counts: Counts;
    overview: Overview;
    clamav: { signature_age_days?: number; signature_date?: string } | null;
    filters: Filters;
}

function StatusBadge({ status }: { status: SecurityFile['scan_status'] }) {
    const { t } = useTranslation('settings');

    if (status === 'infected') {
        return (
            <Badge className="ps-status-fehler gap-1 px-2.5 py-1">
                <ShieldAlert className="size-3" />
                {t('file_security.badge_infected')}
            </Badge>
        );
    }

    if (status === 'failed') {
        return (
            <Badge className="ps-status-warnung gap-1 px-2.5 py-1">
                <AlertTriangle className="size-3" />
                {t('file_security.badge_failed')}
            </Badge>
        );
    }

    return (
        <Badge className="ps-status-info gap-1 px-2.5 py-1">
            <Clock className="size-3" />
            {t('file_security.badge_pending')}
        </Badge>
    );
}

export default function FileSecurity({
    files,
    counts,
    overview,
    clamav,
    filters,
}: FileSecurityProps) {
    const { t, i18n } = useTranslation('settings');
    const [search, setSearch] = useState(filters.search ?? '');
    const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: t('file_security.breadcrumb'), href: '/admin/file-security' },
    ];

    const total = counts.infected + counts.failed + counts.pending;
    const activeTab = filters.status ?? 'all';

    const navigate = (params: Record<string, string | null>) => {
        router.get(
            '/admin/file-security',
            Object.fromEntries(
                Object.entries({
                    status: filters.status,
                    search: filters.search,
                    ...params,
                }).filter(([, v]) => v != null && v !== ''),
            ),
            { preserveState: true, replace: true },
        );
    };

    const handleTabChange = (value: string) => {
        navigate({
            status: value === 'all' ? null : value,
            search: search || null,
        });
    };

    useEffect(() => {
        if (searchTimeout.current) clearTimeout(searchTimeout.current);
        searchTimeout.current = setTimeout(() => {
            navigate({ search: search || null });
        }, 300);
        return () => {
            if (searchTimeout.current) clearTimeout(searchTimeout.current);
        };
    }, [search]);

    const deleteFile = (fileId: number) => {
        router.delete(`/admin/file-security/${fileId}`, {
            preserveScroll: true,
        });
    };

    const rescanFile = (fileId: number) => {
        router.post(
            `/admin/file-security/${fileId}/rescan`,
            {},
            { preserveScroll: true },
        );
    };

    const uploaderName = (file: SecurityFile) =>
        file.user?.name ?? file.uploaded_by ?? '—';

    // Das Banner traegt die Lage der Installation: rot, sobald etwas
    // gefunden wurde, gelb, wenn Pruefungen fehlgeschlagen sind, sonst
    // gruen. Nur auf "infiziert" zu schauen hiesse, 66 misslungene
    // Pruefungen gruen zu melden.
    const lage: 'fehler' | 'warnung' | 'erfolg' =
        counts.infected > 0
            ? 'fehler'
            : counts.failed > 0
              ? 'warnung'
              : 'erfolg';

    const bannerFlaeche = {
        fehler: 'bg-fehler-flaeche',
        warnung: 'bg-warnung-flaeche',
        erfolg: 'bg-erfolg-flaeche',
    }[lage];

    const bannerSchrift = {
        fehler: 'text-fehler',
        warnung: 'text-warnung',
        erfolg: 'text-erfolg',
    }[lage];

    const bannerSchriftLeise = {
        fehler: 'text-fehler/80',
        warnung: 'text-warnung/80',
        erfolg: 'text-erfolg/80',
    }[lage];

    const signaturenAktuell =
        clamav != null && (clamav.signature_age_days ?? 99) <= 2;

    const reiter: { wert: string; text: string; anzahl: number }[] = [
        { wert: 'all', text: t('file_security.tab_all'), anzahl: total },
        {
            wert: 'infected',
            text: t('file_security.tab_infected'),
            anzahl: counts.infected,
        },
        {
            wert: 'failed',
            text: t('file_security.tab_failed'),
            anzahl: counts.failed,
        },
        {
            wert: 'pending',
            text: t('file_security.tab_pending'),
            anzahl: counts.pending,
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('file_security.title')} />

            <PageHeader
                title={t('file_security.title')}
                description={t('file_security.description')}
            />

            {/* Banner */}
            <div
                className={cn(
                    'flex flex-col gap-4 rounded-lg p-5 sm:flex-row sm:items-center',
                    bannerFlaeche,
                )}
            >
                <IconTile
                    variant="ruhig"
                    className={cn(
                        'size-11 bg-background [&>svg]:size-5',
                        bannerSchrift,
                    )}
                >
                    {lage === 'erfolg' ? <ShieldCheck /> : <ShieldAlert />}
                </IconTile>

                <div className="min-w-0 flex-1">
                    <p className={cn('text-h2', bannerSchrift)}>
                        {lage === 'fehler'
                            ? t('file_security.banner_infected', {
                                  count: counts.infected,
                              })
                            : lage === 'warnung'
                              ? t('file_security.banner_failed', {
                                    count: counts.failed,
                                })
                              : t('file_security.banner_clean', {
                                    scanned: overview.scanned,
                                    total: overview.total,
                                })}
                    </p>

                    <p className={cn('text-small', bannerSchriftLeise)}>
                        {counts.pending > 0 &&
                            `${t('file_security.banner_pending', {
                                count: counts.pending,
                            })} `}
                        {overview.last_scan_at &&
                            t('file_security.banner_last_scan', {
                                when: new Date(
                                    overview.last_scan_at,
                                ).toLocaleString(i18n.language, {
                                    day: '2-digit',
                                    month: '2-digit',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                }),
                            })}
                    </p>
                </div>

                <Badge
                    className={cn(
                        'shrink-0 gap-1.5 bg-background px-3 py-2 text-body',
                        signaturenAktuell
                            ? 'text-erfolg'
                            : 'text-muted-foreground',
                    )}
                >
                    {signaturenAktuell ? (
                        <Check className="size-3.5" />
                    ) : (
                        <Clock className="size-3.5" />
                    )}
                    {signaturenAktuell
                        ? t('file_security.signatures_current')
                        : t('file_security.signatures_unknown')}
                </Badge>
            </div>

            {/* Kennzahlen */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <StatCard
                    label={t('file_security.summary_infected')}
                    icon={<ShieldAlert />}
                    iconClassName="bg-fehler-flaeche text-fehler"
                    value={counts.infected}
                />
                <StatCard
                    label={t('file_security.summary_failed')}
                    icon={<AlertTriangle />}
                    iconClassName="bg-warnung-flaeche text-warnung"
                    value={counts.failed}
                />
                <StatCard
                    label={t('file_security.summary_pending')}
                    icon={<Clock />}
                    iconClassName="bg-info-flaeche text-info"
                    value={counts.pending}
                />
            </div>

            {/* Tabelle */}
            <Card className="gap-0 overflow-hidden py-0">
                <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="inline-flex w-fit items-center rounded-md bg-muted p-1">
                        {reiter.map((eintrag) => (
                            <button
                                key={eintrag.wert}
                                type="button"
                                onClick={() => handleTabChange(eintrag.wert)}
                                className={cn(
                                    'cursor-pointer rounded-sm px-3 py-1.5 text-small font-medium transition-colors',
                                    activeTab === eintrag.wert
                                        ? 'bg-background text-foreground shadow-sm'
                                        : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {eintrag.text} · {eintrag.anzahl}
                            </button>
                        ))}
                    </div>

                    <div className="relative sm:w-72">
                        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder={t('file_security.search_placeholder')}
                            className="pl-9"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                </div>

                <div className="overflow-x-auto border-t border-border">
                    <Table>
                        <TableHeader>
                            <TableRow className="hover:bg-transparent">
                                <TableHead className="pl-5">
                                    {t('file_security.col_status')}
                                </TableHead>
                                <TableHead>
                                    {t('file_security.col_file')}
                                </TableHead>
                                <TableHead>
                                    {t('file_security.col_pond')}
                                </TableHead>
                                <TableHead>
                                    {t('file_security.col_uploaded_by')}
                                </TableHead>
                                <TableHead>
                                    {t('file_security.col_size')}
                                </TableHead>
                                <TableHead>
                                    {t('file_security.col_finding')}
                                </TableHead>
                                <TableHead>
                                    {t('file_security.col_date')}
                                </TableHead>
                                <TableHead className="pr-5 text-right">
                                    <span className="sr-only">
                                        {t('file_security.col_actions')}
                                    </span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {files.data.length === 0 && (
                                <TableRow className="hover:bg-transparent">
                                    <TableCell
                                        colSpan={8}
                                        className="py-10 text-center text-muted-foreground"
                                    >
                                        {t('file_security.empty')}
                                    </TableCell>
                                </TableRow>
                            )}
                            {files.data.map((file) => (
                                <TableRow key={file.id}>
                                    <TableCell className="pl-5">
                                        <StatusBadge
                                            status={file.scan_status}
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <span className="flex items-center gap-3">
                                            <FileIcon
                                                extension={file.extension}
                                                className="size-7"
                                            />
                                            <span className="truncate text-body font-medium text-foreground">
                                                {file.name}.{file.extension}
                                            </span>
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-muted-foreground">
                                        {file.pond?.name ?? '—'}
                                    </TableCell>
                                    <TableCell className="text-muted-foreground">
                                        {uploaderName(file)}
                                    </TableCell>
                                    <TableCell className="ps-zahlen text-muted-foreground">
                                        {formatBytes(file.size)}
                                    </TableCell>
                                    <TableCell className="text-muted-foreground">
                                        {file.latest_scan?.message ? (
                                            <TooltipProvider>
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <span className="cursor-default">
                                                            {file.latest_scan
                                                                .message
                                                                .length > 45
                                                                ? file.latest_scan.message.slice(
                                                                      0,
                                                                      45,
                                                                  ) + '…'
                                                                : file
                                                                      .latest_scan
                                                                      .message}
                                                        </span>
                                                    </TooltipTrigger>
                                                    <TooltipContent className="max-w-sm break-words">
                                                        {
                                                            file.latest_scan
                                                                .message
                                                        }
                                                    </TooltipContent>
                                                </Tooltip>
                                            </TooltipProvider>
                                        ) : (
                                            '—'
                                        )}
                                    </TableCell>
                                    <TableCell className="ps-zahlen text-muted-foreground">
                                        {new Date(
                                            file.created_at,
                                        ).toLocaleDateString(i18n.language)}
                                    </TableCell>
                                    <TableCell className="pr-5">
                                        <div className="flex items-center justify-end gap-1">
                                            {(file.scan_status === 'pending' ||
                                                file.scan_status ===
                                                    'failed') && (
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    title={t(
                                                        'file_security.rescan_title',
                                                    )}
                                                    onClick={() =>
                                                        rescanFile(file.id)
                                                    }
                                                >
                                                    <RefreshCw className="size-4" />
                                                </Button>
                                            )}
                                            <AlertDialog>
                                                <AlertDialogTrigger asChild>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        className="text-muted-foreground hover:text-fehler"
                                                        title={t(
                                                            'file_security.delete_title',
                                                        )}
                                                    >
                                                        <Trash2 className="size-4" />
                                                    </Button>
                                                </AlertDialogTrigger>
                                                <AlertDialogContent>
                                                    <AlertDialogHeader className="items-center text-center">
                                                        <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-fehler-flaeche">
                                                            <TriangleAlertIcon className="size-6 text-fehler" />
                                                        </div>
                                                        <AlertDialogTitle>
                                                            {t(
                                                                'file_security.delete_dialog_title',
                                                            )}
                                                        </AlertDialogTitle>
                                                        <AlertDialogDescription>
                                                            <strong>
                                                                {file.name}.
                                                                {file.extension}
                                                            </strong>{' '}
                                                            {t(
                                                                'file_security.delete_dialog_description',
                                                            )}
                                                        </AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter>
                                                        <AlertDialogCancel>
                                                            {t(
                                                                'file_security.delete_cancel',
                                                            )}
                                                        </AlertDialogCancel>
                                                        <AlertDialogAction
                                                            className="bg-destructive text-white hover:bg-destructive dark:bg-destructive/60"
                                                            onClick={() =>
                                                                deleteFile(
                                                                    file.id,
                                                                )
                                                            }
                                                        >
                                                            {t(
                                                                'file_security.delete_confirm',
                                                            )}
                                                        </AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>

                {/* Pagination */}
                {files.last_page > 1 && (
                    <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-4 text-small text-muted-foreground">
                        <span>
                            {t('file_security.pagination', {
                                current: files.current_page,
                                last: files.last_page,
                                total: files.total,
                            })}
                        </span>
                        <div className="flex gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={!files.prev_page_url}
                                onClick={() =>
                                    files.prev_page_url &&
                                    router.get(files.prev_page_url)
                                }
                            >
                                {t('file_security.pagination_prev')}
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={!files.next_page_url}
                                onClick={() =>
                                    files.next_page_url &&
                                    router.get(files.next_page_url)
                                }
                            >
                                {t('file_security.pagination_next')}
                            </Button>
                        </div>
                    </div>
                )}
            </Card>
        </AppLayout>
    );
}
