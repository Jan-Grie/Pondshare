import { FileIcon } from '@/components/file-icon';
import { IconTile } from '@/components/icon-tile';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { useFolderTree, useResetMissingPath } from '@/hooks/use-folder-tree';
import { formatBytes } from '@/lib/formatBytes';
import { downloadFile, downloadZip } from '@/routes/shares';
import {
    ChevronRight,
    CornerLeftUp,
    Download,
    Eye,
    Folder as FolderIcon,
    Home,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface ShareFile {
    id: number;
    name: string;
    folder?: string;
    extension: string;
    mime_type: string;
    previewable: boolean;
    size: number;
}

interface Props {
    token: string;
    files: ShareFile[];
    selectedFiles: Set<number>;
    onToggleFile: (id: number) => void;
    onPreview?: (file: ShareFile) => void;
}

/**
 * Ordner-Ansicht für die öffentliche Freigabeseite.
 *
 * Teilt sich die Baum-Ableitung mit der internen Ansicht (useFolderTree),
 * bringt aber eine eigene Darstellung mit: Auswahl-Kästchen statt
 * Lösch-Aktionen, und die öffentlichen Download-Routen.
 */
export default function PublicFilesBrowser({
    token,
    files,
    selectedFiles,
    onToggleFile,
    onPreview,
}: Props) {
    const { t } = useTranslation('public');
    const [path, setPath] = useState('');

    const { prefix, subfolders, filesHere, parentPath, crumbs } = useFolderTree(
        files,
        path,
    );
    useResetMissingPath(files, path, setPath);

    const sorted = [...filesHere].sort((a, b) => a.name.localeCompare(b.name));

    const folderZipUrl = (folderPath: string) =>
        `${downloadZip.url(token)}?folder=${encodeURIComponent(folderPath)}`;

    return (
        <div>
            {/* Breadcrumb */}
            <div className="mb-2 flex flex-wrap items-center gap-1 text-body">
                <button
                    type="button"
                    onClick={() => setPath('')}
                    className="flex cursor-pointer items-center gap-1.5 rounded-sm px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                    <Home className="size-4" />
                    {t('share.browser.root')}
                </button>

                {crumbs.map((crumb, i) => (
                    <span key={i} className="flex items-center gap-1">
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
                    </span>
                ))}
            </div>

            <div className="max-h-96 divide-y divide-border overflow-y-auto">
                {parentPath !== null && (
                    <button
                        type="button"
                        onClick={() => setPath(parentPath)}
                        className="flex w-full items-center gap-3 py-3 text-left hover:bg-accent/40"
                    >
                        <CornerLeftUp className="size-5 shrink-0 text-muted-foreground" />
                        <span className="text-body text-muted-foreground">
                            {t('share.browser.up')}
                        </span>
                    </button>
                )}

                {subfolders.map((folder) => (
                    <ContextMenu key={folder.name}>
                        <ContextMenuTrigger asChild>
                            <div className="flex items-center gap-3 py-3">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setPath(prefix + folder.name)
                                    }
                                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                                >
                                    <IconTile>
                                        <FolderIcon />
                                    </IconTile>
                                    <span className="min-w-0 flex-1 truncate text-body font-semibold text-foreground">
                                        {folder.name}
                                    </span>
                                    <span className="shrink-0 text-small text-muted-foreground">
                                        {t('share.browser.file_count', {
                                            count: folder.count,
                                        })}
                                    </span>
                                </button>

                                <a href={folderZipUrl(prefix + folder.name)}>
                                    <Button size="sm" variant="outline">
                                        <Download className="mr-1.5 h-4 w-4" />
                                        ZIP
                                    </Button>
                                </a>
                            </div>
                        </ContextMenuTrigger>

                        <ContextMenuContent>
                            <ContextMenuItem
                                onSelect={() => setPath(prefix + folder.name)}
                            >
                                <FolderIcon className="mr-2 h-4 w-4" />
                                {t('share.browser.open')}
                            </ContextMenuItem>
                            <ContextMenuSeparator />
                            <ContextMenuItem
                                onSelect={() => {
                                    window.location.href = folderZipUrl(
                                        prefix + folder.name,
                                    );
                                }}
                            >
                                <Download className="mr-2 h-4 w-4" />
                                {t('share.browser.download_folder')}
                            </ContextMenuItem>
                        </ContextMenuContent>
                    </ContextMenu>
                ))}

                {sorted.map((file) => (
                    <ContextMenu key={file.id}>
                        <ContextMenuTrigger asChild>
                            <div className="flex items-center gap-3 py-3">
                                <Checkbox
                                    checked={selectedFiles.has(file.id)}
                                    onCheckedChange={() =>
                                        onToggleFile(file.id)
                                    }
                                />
                                <FileIcon extension={file.extension} />
                                <span className="min-w-0 flex-1 truncate text-body font-semibold text-foreground">
                                    {file.name}.{file.extension}
                                </span>
                                <span className="shrink-0 text-small ps-zahlen text-muted-foreground">
                                    {formatBytes(file.size)}
                                </span>
                                {file.previewable && onPreview && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        onClick={() => onPreview(file)}
                                        title={t('share.browser.preview')}
                                    >
                                        <Eye className="size-4" />
                                    </Button>
                                )}
                                <a
                                    href={downloadFile.url({
                                        token,
                                        file: file.id,
                                    })}
                                    aria-label={t('share.browser.download')}
                                >
                                    <Button variant="outline" size="icon">
                                        <Download className="size-4" />
                                    </Button>
                                </a>
                            </div>
                        </ContextMenuTrigger>

                        <ContextMenuContent>
                            {file.previewable && onPreview && (
                                <ContextMenuItem
                                    onSelect={() => onPreview(file)}
                                >
                                    <Eye className="mr-2 h-4 w-4" />
                                    {t('share.browser.preview')}
                                </ContextMenuItem>
                            )}
                            <ContextMenuItem
                                onSelect={() => {
                                    window.location.href = downloadFile.url({
                                        token,
                                        file: file.id,
                                    });
                                }}
                            >
                                <Download className="mr-2 h-4 w-4" />
                                {t('share.browser.download')}
                            </ContextMenuItem>
                        </ContextMenuContent>
                    </ContextMenu>
                ))}
            </div>
        </div>
    );
}
