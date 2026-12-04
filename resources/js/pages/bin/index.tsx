'use client';

import { FileIcon } from '@/components/file-icon';
import { IconTile, PondTile } from '@/components/icon-tile';
import { PageHeader } from '@/components/page-header';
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
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import AppLayout from '@/layouts/app-layout';
import { formatBytes } from '@/lib/formatBytes';
import { cn } from '@/lib/utils';
import { index } from '@/routes/bin';
import {
    forceDelete as forceDeleteFile,
    restore as RestoreFile,
} from '@/routes/bin/files';
import {
    forceDelete as forceDeletePond,
    restore as RestorePond,
} from '@/routes/bin/ponds';
import { type BreadcrumbItem } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { Clock, Trash2, TriangleAlertIcon, Undo2Icon } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

interface TrashedPond {
    id: number;
    name: string;
    size: number;
    deleted_at: string;
    owner: string | null;
}

interface TrashedFile {
    id: number;
    name: string;
    extension: string;
    pond_name: string;
    size: number;
    deleted_at: string;
    owner: string | null;
}

//Helperfunction to calculate the expiration date (deleted_at + 30 days)
function getDeletionExpiry(deleted_at: string) {
    const deletedDate = new Date(deleted_at);
    deletedDate.setDate(deletedDate.getDate() + 30);
    return deletedDate;
}

export default function TrashPage() {
    const {
        trashedPonds,
        trashedFiles,
        totalPondSize,
        totalFileSize,
        totalSize,
    } = usePage<{
        trashedPonds: TrashedPond[];
        trashedFiles: TrashedFile[];
        totalPondSize: number;
        totalFileSize: number;
        totalSize: number;
    }>().props;

    const { t, i18n } = useTranslation();

    const breadcrumbs: BreadcrumbItem[] = [
        {
            title: t('bin:heading'),
            href: index().url,
        },
    ];

    const [tab, setTab] = React.useState<'ponds' | 'files'>('ponds');
    const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
    const [deleteTarget, setDeleteTarget] = React.useState<null | {
        type: 'pond' | 'file';
        id: number;
        name: string;
    }>(null);

    //Pagination States
    const [pondPage, setPondPage] = React.useState(0);
    const [filePage, setFilePage] = React.useState(0);
    const itemsPerPage = 10;

    const paginatedPonds = trashedPonds.slice(
        pondPage * itemsPerPage,
        (pondPage + 1) * itemsPerPage,
    );

    const paginatedFiles = trashedFiles.slice(
        filePage * itemsPerPage,
        (filePage + 1) * itemsPerPage,
    );

    const restorePond = (pondId: number) => {
        router.post(
            RestorePond.url(pondId),
            {},
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () =>
                    toast.success(t('bin:toast.pond_restored'), {
                        duration: 5000,
                    }),
                onError: () =>
                    toast.error(t('bin:toast.pond_restore_error'), {
                        duration: 5000,
                    }),
            },
        );
    };

    const deletePond = (pondId: number) => {
        router.delete(forceDeletePond.url(pondId), {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () =>
                toast.success(t('bin:toast.pond_deleted_permanently'), {
                    duration: 5000,
                }),
            onError: () =>
                toast.error(t('bin:toast.pond_delete_error'), {
                    duration: 5000,
                }),
        });
    };

    const restoreFile = (fileId: number) => {
        router.post(
            RestoreFile.url(fileId),
            {},
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () =>
                    toast.success(t('bin:toast.file_restored'), {
                        duration: 5000,
                    }),
                onError: () =>
                    toast.error(t('bin:toast.file_delete_error'), {
                        duration: 5000,
                    }),
            },
        );
    };

    const deleteFile = (fileId: number) => {
        router.delete(forceDeleteFile.url(fileId), {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () =>
                toast.success(t('bin:toast.file_deleted_permanently'), {
                    duration: 5000,
                }),
            onError: () =>
                toast.error(t('bin:toast.file_delete_error'), {
                    duration: 5000,
                }),
        });
    };

    const leeren = () =>
        router.delete(index().url, {
            preserveScroll: true,
            onSuccess: () =>
                toast.success(t('bin:toast.emptied'), { duration: 5000 }),
        });

    const datum = (wert: string) =>
        new Date(wert).toLocaleDateString(i18n.language);

    /** Die Pille mit dem Tag, an dem der Eintrag endgueltig verschwindet. */
    const ablaufPille = (deletedAt: string) => (
        <Badge className="ps-status-neutral gap-1 px-2.5 py-1">
            <Clock className="size-3" />
            {getDeletionExpiry(deletedAt).toLocaleDateString(i18n.language)}
        </Badge>
    );

    const reiter: { wert: 'ponds' | 'files'; text: string; anzahl: number }[] =
        [
            {
                wert: 'ponds',
                text: t('bin:tabs.ponds'),
                anzahl: trashedPonds.length,
            },
            {
                wert: 'files',
                text: t('bin:tabs.files'),
                anzahl: trashedFiles.length,
            },
        ];

    const belegt = tab === 'ponds' ? totalPondSize : totalFileSize;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('bin:heading')} />

            <PageHeader
                title={t('bin:heading')}
                actions={
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button
                                variant="outline"
                                size="lg"
                                disabled={
                                    totalSize === 0 &&
                                    trashedPonds.length === 0 &&
                                    trashedFiles.length === 0
                                }
                            >
                                <Trash2 className="size-4" />
                                {t('bin:actions.empty')}
                            </Button>
                        </AlertDialogTrigger>

                        <AlertDialogContent>
                            <AlertDialogHeader className="items-center text-center">
                                <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-fehler-flaeche">
                                    <TriangleAlertIcon className="size-6 text-fehler" />
                                </div>
                                <AlertDialogTitle>
                                    {t('bin:confirm_empty.title')}
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                    {t('bin:confirm_empty.message')}
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>
                                    {t('common:actions.cancel')}
                                </AlertDialogCancel>
                                <AlertDialogAction
                                    className="bg-destructive text-white hover:bg-destructive dark:bg-destructive/60"
                                    onClick={leeren}
                                >
                                    {t('bin:actions.empty')}
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                }
            />

            {/* Hinweis, wie lange etwas liegen bleibt */}
            <div className="flex items-start gap-3 rounded-lg bg-muted p-5">
                <Clock className="mt-0.5 size-[18px] shrink-0 text-muted-foreground" />
                <p className="text-body text-muted-foreground">
                    {t('bin:retention_hint')}
                </p>
            </div>

            <Card className="gap-0 overflow-hidden py-0">
                <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="inline-flex w-fit items-center rounded-md bg-muted p-1">
                        {reiter.map((eintrag) => (
                            <button
                                key={eintrag.wert}
                                type="button"
                                onClick={() => setTab(eintrag.wert)}
                                className={cn(
                                    'cursor-pointer rounded-sm px-3 py-1.5 text-small font-medium transition-colors',
                                    tab === eintrag.wert
                                        ? 'bg-background text-foreground shadow-sm'
                                        : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {eintrag.text} · {eintrag.anzahl}
                            </button>
                        ))}
                    </div>

                    <span className="text-small text-muted-foreground">
                        {t('bin:occupied', { size: formatBytes(belegt) })}
                    </span>
                </div>

                {tab === 'ponds' ? (
                    <>
                        <div className="overflow-x-auto border-t border-border">
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead className="pl-5">
                                            {t('bin:table.pond_name')}
                                        </TableHead>
                                        <TableHead>
                                            {t('bin:table.size')}
                                        </TableHead>
                                        <TableHead>
                                            {t('bin:table.deleted_at')}
                                        </TableHead>
                                        <TableHead>
                                            {t('bin:table.owner')}
                                        </TableHead>
                                        <TableHead>
                                            {t('bin:table.expires_at')}
                                        </TableHead>
                                        <TableHead className="pr-5 text-right">
                                            <span className="sr-only">
                                                {t('bin:table.actions')}
                                            </span>
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {paginatedPonds.map((pond) => (
                                        <TableRow key={pond.id}>
                                            <TableCell className="pl-5">
                                                <span className="flex items-center gap-3">
                                                    <PondTile />
                                                    <span className="truncate text-body font-semibold text-foreground">
                                                        {pond.name}
                                                    </span>
                                                </span>
                                            </TableCell>
                                            <TableCell className="ps-zahlen text-muted-foreground">
                                                {formatBytes(pond.size)}
                                            </TableCell>
                                            <TableCell className="ps-zahlen text-muted-foreground">
                                                {datum(pond.deleted_at)}
                                            </TableCell>
                                            <TableCell className="text-muted-foreground">
                                                {pond.owner ?? '—'}
                                            </TableCell>
                                            <TableCell>
                                                {ablaufPille(pond.deleted_at)}
                                            </TableCell>
                                            <TableCell className="pr-5">
                                                <div className="flex items-center justify-end gap-3">
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            restorePond(pond.id)
                                                        }
                                                    >
                                                        <Undo2Icon className="size-3.5" />
                                                        {t(
                                                            'bin:actions.restore',
                                                        )}
                                                    </Button>

                                                    <button
                                                        type="button"
                                                        className="cursor-pointer text-small font-medium text-fehler hover:underline"
                                                        onClick={() => {
                                                            setDeleteTarget({
                                                                type: 'pond',
                                                                id: pond.id,
                                                                name: pond.name,
                                                            });
                                                            setDeleteDialogOpen(
                                                                true,
                                                            );
                                                        }}
                                                    >
                                                        {t(
                                                            'bin:actions.delete_permanently',
                                                        )}
                                                    </button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}

                                    {trashedPonds.length === 0 && (
                                        <TableRow className="hover:bg-transparent">
                                            <TableCell colSpan={6}>
                                                <EmptyState
                                                    title={t(
                                                        'bin:empty.ponds_title',
                                                    )}
                                                    text={t(
                                                        'bin:empty.ponds_text',
                                                    )}
                                                />
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        <Pagination
                            page={pondPage}
                            setPage={setPondPage}
                            total={trashedPonds.length}
                            itemsPerPage={itemsPerPage}
                        />
                    </>
                ) : (
                    <>
                        <div className="overflow-x-auto border-t border-border">
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead className="pl-5">
                                            {t('bin:table.file_name')}
                                        </TableHead>
                                        <TableHead>
                                            {t('bin:table.pond_name')}
                                        </TableHead>
                                        <TableHead>
                                            {t('bin:table.size')}
                                        </TableHead>
                                        <TableHead>
                                            {t('bin:table.deleted_at')}
                                        </TableHead>
                                        <TableHead>
                                            {t('bin:table.owner')}
                                        </TableHead>
                                        <TableHead>
                                            {t('bin:table.expires_at')}
                                        </TableHead>
                                        <TableHead className="pr-5 text-right">
                                            <span className="sr-only">
                                                {t('bin:table.actions')}
                                            </span>
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {paginatedFiles.map((file) => (
                                        <TableRow key={file.id}>
                                            <TableCell className="pl-5">
                                                <span className="flex items-center gap-3">
                                                    <FileIcon
                                                        extension={
                                                            file.extension
                                                        }
                                                    />
                                                    <span className="truncate text-body font-medium text-foreground">
                                                        {file.name}
                                                    </span>
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-muted-foreground">
                                                {file.pond_name}
                                            </TableCell>
                                            <TableCell className="ps-zahlen text-muted-foreground">
                                                {formatBytes(file.size)}
                                            </TableCell>
                                            <TableCell className="ps-zahlen text-muted-foreground">
                                                {datum(file.deleted_at)}
                                            </TableCell>
                                            <TableCell className="text-muted-foreground">
                                                {file.owner ?? '—'}
                                            </TableCell>
                                            <TableCell>
                                                {ablaufPille(file.deleted_at)}
                                            </TableCell>
                                            <TableCell className="pr-5">
                                                <div className="flex items-center justify-end gap-3">
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            restoreFile(file.id)
                                                        }
                                                    >
                                                        <Undo2Icon className="size-3.5" />
                                                        {t(
                                                            'bin:actions.restore',
                                                        )}
                                                    </Button>

                                                    <button
                                                        type="button"
                                                        className="cursor-pointer text-small font-medium text-fehler hover:underline"
                                                        onClick={() => {
                                                            setDeleteTarget({
                                                                type: 'file',
                                                                id: file.id,
                                                                name: file.name,
                                                            });
                                                            setDeleteDialogOpen(
                                                                true,
                                                            );
                                                        }}
                                                    >
                                                        {t(
                                                            'bin:actions.delete_permanently',
                                                        )}
                                                    </button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}

                                    {trashedFiles.length === 0 && (
                                        <TableRow className="hover:bg-transparent">
                                            <TableCell colSpan={7}>
                                                <EmptyState
                                                    title={t(
                                                        'bin:empty.files_title',
                                                    )}
                                                    text={t(
                                                        'bin:empty.files_text',
                                                    )}
                                                />
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        <Pagination
                            page={filePage}
                            setPage={setFilePage}
                            total={trashedFiles.length}
                            itemsPerPage={itemsPerPage}
                        />
                    </>
                )}
            </Card>

            <AlertDialog
                open={deleteDialogOpen}
                onOpenChange={setDeleteDialogOpen}
            >
                <AlertDialogContent>
                    <AlertDialogHeader className="items-center text-center">
                        <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-fehler-flaeche">
                            <TriangleAlertIcon className="size-6 text-fehler" />
                        </div>

                        <AlertDialogTitle>
                            {t('bin:confirm_delete.title')}
                        </AlertDialogTitle>

                        <AlertDialogDescription>
                            {t('bin:confirm_delete.message')}
                        </AlertDialogDescription>
                    </AlertDialogHeader>

                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            {t('common:actions.cancel')}
                        </AlertDialogCancel>

                        <AlertDialogAction
                            className="bg-destructive text-white hover:bg-destructive dark:bg-destructive/60"
                            onClick={() => {
                                if (!deleteTarget) return;

                                if (deleteTarget.type === 'pond') {
                                    deletePond(deleteTarget.id);
                                } else {
                                    deleteFile(deleteTarget.id);
                                }

                                setDeleteDialogOpen(false);
                            }}
                        >
                            {t('bin:actions.delete_permanently')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </AppLayout>
    );
}

/** Leerer Zustand mitten in der Tabelle, so wie im App-Design gezeigt. */
function EmptyState({ title, text }: { title: string; text: string }) {
    return (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
            <IconTile variant="ruhig" className="size-12 [&>svg]:size-5">
                <Trash2 />
            </IconTile>
            <div className="space-y-1">
                <p className="text-body font-semibold text-foreground">
                    {title}
                </p>
                <p className="max-w-sm text-body text-muted-foreground">
                    {text}
                </p>
            </div>
        </div>
    );
}

function Pagination({
    page,
    setPage,
    total,
    itemsPerPage,
}: {
    page: number;
    setPage: React.Dispatch<React.SetStateAction<number>>;
    total: number;
    itemsPerPage: number;
}) {
    const { t } = useTranslation();

    if (total <= itemsPerPage) {
        return null;
    }

    return (
        <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-4 text-small text-muted-foreground">
            <span>
                {t('common:pagination.showing', {
                    start: page * itemsPerPage + 1,
                    end: Math.min((page + 1) * itemsPerPage, total),
                    total,
                })}
            </span>

            <div className="flex gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.max(p - 1, 0))}
                    disabled={page === 0}
                >
                    {t('common:actions.previous')}
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={(page + 1) * itemsPerPage >= total}
                >
                    {t('common:actions.next')}
                </Button>
            </div>
        </div>
    );
}
