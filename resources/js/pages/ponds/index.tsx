'use client';

import { Head, Link, router, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';

import {
    ColumnDef,
    flexRender,
    getCoreRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    SortingState,
    useReactTable,
} from '@tanstack/react-table';

import AppLayout from '@/layouts/app-layout';
import { BreadcrumbItem } from '@/types';

import { Button } from '@/components/ui/button';

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';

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
    EllipsisVertical,
    Link2,
    Plus,
    Search,
    SquareArrowOutUpRight,
    Trash2Icon,
    TriangleAlertIcon,
} from 'lucide-react';

import { PondTile } from '@/components/icon-tile';
import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatBytes } from '@/lib/formatBytes';
import { cn } from '@/lib/utils';
import { VisibilityBadge } from '@/pages/dashboard/card-list';
import NewPondDialog from '@/pages/ponds/NewPondDialog';
import { useTranslation } from 'react-i18next';

// Wayfinder routes
import { destroy, index as pondsIndex, show } from '@/routes/ponds';

interface Pond {
    id: number;
    name: string;
    description: string;
    created_at: string;
    files_count: number;
    size_bytes: number;
    shared_links_count: number;
    is_owner: boolean;
    visibility: 'private' | 'team';
}

type Filter = 'alle' | 'team' | 'private';

export default function MyPonds() {
    const { t, i18n } = useTranslation();

    const breadcrumbs: BreadcrumbItem[] = [
        { title: t('ponds:title'), href: pondsIndex().url },
    ];

    const { ponds } = usePage<{ ponds: Pond[] }>().props;

    const [globalFilter, setGlobalFilter] = useState('');
    const [sorting, setSorting] = useState<SortingState>([]);
    const [filter, setFilter] = useState<Filter>('alle');
    const [zuLoeschen, setZuLoeschen] = useState<Pond | null>(null);

    const sichtbar = useMemo(
        () =>
            filter === 'alle'
                ? ponds
                : ponds.filter((pond) => pond.visibility === filter),
        [ponds, filter],
    );

    const columns: ColumnDef<Pond>[] = [
        {
            accessorKey: 'name',
            header: ({ column }) => (
                <button
                    type="button"
                    className="inline-flex cursor-pointer items-center gap-1.5 hover:text-foreground"
                    onClick={() =>
                        column.toggleSorting(column.getIsSorted() === 'asc')
                    }
                >
                    {t('ponds:table.name')}
                    <ArrowUpDown className="size-3.5" />
                </button>
            ),
            cell: ({ row }) => (
                <Link
                    href={show.url(row.original.id)}
                    className="group flex items-center gap-3"
                >
                    <PondTile />
                    <span className="truncate text-body font-semibold text-foreground group-hover:underline">
                        {row.original.name}
                    </span>
                </Link>
            ),
        },
        {
            accessorKey: 'visibility',
            header: t('ponds:visibility.label'),
            cell: ({ row }) => (
                <VisibilityBadge visibility={row.original.visibility} />
            ),
        },
        {
            accessorKey: 'files_count',
            header: t('ponds:table.files'),
            cell: ({ getValue }) => (
                <span className="ps-zahlen">{getValue() as number}</span>
            ),
        },
        {
            accessorKey: 'size_bytes',
            header: t('ponds:table.size'),
            cell: ({ getValue }) => (
                <span className="ps-zahlen">
                    {formatBytes(getValue() as number)}
                </span>
            ),
        },
        {
            accessorKey: 'shared_links_count',
            header: t('ponds:links_column'),
            cell: ({ getValue }) => (
                <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Link2 className="size-3.5" />
                    <span className="ps-zahlen text-foreground">
                        {getValue() as number}
                    </span>
                </span>
            ),
        },
        {
            accessorKey: 'created_at',
            header: t('ponds:table.created_at'),
            cell: ({ getValue }) => {
                const raw = getValue();

                if (!raw || typeof raw !== 'string') {
                    return '—';
                }

                const date = new Date(raw);
                if (isNaN(date.getTime())) {
                    return '—';
                }

                return (
                    <span className="ps-zahlen text-muted-foreground">
                        {date.toLocaleDateString(i18n.language)}
                    </span>
                );
            },
        },
        {
            id: 'actions',
            header: () => <span className="sr-only">{t('ponds:actions')}</span>,
            cell: ({ row }) => (
                <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="icon-sm" asChild>
                        <Link
                            href={`${show.url(row.original.id)}?tab=links`}
                            aria-label={t('ponds:links_column')}
                        >
                            <Link2 className="size-4" />
                        </Link>
                    </Button>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t('ponds:actions')}
                            >
                                <EllipsisVertical className="size-4" />
                            </Button>
                        </DropdownMenuTrigger>

                        <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                                <Link href={show.url(row.original.id)}>
                                    <SquareArrowOutUpRight className="size-4" />
                                    {t('ponds:details.title')}
                                </Link>
                            </DropdownMenuItem>

                            <DropdownMenuItem
                                variant="destructive"
                                onSelect={() => setZuLoeschen(row.original)}
                            >
                                <Trash2Icon className="size-4" />
                                {t('ponds:delete_confirm_yes')}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            ),
        },
    ];

    const table = useReactTable({
        data: sichtbar,
        columns,
        state: { globalFilter, sorting },
        onGlobalFilterChange: setGlobalFilter,
        onSortingChange: setSorting,
        getCoreRowModel: getCoreRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
    });

    const total = table.getFilteredRowModel().rows.length;

    const filterKnoepfe: { wert: Filter; text: string }[] = [
        { wert: 'alle', text: t('ponds:filter.all') },
        { wert: 'team', text: t('ponds:visibility.badge_team') },
        { wert: 'private', text: t('ponds:visibility.badge_private') },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('ponds:title')} />

            <PageHeader
                title={t('ponds:title')}
                description={t('ponds:subtitle_explainer')}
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

            <Card className="gap-0 overflow-hidden py-0">
                <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    {/* Segmentschalter wie im App-Design */}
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
                            placeholder={t('ponds:search_placeholder')}
                            value={globalFilter}
                            onChange={(e) => setGlobalFilter(e.target.value)}
                            className="pl-9"
                        />
                    </div>
                </div>

                <div className="overflow-x-auto border-t border-border">
                    <Table>
                        <TableHeader>
                            {table.getHeaderGroups().map((headerGroup) => (
                                <TableRow
                                    key={headerGroup.id}
                                    className="hover:bg-transparent"
                                >
                                    {headerGroup.headers.map((header) => (
                                        <TableHead
                                            key={header.id}
                                            className="first:pl-5 last:pr-5"
                                        >
                                            {flexRender(
                                                header.column.columnDef.header,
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
                                        {t('ponds:no_entries_found')}
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-4 text-small text-muted-foreground">
                    <span>{t('ponds:count_ponds', { count: total })}</span>

                    <div className="flex items-center gap-2">
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => table.previousPage()}
                            disabled={!table.getCanPreviousPage()}
                        >
                            {t('common:actions.previous')}
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => table.nextPage()}
                            disabled={!table.getCanNextPage()}
                        >
                            {t('common:actions.next')}
                        </Button>
                    </div>
                </div>
            </Card>

            <AlertDialog
                open={zuLoeschen !== null}
                onOpenChange={(offen) => !offen && setZuLoeschen(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader className="items-center text-center">
                        <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-fehler-flaeche">
                            <TriangleAlertIcon className="size-6 text-fehler" />
                        </div>
                        <AlertDialogTitle>
                            {t('ponds:delete_confirm_title')}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('ponds:delete_confirm_message')}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            {t('ponds:cancel')}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive text-white hover:bg-destructive dark:bg-destructive/60"
                            onClick={() =>
                                zuLoeschen &&
                                router.delete(destroy.url(zuLoeschen.id))
                            }
                        >
                            {t('ponds:delete_confirm_yes')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </AppLayout>
    );
}
