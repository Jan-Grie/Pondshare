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
            <div className="mb-2 flex flex-wrap items-center gap-1 text-sm">
                <button
                    type="button"
                    onClick={() => setPath('')}
                    className="flex items-center gap-1 rounded px-2 py-1 hover:bg-accent"
                >
                    <Home className="h-4 w-4" />
                    {t('share.browser.root')}
                </button>

                {crumbs.map((crumb, i) => (
                    <span key={i} className="flex items-center gap-1">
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
                    </span>
                ))}
            </div>

            <div className="max-h-96 divide-y overflow-y-auto">
                {parentPath !== null && (
                    <button
                        type="button"
                        onClick={() => setPath(parentPath)}
                        className="flex w-full items-center gap-3 py-3 text-left hover:bg-accent/40"
                    >
                        <CornerLeftUp className="h-5 w-5 shrink-0 text-muted-foreground" />
                        <span className="text-sm text-muted-foreground">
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
                                    <FolderIcon className="h-5 w-5 shrink-0 text-muted-foreground" />
                                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                                        {folder.name}
                                    </span>
                                    <span className="shrink-0 text-sm text-muted-foreground">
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
                                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                                    {file.name}.{file.extension}
                                </span>
                                <span className="shrink-0 text-sm text-muted-foreground">
                                    {formatBytes(file.size)}
                                </span>
                                {file.previewable && onPreview && (
                                    <button
                                        type="button"
                                        onClick={() => onPreview(file)}
                                        title={t('share.browser.preview')}
                                        className="shrink-0 text-erfolg hover:text-erfolg"
                                    >
                                        <Eye className="h-4 w-4" />
                                    </button>
                                )}
                                <a
                                    href={downloadFile.url({
                                        token,
                                        file: file.id,
                                    })}
                                >
                                    <Button size="sm">
                                        <Download className="mr-1.5 h-4 w-4" />
                                        Download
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
