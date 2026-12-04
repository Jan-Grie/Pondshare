import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useUnloadWarning } from '@/hooks/use-unload-warning';
import { uploadFileInChunks } from '@/lib/chunked-upload';
import { formatBytes } from '@/lib/formatBytes';
import { router } from '@inertiajs/react';
import { CheckCircle2, Trash2, Upload, XCircle } from 'lucide-react';
import { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { useTranslation } from 'react-i18next';

interface UploadItem {
    uid: string;
    name: string;
    size: number;
    progress: number;
    /** `finalizing`: alles uebertragen, der Server setzt die Datei zusammen. */
    status: 'uploading' | 'finalizing' | 'done' | 'error';
    fileId?: number;
    error?: string;
}

/** Ordnerpfad einer gezogenen Datei, ohne den Dateinamen. */
function folderPathOf(file: File): string {
    const raw = (file as any).path ?? (file as any).webkitRelativePath ?? '';
    if (!raw) return '';
    const parts = String(raw).split('/');
    parts.pop();
    return parts.filter(Boolean).join('/');
}

interface Props {
    /** Token des Links. */
    token: string;
    /** Pfadpräfix — /shares bei kombinierten Links, /uploads bei reinen Upload-Links. */
    prefix?: 'shares' | 'uploads';
    uploaderName?: string | null;
}

/**
 * Upload-Bereich für öffentliche Links.
 *
 * Wird unter der Dateiliste eingeblendet, wenn der Link zusätzlich zum
 * Download auch Uploads erlaubt — die Kombination, die vor der
 * Zusammenführung von Share- und Upload-Links nicht möglich war.
 */
export default function PublicUploadSection({
    token,
    prefix = 'shares',
    uploaderName,
}: Props) {
    const { t } = useTranslation('public');
    const [items, setItems] = useState<UploadItem[]>([]);

    // Warnen, solange mindestens eine Datei noch unterwegs ist. Das
    // Zusammensetzen zaehlt dazu: Wer jetzt weggeht, bricht es ab.
    useUnloadWarning(
        items.some(
            (i) => i.status === 'uploading' || i.status === 'finalizing',
        ),
    );

    const uploadOne = async (file: File) => {
        const uid = `${file.name}-${file.size}-${performance.now()}`;

        setItems((prev) => [
            ...prev,
            {
                uid,
                name: file.name,
                size: file.size,
                progress: 0,
                status: 'uploading',
            },
        ]);

        // Dieselben Endpunkte wie intern, nur über das öffentliche Präfix.
        const endpoints = {
            begin: `/${prefix}/${token}/${prefix === 'shares' ? 'uploads' : 'begin-chunked'}`,
            chunk: '/uploads-public/{token}/chunk',
            status: '/uploads-public/{token}/status',
            complete: '/uploads-public/{token}/complete',
            abort: '/uploads-public/{token}',
        };

        try {
            const uploaded = await uploadFileInChunks({
                file,
                endpoints,
                relativePath: folderPathOf(file),
                onProgress: (sent, total) => {
                    const progress = Math.round((sent / total) * 100);
                    setItems((prev) =>
                        prev.map((i) =>
                            i.uid === uid ? { ...i, progress } : i,
                        ),
                    );
                },
                // Stuecke sind oben, der Server setzt zusammen. Ohne diesen
                // Zustand stuende die Datei auf 100 % und saehe fertig aus,
                // waehrend sie es noch nicht ist.
                onFinalizing: () =>
                    setItems((prev) =>
                        prev.map((i) =>
                            i.uid === uid ? { ...i, status: 'finalizing' } : i,
                        ),
                    ),
            });

            setItems((prev) =>
                prev.map((i) =>
                    i.uid === uid
                        ? {
                              ...i,
                              progress: 100,
                              status: 'done',
                              fileId: uploaded.id,
                          }
                        : i,
                ),
            );

            router.reload({ only: ['files', 'pond'] });
        } catch (error: any) {
            setItems((prev) =>
                prev.map((i) =>
                    i.uid === uid
                        ? {
                              ...i,
                              status: 'error',
                              error:
                                  error?.message ?? t('upload.network_error'),
                          }
                        : i,
                ),
            );
        }
    };

    const removeUploaded = async (item: UploadItem) => {
        if (!item.fileId) return;

        const csrf = decodeURIComponent(
            document.cookie.match(/XSRF-TOKEN=([^;]+)/)?.[1] ?? '',
        );

        await fetch(`/${prefix}/${token}/files/${item.fileId}`, {
            method: 'DELETE',
            headers: { 'X-XSRF-TOKEN': csrf, Accept: 'application/json' },
        });

        setItems((prev) => prev.filter((i) => i.uid !== item.uid));
        router.reload({ only: ['files', 'pond'] });
    };

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop: async (accepted) => {
            // Nacheinander — der Fortschritt pro Datei bleibt so ehrlich.
            for (const f of accepted) await uploadOne(f);
        },
    });

    return (
        <div className="border-t pt-4">
            <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                    <Upload className="h-4 w-4" />
                    {t('upload.section_title')}
                </h2>
                {uploaderName && (
                    <span className="text-xs text-muted-foreground">
                        {t('upload.as_name', { name: uploaderName })}
                    </span>
                )}
            </div>

            <div
                {...getRootProps()}
                className={`cursor-pointer rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
                    isDragActive
                        ? 'border-primary bg-accent/40'
                        : 'hover:bg-accent/20'
                }`}
            >
                <input {...getInputProps()} />
                <Upload className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                    {t('upload.dropzone_hint')}
                </p>
            </div>

            {items.length > 0 && (
                <div className="mt-3 divide-y">
                    {items.map((item) => (
                        <div
                            key={item.uid}
                            className="flex items-center gap-3 py-2"
                        >
                            {item.status === 'done' && (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-erfolg" />
                            )}
                            {item.status === 'error' && (
                                <XCircle className="h-4 w-4 shrink-0 text-destructive" />
                            )}

                            <div className="min-w-0 flex-1">
                                <div className="flex items-baseline justify-between gap-2">
                                    <span className="truncate text-sm">
                                        {item.name}
                                    </span>
                                    <span className="shrink-0 text-xs text-muted-foreground">
                                        {item.status === 'uploading'
                                            ? `${item.progress}%`
                                            : item.status === 'finalizing'
                                              ? t('upload.finalizing')
                                              : formatBytes(item.size)}
                                    </span>
                                </div>
                                {(item.status === 'uploading' ||
                                    item.status === 'finalizing') && (
                                    <Progress
                                        value={item.progress}
                                        className="mt-1 h-1.5"
                                    />
                                )}
                                {item.status === 'error' && (
                                    <p className="text-xs text-destructive">
                                        {item.error}
                                    </p>
                                )}
                            </div>

                            {item.status === 'done' && item.fileId && (
                                <Button
                                    size="icon"
                                    variant="ghost"
                                    title={t('upload.remove')}
                                    onClick={() => removeUploaded(item)}
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
