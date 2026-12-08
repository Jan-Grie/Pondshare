'use client';

import {
    ColumnDef,
    ColumnFiltersState,
    flexRender,
    getCoreRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    SortingState,
    useReactTable,
} from '@tanstack/react-table';
import * as React from 'react';

import { Button } from '@/components/ui/button';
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
    TooltipTrigger,
} from '@/components/ui/tooltip';
import {
    ArrowUpDown,
    Eye as EyeIcon,
    Folder as FolderIcon,
    RefreshCcw,
    Search,
    ShieldAlert,
    ShieldCheck,
    ShieldEllipsis,
    ShieldOff,
    ShieldX,
    Trash2Icon,
    TriangleAlertIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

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

import { DownloadSingleFileButton } from '@/components/download-single-file';
import { FileIcon } from '@/components/file-icon';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { formatBytes } from '@/lib/formatBytes';

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export interface FileItem {
    id: number;
    name: string;
    /** Folder inside the pond; empty string means the pond root. */
    folder?: string;
    human_size: string;
    uploaded_at: string;
    uploader: string | null;
    extension: string;
    mime_type: string;
    scan_status: string;
    size: number;
    path: string;
    previewable: boolean;
}

interface Props {
    files: FileItem[];
    canWrite?: boolean;
    onDeleteFile: (id: number) => void;
    onPreview: (file: FileItem) => void;
    showNewFilesBanner: boolean;
    onReloadFiles: () => Promise<void>;
    /** Sits right of the filter field: view switch and "as ZIP". Comes
     *  from the pond page, because both concern the pond and not the
     *  table. */
    toolbar?: React.ReactNode;
}

/** Column header that can be clicked — plain, not a button. */
export function SortButton({ column, label }: { column: any; label: string }) {
    return (
        <button
            type="button"
            className="inline-flex cursor-pointer items-center gap-1.5 hover:text-foreground"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
        >
            {label}
            <ArrowUpDown className="size-3.5" />
        </button>
    );
}

// -----------------------------------------------------------------------------
// Component
// -----------------------------------------------------------------------------

export default function PondFilesTable({
    files,
    canWrite = true,
    onDeleteFile,
    onPreview,
    showNewFilesBanner,
    onReloadFiles,
    toolbar,
}: Props) {
    const { t } = useTranslation();
    const [isReloading, setIsReloading] = React.useState(false);
    const [sorting, setSorting] = React.useState<SortingState>([]);
    const [columnFilters, setColumnFilters] =
        React.useState<ColumnFiltersState>([]);
    const [globalFilter, setGlobalFilter] = React.useState('');
    const handleReloadClick = async () => {
        setIsReloading(true);
        await onReloadFiles(); // Router.reload kommt aus der Parent-Komponente
        setIsReloading(false);
    };

    React.useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const q = params.get('file') ?? params.get('q') ?? '';
        setGlobalFilter(q);

        // TODO: clear the search param so a reload does not filter again.
    }, []);

    // The result is shown as a pill with a word rather than an icon alone:
    // "scanned" reads at a glance, a shield does not. The full sentence
    // stays attached as a tooltip.
    const scanIconMap: Record<string, React.ReactNode> = Object.fromEntries(
        (
            [
                ['pending', ShieldEllipsis, 'ps-status-info'],
                ['clean', ShieldCheck, 'ps-status-erfolg'],
                ['infected', ShieldAlert, 'ps-status-fehler'],
                ['failed', ShieldX, 'ps-status-warnung'],
                // Muted, not warning: nothing went wrong, there simply is
                // no scanner set up.
                ['skipped', ShieldOff, 'ps-status-neutral'],
            ] as const
        ).map(([status, Zeichen, klasse]) => [
            status,
            <Tooltip key={status}>
                <TooltipTrigger asChild>
                    <Badge className={`${klasse} gap-1 px-2.5 py-1`}>
                        <Zeichen className="size-3" />
                        {t(`ponds:details.scan_short.${status}`)}
                    </Badge>
                </TooltipTrigger>
                <TooltipContent>
                    <p>{t(`ponds:details.scan.${status}`)}</p>
                </TooltipContent>
            </Tooltip>,
        ]),
    );

    // ----------------------------------------------------------------------------
    // Column definitions
    // ----------------------------------------------------------------------------

    const columns: ColumnDef<FileItem>[] = [
        {
            accessorKey: 'name',
            header: ({ column }) => (
                <SortButton
                    column={column}
                    label={t('ponds:details.table.name')}
                />
            ),
            // The folder sits as a small line above the file name instead
            // of in a column of its own, which keeps the table narrow.
            sortingFn: (a, b) => {
                const fa = `${a.original.folder ?? ''}/${a.original.name}`;
                const fb = `${b.original.folder ?? ''}/${b.original.name}`;
                return fa.localeCompare(fb);
            },
            cell: ({ row }) => {
                const file = row.original;
                return (
                    <div className="flex items-center gap-3">
                        <FileIcon extension={file.extension} />

                        <Tooltip>
                            <TooltipTrigger asChild>
                                <span className="grid min-w-0">
                                    {file.folder && (
                                        <span className="flex items-center gap-1 truncate text-small text-muted-foreground">
                                            <FolderIcon className="size-3 shrink-0" />
                                            {file.folder}
                                        </span>
                                    )}
                                    <span className="truncate text-body font-medium text-foreground">
                                        {file.name}
                                    </span>
                                </span>
                            </TooltipTrigger>
                            <TooltipContent>
                                {file.folder
                                    ? `${file.folder}/${file.name}`
                                    : file.name}
                            </TooltipContent>
                        </Tooltip>
                    </div>
                );
            },
        },

        {
            accessorKey: 'size',
            header: ({ column }) => (
                <SortButton
                    column={column}
                    label={t('ponds:details.table.size')}
                />
            ),
            cell: ({ getValue }) => (
                <span className="ps-zahlen text-muted-foreground">
                    {formatBytes(getValue() as number)}
                </span>
            ),
        },
        {
            accessorKey: 'scan_status',
            header: ({ column }) => (
                <SortButton
                    column={column}
                    label={t('ponds:details.table.scan_status')}
                />
            ),
            cell: ({ getValue }) => scanIconMap[getValue() as string] ?? null,
        },
        {
            accessorKey: 'uploaded_at',
            header: ({ column }) => (
                <SortButton
                    column={column}
                    label={t('ponds:details.table.uploaded_at')}
                />
            ),
            cell: ({ getValue }) => {
                const v = getValue();
                const d = new Date(v as string);
                return (
                    <span className="ps-zahlen text-muted-foreground">
                        {isNaN(d.getTime()) ? '—' : d.toLocaleString()}
                    </span>
                );
            },
        },

        {
            accessorKey: 'uploader',
            header: t('ponds:details.table.uploaded_by'),
            cell: ({ getValue }) => (
                <span className="text-muted-foreground">
                    {(getValue() as string) ?? ''}
                </span>
            ),
        },

        {
            id: 'actions',
            header: () => (
                <span className="sr-only">
                    {t('ponds:details.table.actions')}
                </span>
            ),
            cell: ({ row }) => {
                const file = row.original;
                return (
                    <div className="flex items-center justify-end gap-1">
                        {file.previewable && (
                            <Button
                                size="icon-sm"
                                variant="ghost"
                                onClick={() => onPreview(file)}
                                title={t('ponds:details.preview')}
                            >
                                <EyeIcon className="size-4" />
                            </Button>
                        )}

                        <DownloadSingleFileButton
                            fileId={file.id}
                            disabled={file.scan_status === 'infected'}
                        />

                        {/* DELETE FILE */}
                        {canWrite && (
                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <Button size="icon-sm" variant="ghost">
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
                                                'ponds:details.delete_file_title',
                                            )}
                                        </AlertDialogTitle>

                                        <AlertDialogDescription>
                                            {t(
                                                'ponds:details.delete_file_message',
                                                { name: file.name },
                                            )}
                                        </AlertDialogDescription>
                                    </AlertDialogHeader>

                                    <AlertDialogFooter>
                                        <AlertDialogCancel>
                                            {t('common:actions.cancel')}
                                        </AlertDialogCancel>

                                        <AlertDialogAction
                                            className="bg-destructive text-white hover:bg-destructive dark:bg-destructive/60"
                                            onClick={() =>
                                                onDeleteFile(file.id)
                                            }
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

    // ----------------------------------------------------------------------------
    // Table state
    // ----------------------------------------------------------------------------

    const table = useReactTable({
        data: files,
        columns,
        state: { sorting, columnFilters, globalFilter },
        onSortingChange: setSorting,
        onColumnFiltersChange: setColumnFilters,
        onGlobalFilterChange: setGlobalFilter,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        autoResetPageIndex: false,
    });

    const total = table.getFilteredRowModel().rows.length;
    const { pageSize, pageIndex } = table.getState().pagination;

    const start = total === 0 ? 0 : pageIndex * pageSize + 1;
    const end = Math.min((pageIndex + 1) * pageSize, total);

    // ----------------------------------------------------------------------------
    // Render
    // ----------------------------------------------------------------------------

    return (
        <Card className="gap-0 overflow-hidden py-0">
            {/* Toolbar: filter on the left, view and ZIP on the right */}
            <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative sm:w-72">
                    <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        placeholder={t(
                            'ponds:details.table.filter_placeholder',
                        )}
                        value={globalFilter}
                        onChange={(e) => setGlobalFilter(e.target.value)}
                        className="pl-9"
                    />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {showNewFilesBanner && (
                        <Button
                            size="icon"
                            variant="outline"
                            className="animate-bounce transition hover:bg-muted"
                            onClick={handleReloadClick}
                            disabled={isReloading}
                            title={t('ponds:details.reload_files')}
                        >
                            <RefreshCcw
                                className={`size-4 ${isReloading ? 'animate-spin' : ''}`}
                            />
                        </Button>
                    )}

                    {toolbar}
                </div>
            </div>

            {/* TABLE */}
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
                                    {t('ponds:details.table.no_files')}
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* FOOTER / PAGINATION */}
            <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-4 text-small text-muted-foreground">
                <span>
                    {total === 0
                        ? t('common:pagination.empty')
                        : t('common:pagination.showing', { start, end, total })}
                </span>

                <div className="flex gap-2">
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
    );
}
