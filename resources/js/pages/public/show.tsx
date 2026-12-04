import AppLogoIcon from '@/components/app-logo-icon';
import BrandBackground from '@/components/brand-background';
import { FileIcon } from '@/components/file-icon';
import PoweredBy from '@/components/powered-by';
import PreviewDialog from '@/components/PreviewDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { formatBytes } from '@/lib/formatBytes';
import { cn } from '@/lib/utils';
import PublicFilesBrowser from '@/pages/public/PublicFilesBrowser';
import PublicUploadSection from '@/pages/public/PublicUploadSection';
import { downloadFile, downloadZip, previewFile } from '@/routes/shares';
import { Head } from '@inertiajs/react';
import {
    Clock,
    Download,
    Eye,
    FolderOpen,
    List,
    ShieldCheck,
    Upload,
} from 'lucide-react';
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
        owner_name?: string | null;
        file_count: number;
        total_size_bytes: number;
        all_scanned?: boolean;
    };
    files: ShareFile[];
    /** Erlaubt der Link zusätzlich Uploads? Dann erscheint der Upload-Bereich. */
    can_upload?: boolean;
    uploader_name?: string | null;
    link?: { name?: string | null; expires_at?: string | null };
}

/** So viele Zeilen stehen zuerst da; der Rest kommt auf Klick. */
const ERSTE_ZEILEN = 6;

export default function Show({
    token,
    pond,
    files,
    can_upload = false,
    uploader_name,
    link,
}: ShowProps) {
    const { t, i18n } = useTranslation('public');
    const [selectedFiles, setSelectedFiles] = useState<Set<number>>(new Set());

    // Flache Liste zum Überblicken, Ordner-Ansicht zum Durchklicken.
    const [view, setView] = useState<'list' | 'folders'>('list');

    // Lange Listen fangen klein an — das App-Design zeigt sechs Zeilen und
    // darunter "Alle 42 Dateien anzeigen".
    const [alleZeigen, setAlleZeigen] = useState(false);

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

    const buildZipUrl = (nurAuswahl: boolean) => {
        const base = downloadZip.url(token);
        if (!nurAuswahl || selectedFiles.size === 0) return base;

        const params = new URLSearchParams();
        selectedFiles.forEach((id) =>
            params.append('file_ids[]', id.toString()),
        );
        return `${base}?${params.toString()}`;
    };

    const sichtbareDateien =
        alleZeigen || view === 'folders' ? files : files.slice(0, ERSTE_ZEILEN);

    return (
        <div className="flex min-h-svh flex-col items-center justify-center gap-6 ps-outer-surface p-6">
            <BrandBackground />
            <Head title={pond.name} />

            <Card className="w-full max-w-3xl gap-0 py-0">
                <CardContent className="p-6 sm:p-8">
                    {/* Kopf */}
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex min-w-0 items-center gap-4">
                            <AppLogoIcon className="size-12 shrink-0" />

                            <div className="min-w-0">
                                <h1 className="truncate text-h1 text-foreground">
                                    {pond.name}
                                </h1>
                                <p className="text-body text-muted-foreground">
                                    {pond.owner_name &&
                                        `${t('share.show.from', {
                                            name: pond.owner_name,
                                        })} · `}
                                    {t('share.show.file', {
                                        count: pond.file_count,
                                    })}{' '}
                                    · {formatBytes(pond.total_size_bytes)}
                                </p>
                            </div>
                        </div>

                        {files.length > 0 && hasFolders && (
                            <div className="inline-flex w-fit shrink-0 items-center rounded-md bg-muted p-1">
                                {(
                                    [
                                        [
                                            'list',
                                            List,
                                            'share.browser.view_list',
                                        ],
                                        [
                                            'folders',
                                            FolderOpen,
                                            'share.browser.view_folders',
                                        ],
                                    ] as const
                                ).map(([wert, Zeichen, schluessel]) => (
                                    <button
                                        key={wert}
                                        type="button"
                                        onClick={() => setView(wert)}
                                        className={cn(
                                            'flex cursor-pointer items-center gap-1.5 rounded-sm px-3 py-1.5 text-small font-medium transition-colors',
                                            view === wert
                                                ? 'bg-background text-foreground shadow-sm'
                                                : 'text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        <Zeichen className="size-4" />
                                        {t(schluessel)}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Zusicherungen */}
                    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-small text-muted-foreground">
                        {pond.all_scanned && (
                            <span className="flex items-center gap-1.5">
                                <ShieldCheck className="size-4 text-erfolg" />
                                {t('share.show.all_scanned')}
                            </span>
                        )}

                        {link?.expires_at && (
                            <span className="flex items-center gap-1.5">
                                <Clock className="size-4" />
                                {t('share.valid_until', {
                                    date: new Date(
                                        link.expires_at,
                                    ).toLocaleDateString(i18n.language),
                                })}
                            </span>
                        )}
                    </div>

                    {files.length > 0 && view === 'folders' && (
                        <div className="mt-6">
                            <PublicFilesBrowser
                                token={token}
                                files={files}
                                selectedFiles={selectedFiles}
                                onToggleFile={toggleFile}
                                onPreview={openPreview}
                            />
                        </div>
                    )}

                    {files.length > 0 && view === 'list' && (
                        <div className="mt-6">
                            {/* Auswahlleiste */}
                            <div
                                className={cn(
                                    'flex items-center gap-3 rounded-md px-4 py-3 transition-colors',
                                    selectedFiles.size > 0
                                        ? 'bg-primary/10'
                                        : 'bg-muted',
                                )}
                            >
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

                                <span className="flex-1 text-body text-foreground">
                                    {selectedFiles.size > 0
                                        ? t('share.show.selected_count', {
                                              count: selectedFiles.size,
                                              total: files.length,
                                          })
                                        : t('share.show.select_all')}
                                </span>

                                {selectedFiles.size > 0 && (
                                    <a href={buildZipUrl(true)}>
                                        <Button variant="outline" size="sm">
                                            <Download className="size-3.5" />
                                            {t('share.show.download_selection')}
                                        </Button>
                                    </a>
                                )}
                            </div>

                            <ul className="divide-y divide-border">
                                {sichtbareDateien.map((file) => (
                                    <li
                                        key={file.id}
                                        className="flex items-center gap-3 py-3"
                                    >
                                        <Checkbox
                                            checked={selectedFiles.has(file.id)}
                                            onCheckedChange={() =>
                                                toggleFile(file.id)
                                            }
                                        />

                                        <FileIcon extension={file.extension} />

                                        <span className="grid min-w-0 flex-1">
                                            <span className="truncate text-body font-semibold text-foreground">
                                                {file.name}.{file.extension}
                                            </span>
                                            {file.folder && (
                                                <span className="truncate text-small text-muted-foreground">
                                                    {file.folder}/
                                                </span>
                                            )}
                                        </span>

                                        <span className="shrink-0 text-small ps-zahlen text-muted-foreground">
                                            {formatBytes(file.size)}
                                        </span>

                                        {file.previewable && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon-sm"
                                                onClick={() =>
                                                    openPreview(file)
                                                }
                                                title={t(
                                                    'share.browser.preview',
                                                )}
                                            >
                                                <Eye className="size-4" />
                                            </Button>
                                        )}

                                        <a
                                            href={downloadFile.url({
                                                token,
                                                file: file.id,
                                            })}
                                            aria-label={t(
                                                'share.browser.download',
                                            )}
                                        >
                                            <Button
                                                variant="outline"
                                                size="icon"
                                            >
                                                <Download className="size-4" />
                                            </Button>
                                        </a>
                                    </li>
                                ))}
                            </ul>

                            {!alleZeigen && files.length > ERSTE_ZEILEN && (
                                <button
                                    type="button"
                                    onClick={() => setAlleZeigen(true)}
                                    className="mt-3 cursor-pointer text-body font-medium text-foreground underline underline-offset-4"
                                >
                                    {t('share.show.show_all', {
                                        count: files.length,
                                    })}
                                </button>
                            )}
                        </div>
                    )}

                    {files.length === 0 && (
                        <p className="py-10 text-center text-body text-muted-foreground">
                            {t('share.show.no_files')}
                        </p>
                    )}

                    {can_upload && (
                        <div className="mt-8 border-t border-border pt-6">
                            <h2 className="mb-4 flex items-center gap-2 text-h2 text-foreground">
                                <Upload className="size-[18px] text-muted-foreground" />
                                {pond.owner_name
                                    ? t('share.show.send_files_to', {
                                          name: pond.owner_name,
                                      })
                                    : t('upload.section_title')}
                            </h2>

                            <PublicUploadSection
                                token={token}
                                prefix="shares"
                                uploaderName={uploader_name}
                            />
                        </div>
                    )}
                </CardContent>

                {files.length > 0 && (
                    <CardFooter className="px-6 pb-6 sm:px-8 sm:pb-8">
                        <a href={buildZipUrl(false)} className="w-full">
                            <Button size="lg" className="w-full">
                                <Download className="size-4" />
                                {t('share.show.download_all')}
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

            <PoweredBy />
        </div>
    );
}
