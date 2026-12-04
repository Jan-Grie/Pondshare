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
import { FileIcon } from '@/components/file-icon';
import { IconTile } from '@/components/icon-tile';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { useFolderTree, useResetMissingPath } from '@/hooks/use-folder-tree';
import { formatBytes } from '@/lib/formatBytes';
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
    /** Ansichtswechsel und "Als ZIP" aus der Pond-Seite. */
    toolbar?: React.ReactNode;
}

export default function PondFilesBrowser({
    pondId,
    files,
    canWrite = true,
    onDeleteFile,
    onPreview,
    onPathChange,
    toolbar,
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

    // Pille mit Wort statt blossem Schild - dieselbe Sprache wie in der
    // Listenansicht.
    const scanBadge = (status: string) => {
        const [Zeichen, klasse] =
            status === 'clean'
                ? [ShieldCheck, 'ps-status-erfolg']
                : status === 'infected'
                  ? [ShieldX, 'ps-status-fehler']
                  : status === 'pending'
                    ? [ShieldEllipsis, 'ps-status-info']
                    : status === 'skipped'
                      ? // Kein Scanner eingerichtet - kein Grund fuer eine Warnung.
                        [ShieldOff, 'ps-status-neutral']
                      : [ShieldAlert, 'ps-status-warnung'];

        return (
            <Badge className={`${klasse} gap-1 px-2.5 py-1`}>
                <Zeichen className="size-3" />
                {t(`ponds:details.scan_short.${status}`)}
            </Badge>
        );
    };

    return (
        <Card className="gap-0 overflow-hidden py-0">
            {/* Werkzeugleiste: Pfad links, Ansicht und ZIP rechts */}
            <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-wrap items-center gap-1 text-body">
                    <button
                        type="button"
                        onClick={() => setPath('')}
                        className="flex cursor-pointer items-center gap-1.5 rounded-sm px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                        <Home className="size-4" />
                        {t('ponds:details.browser.root')}
                    </button>

                    {crumbs.map((crumb, i) => (
                        <React.Fragment key={i}>
                            <ChevronRight className="size-4 text-muted-foreground" />
                            <button
                                type="button"
                                onClick={() =>
                                    setPath(crumbs.slice(0, i + 1).join('/'))
                                }
                                className={`cursor-pointer rounded-sm px-2 py-1 hover:bg-muted ${
                                    i === crumbs.length - 1
                                        ? 'font-semibold text-foreground'
                                        : 'text-muted-foreground'
                                }`}
                            >
                                {crumb}
                            </button>
                        </React.Fragment>
                    ))}
                </div>

                {toolbar && (
                    <div className="flex flex-wrap items-center gap-2">
                        {toolbar}
                    </div>
                )}
            </div>

            {subfolders.length === 0 && sortedFiles.length === 0 && (
                <p className="border-t border-border py-10 text-center text-muted-foreground">
                    {t('ponds:details.browser.empty_folder')}
                </p>
            )}

            <div className="divide-y divide-border border-t border-border">
                {/* Eine Ebene höher — die vertraute ".."-Zeile aus Dateimanagern. */}
                {parentPath !== null && (
                    <button
                        type="button"
                        onClick={() => setPath(parentPath)}
                        className="flex w-full cursor-pointer items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-muted/60"
                    >
                        <CornerLeftUp className="size-5 shrink-0 text-muted-foreground" />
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
                                className="flex w-full cursor-pointer items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-muted/60"
                            >
                                <IconTile>
                                    <FolderIcon />
                                </IconTile>
                                <span className="min-w-0 flex-1 truncate text-body font-semibold text-foreground">
                                    {folder.name}
                                </span>
                                <span className="shrink-0 text-small text-muted-foreground">
                                    {t('ponds:details.browser.file_count', {
                                        count: folder.count,
                                    })}
                                </span>
                                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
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
                            <div className="flex items-center gap-3 px-5 py-3.5">
                                <FileIcon extension={file.extension} />

                                <span className="min-w-0 flex-1 truncate text-body font-medium text-foreground">
                                    {file.name}
                                </span>

                                <span
                                    className="hidden shrink-0 sm:inline"
                                    title={file.scan_status}
                                >
                                    {scanBadge(file.scan_status)}
                                </span>

                                <span className="hidden shrink-0 text-small ps-zahlen text-muted-foreground sm:inline">
                                    {formatBytes(file.size)}
                                </span>

                                <span className="hidden shrink-0 text-small ps-zahlen text-muted-foreground md:inline">
                                    {format(
                                        new Date(file.uploaded_at),
                                        'dd.MM.yyyy',
                                    )}
                                </span>

                                <div className="flex shrink-0 items-center gap-1">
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
                                        disabled={
                                            file.scan_status === 'infected'
                                        }
                                    />

                                    {canWrite && (
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="ghost"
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
                        <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-fehler-flaeche">
                            <TriangleAlertIcon className="size-6 text-fehler" />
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
        </Card>
    );
}
