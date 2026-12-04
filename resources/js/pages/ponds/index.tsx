'use client';

import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import React, { useState } from 'react';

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
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';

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

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
    Loader2,
    Plus,
    Search,
    SquareArrowOutUpRight,
    Trash2Icon,
    TriangleAlertIcon,
    Users,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { formatBytes } from '@/lib/formatBytes';
import { useTranslation } from 'react-i18next';

// Wayfinder routes
import { destroy, index as pondsIndex, show, store } from '@/routes/ponds';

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

export default function MyPonds() {
    const { t } = useTranslation();

    const breadcrumbs: BreadcrumbItem[] = [
        { title: t('ponds:title'), href: pondsIndex().url },
    ];

    const { ponds } = usePage<{ ponds: Pond[] }>().props;

    const [open, setOpen] = useState(false);
    const [globalFilter, setGlobalFilter] = useState('');
    const [sorting, setSorting] = useState<SortingState>([]);

    const { data, setData, post, processing, errors, reset } = useForm<{
        name: string;
        visibility: 'private' | 'team';
        team_permission: 'read' | 'write';
    }>({ name: '', visibility: 'private', team_permission: 'write' });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();

        post(store.url(), {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                reset();
                setOpen(false);
            },
        });
    };

    const columns: ColumnDef<Pond>[] = [
        {
            accessorKey: 'name',
            header: ({ column }) => (
                <Button
                    variant="ghost"
                    onClick={() =>
                        column.toggleSorting(column.getIsSorted() === 'asc')
                    }
                >
                    {t('ponds:table.name')}{' '}
                    <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
            ),
            cell: ({ row }) => (
                <div className="flex items-center gap-1">
                    <Link
                        href={show.url(row.original.id)}
                        className="flex items-center gap-1 hover:underline"
                    >
                        {row.original.name}
                        <SquareArrowOutUpRight className="h-4 w-4 text-muted-foreground" />
                    </Link>
                    {row.original.visibility === 'team' && (
                        <Badge
                            variant="outline"
                            className="ml-1 gap-1 text-xs font-normal text-muted-foreground"
                        >
                            <Users className="h-3 w-3" />
                            {t('ponds:visibility.badge_team')}
                        </Badge>
                    )}
                    {!row.original.is_owner &&
                        row.original.visibility !== 'team' && (
                            <Badge
                                variant="outline"
                                className="ml-1 gap-1 text-xs font-normal text-muted-foreground"
                            >
                                <Users className="h-3 w-3" />
                                {t('ponds:shared_with_me')}
                            </Badge>
                        )}
                </div>
            ),
        },
        {
            accessorKey: 'files_count',
            header: t('ponds:table.files'),
        },
        {
            accessorKey: 'size_bytes',
            header: t('ponds:table.size'),
            cell: ({ getValue }) => formatBytes(getValue() as number),
        },
        {
            accessorKey: 'shared_links_count',
            header: t('ponds:table.shared_links'),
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

                return date.toLocaleDateString();
            },
        },
        {
            id: 'actions',
            header: t('ponds:table.actions'),
            cell: ({ row }) => (
                <AlertDialog>
                    <AlertDialogTrigger asChild>
                        <Button size="icon" variant="ghost">
                            <Trash2Icon className="h-4 w-4" />
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader className="items-center text-center">
                            <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/20 dark:bg-destructive/35">
                                <TriangleAlertIcon className="size-6 text-destructive" />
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
                                    router.delete(destroy.url(row.original.id))
                                }
                            >
                                {t('ponds:delete_confirm_yes')}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            ),
        },
    ];

    const table = useReactTable({
        data: ponds,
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
    const { pageIndex, pageSize } = table.getState().pagination;

    const start = total === 0 ? 0 : pageIndex * pageSize + 1;
    const end = Math.min((pageIndex + 1) * pageSize, total);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('ponds:title')} />

            <div className="space-y-6 p-4">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold">{t('ponds:title')}</h1>
                    <p className="text-muted-foreground">
                        {t('ponds:subtitle', { count: ponds.length })}
                    </p>

                    <div className="flex items-center justify-between">
                        <Dialog open={open} onOpenChange={setOpen}>
                            <DialogTrigger asChild>
                                <Button className="mt-2">
                                    <Plus className="mr-2 h-4 w-4" />
                                    {t('ponds:create_button')}
                                </Button>
                            </DialogTrigger>

                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>
                                        {t('ponds:dialog_title')}
                                    </DialogTitle>
                                    <DialogDescription>
                                        {t('ponds:dialog_text')}
                                    </DialogDescription>
                                </DialogHeader>

                                <form onSubmit={submit} className="space-y-4">
                                    <div>
                                        <Label htmlFor="name">
                                            {t('ponds:name')}
                                        </Label>
                                        <Input
                                            aria-invalid={!!errors.name}
                                            id="name"
                                            name="name"
                                            value={data.name}
                                            onChange={(e) =>
                                                setData('name', e.target.value)
                                            }
                                        />
                                        {errors.name && (
                                            <div className="text-sm text-fehler">
                                                {errors.name}
                                            </div>
                                        )}
                                    </div>

                                    <div className="space-y-2">
                                        <Label>
                                            {t('ponds:visibility.label')}
                                        </Label>

                                        <div className="grid gap-2">
                                            <label
                                                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                                                    data.visibility ===
                                                    'private'
                                                        ? 'border-primary bg-accent/40'
                                                        : 'hover:bg-accent/20'
                                                }`}
                                            >
                                                <input
                                                    type="radio"
                                                    name="visibility"
                                                    className="mt-1"
                                                    checked={
                                                        data.visibility ===
                                                        'private'
                                                    }
                                                    onChange={() =>
                                                        setData(
                                                            'visibility',
                                                            'private',
                                                        )
                                                    }
                                                />
                                                <span className="grid gap-0.5">
                                                    <span className="text-sm font-medium">
                                                        {t(
                                                            'ponds:visibility.private_title',
                                                        )}
                                                    </span>
                                                    <span className="text-xs text-muted-foreground">
                                                        {t(
                                                            'ponds:visibility.private_hint',
                                                        )}
                                                    </span>
                                                </span>
                                            </label>

                                            <label
                                                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                                                    data.visibility === 'team'
                                                        ? 'border-primary bg-accent/40'
                                                        : 'hover:bg-accent/20'
                                                }`}
                                            >
                                                <input
                                                    type="radio"
                                                    name="visibility"
                                                    className="mt-1"
                                                    checked={
                                                        data.visibility ===
                                                        'team'
                                                    }
                                                    onChange={() =>
                                                        setData(
                                                            'visibility',
                                                            'team',
                                                        )
                                                    }
                                                />
                                                <span className="grid gap-0.5">
                                                    <span className="text-sm font-medium">
                                                        {t(
                                                            'ponds:visibility.team_title',
                                                        )}
                                                    </span>
                                                    <span className="text-xs text-muted-foreground">
                                                        {t(
                                                            'ponds:visibility.team_hint',
                                                        )}
                                                    </span>
                                                </span>
                                            </label>
                                        </div>

                                        {data.visibility === 'team' && (
                                            <div className="flex items-center gap-2 pt-1 pl-3">
                                                <input
                                                    id="team_readonly"
                                                    type="checkbox"
                                                    checked={
                                                        data.team_permission ===
                                                        'read'
                                                    }
                                                    onChange={(e) =>
                                                        setData(
                                                            'team_permission',
                                                            e.target.checked
                                                                ? 'read'
                                                                : 'write',
                                                        )
                                                    }
                                                />
                                                <Label
                                                    htmlFor="team_readonly"
                                                    className="text-xs font-normal text-muted-foreground"
                                                >
                                                    {t(
                                                        'ponds:visibility.team_readonly',
                                                    )}
                                                </Label>
                                            </div>
                                        )}

                                        <p className="text-xs text-muted-foreground">
                                            {t(
                                                'ponds:visibility.changeable_later',
                                            )}
                                        </p>
                                    </div>

                                    <DialogFooter>
                                        <DialogClose asChild>
                                            <Button
                                                variant="outline"
                                                type="button"
                                            >
                                                {t('ponds:cancel')}
                                            </Button>
                                        </DialogClose>

                                        <Button
                                            type="submit"
                                            disabled={processing}
                                        >
                                            {processing && (
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            )}
                                            {t('ponds:create')}
                                        </Button>
                                    </DialogFooter>
                                </form>
                            </DialogContent>
                        </Dialog>

                        <div className="relative max-w-sm">
                            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                placeholder={t('ponds:search_placeholder')}
                                value={globalFilter}
                                onChange={(e) =>
                                    setGlobalFilter(e.target.value)
                                }
                                className="pl-10"
                            />
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto rounded-md border">
                    <Table>
                        <TableHeader>
                            {table.getHeaderGroups().map((headerGroup) => (
                                <TableRow key={headerGroup.id}>
                                    {headerGroup.headers.map((header) => (
                                        <TableHead key={header.id}>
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
                                            <TableCell key={cell.id}>
                                                {flexRender(
                                                    cell.column.columnDef.cell,
                                                    cell.getContext(),
                                                )}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell
                                        colSpan={columns.length}
                                        className="py-4 text-center"
                                    >
                                        {t('ponds:no_entries_found')}
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>

                <div className="flex items-center justify-between py-4 text-sm text-muted-foreground">
                    <div>
                        {total === 0
                            ? t('ponds:pagination_no_entries')
                            : t('ponds:pagination_showing', {
                                  start,
                                  end,
                                  total,
                              })}
                    </div>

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
            </div>
        </AppLayout>
    );
}
