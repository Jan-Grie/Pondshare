import BrandBackground from '@/components/brand-background';
import PoweredBy from '@/components/powered-by';
import PreviewDialog from '@/components/PreviewDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { formatBytes } from '@/lib/formatBytes';
import PublicFilesBrowser from '@/pages/public/PublicFilesBrowser';
import PublicUploadSection from '@/pages/public/PublicUploadSection';
import { downloadFile, downloadZip, previewFile } from '@/routes/shares';
import { Head } from '@inertiajs/react';
import { Download, Eye, FolderOpen, List } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface ShareFile {
    id: number;
    name: string;
    /** Ordner innerhalb des Ponds, Leerstring = direkt im Pond. */
    folder?: string;
    extension: string;
    mime_type: string;
    previewable: boolean;
    size: number;
}

interface ShowProps {
    token: string;
    pond: {
        id: number;
        name: string;
        file_count: number;
        total_size_bytes: number;
    };
    files: ShareFile[];
    /** Erlaubt der Link zusätzlich Uploads? Dann erscheint der Upload-Bereich. */
    can_upload?: boolean;
    uploader_name?: string | null;
}

export default function Show({
    token,
    pond,
    files,
    can_upload = false,
    uploader_name,
}: ShowProps) {
    const { t } = useTranslation('public');
    const [selectedFiles, setSelectedFiles] = useState<Set<number>>(new Set());

    // Flache Liste zum Überblicken, Ordner-Ansicht zum Durchklicken.
    const [view, setView] = useState<'list' | 'folders'>('list');

    // Nur anbieten, wenn es überhaupt Ordner gibt — sonst wäre der Umschalter
    // ein Knopf ohne Wirkung.
    const hasFolders = files.some((f) => (f.folder ?? '') !== '');

    // Vorschau. Die Route gab es schon, die Oberfläche hat sie nie genutzt.
    const previewable = files.filter((f) => f.previewable);
    const [previewIndex, setPreviewIndex] = useState(-1);
    const current = previewIndex >= 0 ? previewable[previewIndex] : null;

    const openPreview = (file: ShareFile) => {
        const i = previewable.findIndex((f) => f.id === file.id);
        if (i >= 0) setPreviewIndex(i);
    };

    const allSelected = files.length > 0 && selectedFiles.size === files.length;
    const someSelected = selectedFiles.size > 0 && !allSelected;

    const toggleFile = (id: number) => {
        setSelectedFiles((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const toggleAll = () => {
        if (allSelected) {
            setSelectedFiles(new Set());
        } else {
            setSelectedFiles(new Set(files.map((f) => f.id)));
        }
    };

    const buildZipUrl = () => {
        const base = downloadZip.url(token);
        if (!someSelected) return base;
        const params = new URLSearchParams();
        selectedFiles.forEach((id) =>
            params.append('file_ids[]', id.toString()),
        );
        return `${base}?${params.toString()}`;
    };

    const zipButtonLabel = someSelected
        ? t('share.show.download_selected', { count: selectedFiles.size })
        : t('share.show.download_all');

    return (
        <div className="flex min-h-svh items-center justify-center ps-outer-surface p-6">
            <BrandBackground />
            <Head title={pond.name} />
            <Card
                className={`w-full rounded-xl ${can_upload ? 'max-w-2xl' : 'max-w-xl'}`}
            >
                <CardContent className="p-6">
                    <div className="mb-4">
                        <h1 className="text-xl font-semibold">{pond.name}</h1>
                        <p className="text-sm text-muted-foreground">
                            {t('share.show.file', { count: pond.file_count })} ·{' '}
                            {t('share.show.total_size')}{' '}
                            {formatBytes(pond.total_size_bytes)}
                        </p>
                    </div>

                    {files.length > 0 && hasFolders && (
                        <div className="mb-2 flex justify-end">
                            <div className="flex rounded-lg border p-0.5">
                                <button
                                    type="button"
                                    onClick={() => setView('list')}
                                    className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm transition ${
                                        view === 'list'
                                            ? 'bg-accent font-medium'
                                            : 'text-muted-foreground hover:bg-accent/50'
                                    }`}
                                >
                                    <List className="h-4 w-4" />
                                    {t('share.browser.view_list')}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setView('folders')}
                                    className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm transition ${
                                        view === 'folders'
                                            ? 'bg-accent font-medium'
                                            : 'text-muted-foreground hover:bg-accent/50'
                                    }`}
                                >
                                    <FolderOpen className="h-4 w-4" />
                                    {t('share.browser.view_folders')}
                                </button>
                            </div>
                        </div>
                    )}

                    {files.length > 0 && view === 'folders' && (
                        <PublicFilesBrowser
                            token={token}
                            files={files}
                            selectedFiles={selectedFiles}
                            onToggleFile={toggleFile}
                            onPreview={openPreview}
                        />
                    )}

                    {files.length > 0 && view === 'list' && (
                        <>
                            <div className="flex items-center gap-3 border-b py-2">
                                <Checkbox
                                    checked={
                                        allSelected
                                            ? true
                                            : someSelected
                                              ? 'indeterminate'
                                              : false
                                    }
                                    onCheckedChange={toggleAll}
                                />
                                <span className="text-sm text-muted-foreground">
                                    {t('share.show.select_all')}
                                </span>
                            </div>

                            <div className="max-h-96 divide-y overflow-y-auto">
                                {files.map((file) => (
                                    <div
                                        key={file.id}
                                        className="flex items-center gap-3 py-3"
                                    >
                                        <Checkbox
                                            checked={selectedFiles.has(file.id)}
                                            onCheckedChange={() =>
                                                toggleFile(file.id)
                                            }
                                        />
                                        <span className="grid min-w-0 flex-1">
                                            {file.folder && (
                                                <span className="truncate text-xs text-muted-foreground">
                                                    {file.folder}/
                                                </span>
                                            )}
                                            <span className="truncate text-sm font-medium">
                                                {file.name}.{file.extension}
                                            </span>
                                        </span>
                                        <span className="shrink-0 text-sm text-muted-foreground">
                                            {formatBytes(file.size)}
                                        </span>
                                        {file.previewable && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    openPreview(file)
                                                }
                                                title={t(
                                                    'share.browser.preview',
                                                )}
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
                                ))}
                            </div>
                        </>
                    )}

                    {files.length === 0 && (
                        <p className="py-6 text-center text-sm text-muted-foreground">
                            {t('share.show.no_files')}
                        </p>
                    )}

                    {can_upload && (
                        <div className="mt-4">
                            <PublicUploadSection
                                token={token}
                                prefix="shares"
                                uploaderName={uploader_name}
                            />
                        </div>
                    )}
                </CardContent>

                {files.length > 0 && (
                    <CardFooter className="px-6 pt-0 pb-6">
                        <a href={buildZipUrl()} className="w-full">
                            <Button className="w-full">
                                <Download className="mr-2 h-4 w-4" />
                                {zipButtonLabel}
                            </Button>
                        </a>
                    </CardFooter>
                )}
            </Card>

            <PreviewDialog
                open={current !== null}
                onOpenChange={(open) => !open && setPreviewIndex(-1)}
                title={current ? `${current.name}.${current.extension}` : ''}
                mimeType={current?.mime_type ?? ''}
                url={
                    current ? previewFile.url({ token, file: current.id }) : ''
                }
                hasPrevious={previewIndex > 0}
                hasNext={
                    previewIndex >= 0 && previewIndex < previewable.length - 1
                }
                onPrevious={() => setPreviewIndex((i) => Math.max(0, i - 1))}
                onNext={() =>
                    setPreviewIndex((i) =>
                        Math.min(previewable.length - 1, i + 1),
                    )
                }
            />
            <PoweredBy className="mt-6" />
        </div>
    );
}
