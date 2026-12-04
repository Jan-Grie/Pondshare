'use client';

import { format } from 'date-fns';
import * as React from 'react';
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
import { Button } from '@/components/ui/button';
import {
    ChevronRight,
    CornerLeftUp,
    Download,
    Eye as EyeIcon,
    Folder as FolderIcon,
    Home,
    ShieldAlert,
    ShieldCheck,
    ShieldEllipsis,
    ShieldOff,
    ShieldX,
    Trash2Icon,
    TriangleAlertIcon,
} from 'lucide-react';

import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';

import { DownloadSingleFileButton } from '@/components/download-single-file';
import { useFolderTree, useResetMissingPath } from '@/hooks/use-folder-tree';
import { formatBytes } from '@/lib/formatBytes';
import { getFileIconPath } from '@/lib/getIconPath';
import type { FileItem } from '@/pages/ponds/PondFilesTable';
import { download as downloadFileRoute } from '@/routes/files';

interface Props {
    pondId: number;
    files: FileItem[];
    canWrite?: boolean;
    onDeleteFile: (id: number) => void;
    onPreview: (file: FileItem) => void;
    /** Meldet den geöffneten Ordner nach aussen — der Upload nutzt ihn als Ziel. */
    onPathChange?: (path: string) => void;
}

export default function PondFilesBrowser({
    pondId,
    files,
    canWrite = true,
    onDeleteFile,
    onPreview,
    onPathChange,
}: Props) {
    const { t } = useTranslation();

    // "" ist die Wurzel des Ponds.
    const [path, setPath] = React.useState('');

    React.useEffect(() => {
        onPathChange?.(path);
    }, [path, onPathChange]);

    const { prefix, subfolders, filesHere, parentPath, crumbs } = useFolderTree(
        files,
        path,
    );

    useResetMissingPath(files, path, setPath);

    // Das Kontextmenü kann nicht selbst einen AlertDialog öffnen — Radix
    // schliesst das Menü beim Klick und nimmt den Dialog mit. Deshalb merkt
    // sich die Komponente die Datei und zeigt den Dialog ausserhalb.
    const [pendingDelete, setPendingDelete] = React.useState<FileItem | null>(
        null,
    );

    const sortedFiles = React.useMemo(
        () => [...filesHere].sort((a, b) => a.name.localeCompare(b.name)),
        [filesHere],
    );

    /** Ordner als ZIP — packt auch alle Unterordner mit. */
    const downloadFolder = (folderPath: string) => {
        window.location.href = `/ponds/${pondId}/download-zip?folder=${encodeURIComponent(folderPath)}`;
    };

    const scanBadge = (status: string) => {
        const common = 'h-4 w-4';
        if (status === 'clean')
            return <ShieldCheck className={`${common} text-erfolg`} />;
        if (status === 'infected')
            return <ShieldX className={`${common} text-destructive`} />;
        if (status === 'pending')
            return (
                <ShieldEllipsis className={`${common} text-muted-foreground`} />
            );
        // Kein Scanner eingerichtet — kein Grund fuer ein Warnsymbol.
        if (status === 'skipped')
            return (
                <ShieldOff className={`${common} text-muted-foreground/60`} />
            );
        return <ShieldAlert className={`${common} text-warnung`} />;
    };

    return (
        <div className="rounded-2xl border bg-background p-4">
            {/* Breadcrumb */}
            <div className="mb-3 flex flex-wrap items-center gap-1 text-sm">
                <button
                    type="button"
                    onClick={() => setPath('')}
                    className="flex items-center gap-1 rounded px-2 py-1 hover:bg-accent"
                >
                    <Home className="h-4 w-4" />
                    {t('ponds:details.browser.root')}
                </button>

                {crumbs.map((crumb, i) => (
                    <React.Fragment key={i}>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        <button
                            type="button"
                            onClick={() =>
                                setPath(crumbs.slice(0, i + 1).join('/'))
                            }
                            className={`rounded px-2 py-1 hover:bg-accent ${
                                i === crumbs.length - 1
                                    ? 'font-medium'
                                    : 'text-muted-foreground'
                            }`}
                        >
                            {crumb}
                        </button>
                    </React.Fragment>
                ))}
            </div>

            {subfolders.length === 0 && sortedFiles.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">
                    {t('ponds:details.browser.empty_folder')}
                </p>
            )}

            <div className="divide-y">
                {/* Eine Ebene höher — die vertraute ".."-Zeile aus Dateimanagern. */}
                {parentPath !== null && (
                    <button
                        type="button"
                        onClick={() => setPath(parentPath)}
                        className="flex w-full items-center gap-3 py-3 text-left hover:bg-accent/40"
                    >
                        <CornerLeftUp className="h-7 w-7 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 flex-1 truncate text-muted-foreground">
                            {t('ponds:details.browser.up')}
                        </span>
                    </button>
                )}

                {/* Ordner zuerst */}
                {subfolders.map((folder) => (
                    <ContextMenu key={folder.name}>
                        <ContextMenuTrigger asChild>
                            <button
                                type="button"
                                onClick={() => setPath(prefix + folder.name)}
                                className="flex w-full items-center gap-3 py-3 text-left hover:bg-accent/40"
                            >
                                <FolderIcon className="h-7 w-7 shrink-0 text-muted-foreground" />
                                <span className="min-w-0 flex-1 truncate font-medium">
                                    {folder.name}
                                </span>
                                <span className="shrink-0 text-sm text-muted-foreground">
                                    {t('ponds:details.browser.file_count', {
                                        count: folder.count,
                                    })}
                                </span>
                                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                            </button>
                        </ContextMenuTrigger>
                        <ContextMenuContent>
                            <ContextMenuItem
                                onSelect={() => setPath(prefix + folder.name)}
                            >
                                <FolderIcon className="mr-2 h-4 w-4" />
                                {t('ponds:details.browser.open')}
                            </ContextMenuItem>
                            <ContextMenuSeparator />
                            <ContextMenuItem
                                onSelect={() =>
                                    downloadFolder(prefix + folder.name)
                                }
                            >
                                <Download className="mr-2 h-4 w-4" />
                                {t('ponds:details.browser.download_folder')}
                            </ContextMenuItem>
                        </ContextMenuContent>
                    </ContextMenu>
                ))}

                {/* Dann Dateien */}
                {sortedFiles.map((file) => (
                    <ContextMenu key={file.id}>
                        <ContextMenuTrigger asChild>
                            <div className="flex items-center gap-3 py-3">
                                <img
                                    src={getFileIconPath(file.extension)}
                                    alt={file.extension}
                                    className="h-7 w-7 shrink-0"
                                />

                                <span className="min-w-0 flex-1 truncate">
                                    {file.name}
                                </span>

                                {file.previewable && (
                                    <button
                                        type="button"
                                        onClick={() => onPreview(file)}
                                        title={t('ponds:details.preview')}
                                        className="shrink-0 text-erfolg hover:text-erfolg"
                                    >
                                        <EyeIcon className="h-4 w-4" />
                                    </button>
                                )}

                                <span
                                    className="shrink-0"
                                    title={file.scan_status}
                                >
                                    {scanBadge(file.scan_status)}
                                </span>

                                <span className="hidden shrink-0 text-sm text-muted-foreground sm:inline">
                                    {formatBytes(file.size)}
                                </span>

                                <span className="hidden shrink-0 text-sm text-muted-foreground md:inline">
                                    {format(
                                        new Date(file.uploaded_at),
                                        'dd.MM.yyyy',
                                    )}
                                </span>

                                <div className="flex shrink-0 gap-1">
                                    <DownloadSingleFileButton
                                        fileId={file.id}
                                        disabled={
                                            file.scan_status === 'infected'
                                        }
                                    />

                                    {canWrite && (
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button
                                                    size="icon"
                                                    variant="ghost"
                                                >
                                                    <Trash2Icon className="h-4 w-4" />
                                                </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader className="items-center text-center">
                                                    <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/20 dark:bg-destructive/35">
                                                        <TriangleAlertIcon className="size-6 text-destructive" />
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
                                                        {t(
                                                            'common:actions.cancel',
                                                        )}
                                                    </AlertDialogCancel>
                                                    <AlertDialogAction
                                                        className="bg-destructive text-white hover:bg-destructive/90"
                                                        onClick={() =>
                                                            onDeleteFile(
                                                                file.id,
                                                            )
                                                        }
                                                    >
                                                        {t(
                                                            'common:actions.delete',
                                                        )}
                                                    </AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    )}
                                </div>
                            </div>
                        </ContextMenuTrigger>

                        <ContextMenuContent>
                            {file.previewable && (
                                <ContextMenuItem
                                    onSelect={() => onPreview(file)}
                                >
                                    <EyeIcon className="mr-2 h-4 w-4" />
                                    {t('ponds:details.preview')}
                                </ContextMenuItem>
                            )}

                            <ContextMenuItem
                                disabled={file.scan_status === 'infected'}
                                onSelect={() => {
                                    window.location.href =
                                        downloadFileRoute.url(file.id);
                                }}
                            >
                                <Download className="mr-2 h-4 w-4" />
                                {t('ponds:details.browser.download')}
                            </ContextMenuItem>

                            {canWrite && (
                                <>
                                    <ContextMenuSeparator />
                                    <ContextMenuItem
                                        variant="destructive"
                                        onSelect={() => setPendingDelete(file)}
                                    >
                                        <Trash2Icon className="mr-2 h-4 w-4" />
                                        {t('common:actions.delete')}
                                    </ContextMenuItem>
                                </>
                            )}
                        </ContextMenuContent>
                    </ContextMenu>
                ))}
            </div>

            {/* Löschen aus dem Kontextmenü — ausserhalb, damit Radix den Dialog
          nicht zusammen mit dem Menü schliesst. */}
            <AlertDialog
                open={pendingDelete !== null}
                onOpenChange={(open) => !open && setPendingDelete(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader className="items-center text-center">
                        <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/20 dark:bg-destructive/35">
                            <TriangleAlertIcon className="size-6 text-destructive" />
                        </div>
                        <AlertDialogTitle>
                            {t('ponds:details.delete_file_title')}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('ponds:details.delete_file_message', {
                                name: pendingDelete?.name ?? '',
                            })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            {t('common:actions.cancel')}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive text-white hover:bg-destructive/90"
                            onClick={() => {
                                if (pendingDelete)
                                    onDeleteFile(pendingDelete.id);
                                setPendingDelete(null);
                            }}
                        >
                            {t('common:actions.delete')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
