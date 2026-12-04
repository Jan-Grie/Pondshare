'use client';

import { router, usePage } from '@inertiajs/react';
import { format, formatDistanceToNow, isPast } from 'date-fns';
import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import {
    ColumnDef,
    SortingState,
    flexRender,
    getCoreRowModel,
    getFilteredRowModel,
    getSortedRowModel,
    useReactTable,
} from '@tanstack/react-table';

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
    ArrowUpDown,
    Copy,
    Download,
    KeyRound,
    LinkIcon,
    Pencil,
    Search,
    Trash2Icon,
    TriangleAlertIcon,
    Upload,
    Users,
} from 'lucide-react';

import { getDateFnsLocale } from '@/lib/getDateFnsLocale';
import { cn } from '@/lib/utils';
import LinkDialog from '@/pages/ponds/LinkDialog';

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export interface PondLink {
    id: number;
    name: string;
    created_at: string;
    expires_at: string | null;
    has_password: boolean;
    can_download: boolean;
    can_upload: boolean;
    downloads: number;
    uploads: number;
    full_url: string;
    recipients?: {
        id?: number;
        email: string;
        name?: string | null;
        sent_at?: string | null;
        last_opened_at?: string | null;
        open_count?: number;
        revoked?: boolean;
    }[];
}

interface Props {
    pondId: number;
    canWrite?: boolean;
    forcePasswordForLinks: boolean;
    forceExpirationDate: boolean;
    minLengthPassword: number;
    maxLinkDuration: number;
}

type Filter = 'aktiv' | 'abgelaufen' | 'alle';

/** "pondshare.example/s/k7Qm…" statt der vollen Adresse mit Schema. */
function kurzeAdresse(url: string): string {
    const ohneSchema = url.replace(/^https?:\/\//, '');

    return ohneSchema.length > 34 ? `${ohneSchema.slice(0, 34)}…` : ohneSchema;
}

// -----------------------------------------------------------------------------
// Component
// -----------------------------------------------------------------------------

export default function PondLinksTable({
    pondId,
    canWrite = true,
    forcePasswordForLinks,
    forceExpirationDate,
    minLengthPassword,
    maxLinkDuration,
}: Props) {
    const { t, i18n } = useTranslation();
    const locale = getDateFnsLocale(i18n.language);
    const page = usePage();
    const links = (page.props.links as { items: PondLink[] })?.items ?? [];

    const [sorting, setSorting] = React.useState<SortingState>([]);
    const [globalFilter, setGlobalFilter] = React.useState('');
    const [filter, setFilter] = React.useState<Filter>('aktiv');

    React.useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const gesucht =
            params.get('link') ??
            params.get('share_link') ??
            params.get('q') ??
            '';

        setGlobalFilter(gesucht);

        // Wird ein bestimmter Link angesteuert, darf ihn der Reiter nicht
        // verstecken, bloss weil er abgelaufen ist.
        if (gesucht) {
            setFilter('alle');
        }
    }, []);

    const abgelaufen = (link: PondLink) =>
        link.expires_at !== null && isPast(new Date(link.expires_at));

    const sichtbar = React.useMemo(() => {
        if (filter === 'alle') return links;

        return links.filter((link) =>
            filter === 'abgelaufen' ? abgelaufen(link) : !abgelaufen(link),
        );
    }, [links, filter]);

    const deleteLink = (id: number) => {
        router.delete(`/ponds/${pondId}/links/${id}`, {
            preserveScroll: true,
            onSuccess: () => {
                toast.success(t('ponds:details.links.deleted'));
                router.reload({ only: ['links'] });
            },
            onError: () => toast.error(t('ponds:details.links.delete_failed')),
        });
    };

    const sortableHeader =
        (labelKey: string) =>
        ({ column }: any) => (
            <button
                type="button"
                className="inline-flex cursor-pointer items-center gap-1.5 hover:text-foreground"
                onClick={() =>
                    column.toggleSorting(column.getIsSorted() === 'asc')
                }
            >
                {t(labelKey)}
                <ArrowUpDown className="size-3.5" />
            </button>
        );

    const columns: ColumnDef<PondLink>[] = [
        {
            accessorKey: 'name',
            header: sortableHeader('ponds:details.links.table.link'),
            cell: ({ row }) => (
                <div className="min-w-0">
                    <div className="truncate text-body font-semibold text-foreground">
                        {row.original.name}
                    </div>
                    <div className="truncate text-small text-muted-foreground">
                        {kurzeAdresse(row.original.full_url)}
                    </div>
                </div>
            ),
        },

        {
            id: 'capabilities',
            header: t('ponds:details.links.table.capabilities'),
            cell: ({ row }) => {
                const link = row.original;
                return (
                    <div className="flex flex-wrap gap-1.5">
                        {link.can_download && (
                            <Badge className="ps-status-marke gap-1 px-2.5 py-1">
                                <Download className="size-3" />
                                {t('ponds:details.links.cap_download_short')}
                            </Badge>
                        )}
                        {link.can_upload && (
                            <Badge className="ps-status-marke gap-1 px-2.5 py-1">
                                <Upload className="size-3" />
                                {t('ponds:details.links.cap_upload_short')}
                            </Badge>
                        )}
                    </div>
                );
            },
        },

        {
            accessorKey: 'created_at',
            header: sortableHeader('ponds:details.links.table.created_at'),
            cell: ({ getValue }) => (
                <span className="ps-zahlen text-muted-foreground">
                    {format(new Date(getValue() as string), 'dd.MM.yyyy')}
                </span>
            ),
        },

        {
            accessorKey: 'expires_at',
            header: sortableHeader('ponds:details.links.table.expires_at'),
            cell: ({ getValue }) => {
                const wert = getValue() as string | null;

                if (!wert) {
                    return (
                        <span className="text-muted-foreground">
                            {t('ponds:details.links.never_expires')}
                        </span>
                    );
                }

                const datum = new Date(wert);

                return (
                    <span className="flex items-baseline gap-2">
                        <span className="ps-zahlen text-foreground">
                            {format(datum, 'dd.MM.yyyy')}
                        </span>
                        <span className="text-small text-muted-foreground">
                            {formatDistanceToNow(datum, {
                                addSuffix: true,
                                locale,
                            })}
                        </span>
                    </span>
                );
            },
        },

        {
            accessorKey: 'has_password',
            header: t('ponds:details.links.table.protection'),
            cell: ({ getValue }) =>
                getValue() ? (
                    <Badge className="ps-status-erfolg gap-1 px-2.5 py-1">
                        <KeyRound className="size-3" />
                        {t('ponds:details.links.field_password')}
                    </Badge>
                ) : (
                    <span className="text-muted-foreground">
                        {t('ponds:details.links.no_protection')}
                    </span>
                ),
        },

        {
            id: 'recipients',
            header: t('ponds:details.recipients.column'),
            cell: ({ row }) => {
                const active = (row.original.recipients ?? []).filter(
                    (r) => !r.revoked,
                );

                if (active.length === 0) {
                    return <span className="text-muted-foreground">–</span>;
                }

                const opened = active.filter((r) => r.last_opened_at).length;

                return (
                    <span
                        className="flex items-center gap-1.5 text-small text-muted-foreground"
                        title={active.map((r) => r.email).join(', ')}
                    >
                        <Users className="size-3.5" />
                        {t('ponds:details.recipients.summary', {
                            total: active.length,
                            opened,
                        })}
                    </span>
                );
            },
        },

        {
            id: 'usage',
            header: t('ponds:details.links.table.usage'),
            cell: ({ row }) => {
                const link = row.original;
                return (
                    <div className="flex gap-3 text-small text-muted-foreground">
                        {link.can_download && (
                            <span
                                className="flex items-center gap-1"
                                title={t(
                                    'ponds:details.links.cap_download_short',
                                )}
                            >
                                <Download className="size-3.5" />
                                <span className="ps-zahlen">
                                    {link.downloads}
                                </span>
                            </span>
                        )}
                        {link.can_upload && (
                            <span
                                className="flex items-center gap-1"
                                title={t(
                                    'ponds:details.links.cap_upload_short',
                                )}
                            >
                                <Upload className="size-3.5" />
                                <span className="ps-zahlen">
                                    {link.uploads}
                                </span>
                            </span>
                        )}
                    </div>
                );
            },
        },

        {
            id: 'actions',
            header: () => (
                <span className="sr-only">
                    {t('ponds:details.links.table.actions')}
                </span>
            ),
            cell: ({ row }) => {
                const link = row.original;

                return (
                    <div className="flex items-center justify-end gap-1">
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                                navigator.clipboard.writeText(link.full_url);
                                toast.success(t('ponds:details.links.copied'));
                            }}
                        >
                            <Copy className="size-3.5" />
                            {t('ponds:details.links.copy_short')}
                        </Button>

                        {canWrite && (
                            <LinkDialog
                                pondId={pondId}
                                link={link}
                                forcePasswordForLinks={forcePasswordForLinks}
                                forceExpirationDate={forceExpirationDate}
                                minLengthPassword={minLengthPassword}
                                maxLinkDuration={maxLinkDuration}
                                trigger={
                                    <Button
                                        size="icon-sm"
                                        variant="ghost"
                                        title={t('common:actions.edit')}
                                    >
                                        <Pencil className="size-4" />
                                    </Button>
                                }
                            />
                        )}

                        {canWrite && (
                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <Button
                                        size="icon-sm"
                                        variant="ghost"
                                        title={t('common:actions.delete')}
                                    >
                                        <Trash2Icon className="size-4" />
                                    </Button>
                                </AlertDialogTrigger>

                                <AlertDialogContent>
                                    <AlertDialogHeader className="items-center text-center">
                                        <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-fehler-flaeche">
                                            <TriangleAlertIcon className="size-6 text-fehler" />
                                        </div>
                                        <AlertDialogTitle>
                                            {t(
                                                'ponds:details.links.delete_title',
                                            )}
                                        </AlertDialogTitle>
                                        <AlertDialogDescription>
                                            {t(
                                                'ponds:details.links.delete_description',
                                                { name: link.name },
                                            )}
                                        </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                        <AlertDialogCancel>
                                            {t('common:actions.cancel')}
                                        </AlertDialogCancel>
                                        <AlertDialogAction
                                            className="bg-destructive text-white hover:bg-destructive/90"
                                            onClick={() => deleteLink(link.id)}
                                        >
                                            {t('common:actions.delete')}
                                        </AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        )}
                    </div>
                );
            },
        },
    ];

    const table = useReactTable({
        data: sichtbar,
        columns,
        state: { sorting, globalFilter },
        onSortingChange: setSorting,
        onGlobalFilterChange: setGlobalFilter,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
    });

    const filterKnoepfe: { wert: Filter; text: string }[] = [
        { wert: 'aktiv', text: t('ponds:details.links.filter.active') },
        { wert: 'abgelaufen', text: t('ponds:details.links.filter.expired') },
        { wert: 'alle', text: t('ponds:details.links.filter.all') },
    ];

    return (
        <div className="space-y-4">
            <Card className="gap-0 overflow-hidden py-0">
                <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="inline-flex w-fit items-center rounded-md bg-muted p-1">
                        {filterKnoepfe.map((knopf) => (
                            <button
                                key={knopf.wert}
                                type="button"
                                onClick={() => setFilter(knopf.wert)}
                                className={cn(
                                    'cursor-pointer rounded-sm px-3 py-1.5 text-small font-medium transition-colors',
                                    filter === knopf.wert
                                        ? 'bg-background text-foreground shadow-sm'
                                        : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {knopf.text}
                            </button>
                        ))}
                    </div>

                    <div className="relative sm:w-72">
                        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder={t(
                                'ponds:details.links.search_placeholder',
                            )}
                            value={globalFilter}
                            onChange={(e) => setGlobalFilter(e.target.value)}
                            className="pl-9"
                        />
                    </div>
                </div>

                <div className="overflow-x-auto border-t border-border">
                    <Table>
                        <TableHeader>
                            {table.getHeaderGroups().map((hg) => (
                                <TableRow
                                    key={hg.id}
                                    className="hover:bg-transparent"
                                >
                                    {hg.headers.map((header) => (
                                        <TableHead
                                            key={header.id}
                                            className="first:pl-5 last:pr-5"
                                        >
                                            {header.isPlaceholder
                                                ? null
                                                : flexRender(
                                                      header.column.columnDef
                                                          .header,
                                                      header.getContext(),
                                                  )}
                                        </TableHead>
                                    ))}
                                </TableRow>
                            ))}
                        </TableHeader>
                        <TableBody>
                            {table.getRowModel().rows.length ? (
                                table.getRowModel().rows.map((row) => (
                                    <TableRow key={row.id}>
                                        {row.getVisibleCells().map((cell) => (
                                            <TableCell
                                                key={cell.id}
                                                className="first:pl-5 last:pr-5"
                                            >
                                                {flexRender(
                                                    cell.column.columnDef.cell,
                                                    cell.getContext(),
                                                )}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow className="hover:bg-transparent">
                                    <TableCell
                                        colSpan={columns.length}
                                        className="py-10 text-center text-muted-foreground"
                                    >
                                        {t('ponds:details.links.empty')}
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            </Card>

            {/* Hinweis aus dem App-Design: Empfaenger brauchen kein Konto. */}
            <div className="flex items-start gap-3 rounded-lg bg-muted p-5">
                <LinkIcon className="mt-0.5 size-[18px] shrink-0 text-muted-foreground" />
                <div className="space-y-1">
                    <p className="text-body font-semibold text-foreground">
                        {t('ponds:details.links.no_account_title')}
                    </p>
                    <p className="text-body text-muted-foreground">
                        {t('ponds:details.links.no_account_text')}
                    </p>
                </div>
            </div>
        </div>
    );
}
