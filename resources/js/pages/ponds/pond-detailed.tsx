'use client';

import { Head, router } from '@inertiajs/react';
import React, { useCallback, useEffect, useState } from 'react';

import AppLayout from '@/layouts/app-layout';
import { BreadcrumbItem } from '@/types';

import { useUnloadWarning } from '@/hooks/use-unload-warning';
import { uploadFileInChunks } from '@/lib/chunked-upload';
import { format } from 'date-fns';
import { useDropzone } from 'react-dropzone';

import { formatBytes } from '@/lib/formatBytes';
import { cn } from '@/lib/utils';
import { Trans, useTranslation } from 'react-i18next';

// UI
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
import { Input } from '@/components/ui/input';

import { Badge } from '@/components/ui/badge';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command';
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
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

// Icons
import {
    Check,
    ChevronsUpDown,
    FileIcon,
    FolderOpen,
    List,
    Pencil,
    Trash2Icon,
    TriangleAlertIcon,
    UploadCloud,
    UserPlus,
    Users,
} from 'lucide-react';

// Child Components
import PreviewDialog from '@/components/PreviewDialog';
import PondFilesBrowser from '@/pages/ponds/PondFilesBrowser';
import PondFilesTable from '@/pages/ponds/PondFilesTable';
import PondLinksTable from '@/pages/ponds/PondLinksTable';

// Routes
import { DownloadZipButton } from '@/components/download-zip-button';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { preview as previewFile } from '@/routes/files';
import {
    destroy as destroyPond,
    show,
    update as updatePond,
} from '@/routes/ponds';
import { destroy as destroyFile } from '@/routes/ponds/files';
import { Deferred } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import { toast } from 'sonner';
import PondFilesTableSkeleton from './components/files/PondFilesTableSkeleton';

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

interface FileItem {
    id: number;
    name: string;
    /** Ordner innerhalb des Ponds, Leerstring = direkt im Pond. */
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

interface Pond {
    id: number;
    name: string;
    created_at: string;
    size_bytes: number;
    is_owner: boolean;
    my_permission: 'read' | 'write' | null;
    owner_name: string | null;
    visibility: 'private' | 'team';
    team_permission: 'read' | 'write';
}

interface Collaborator {
    id: number;
    user_id: number;
    name: string | null;
    email: string | null;
    permission: 'read' | 'write';
}

interface AvailableUser {
    id: number;
    name: string;
    email: string;
}

interface PondDetailProps {
    pond: Pond;
    files?: FileItem[];
    links: { items: any[] };
    collaborators: Collaborator[];
    available_users: AvailableUser[];
    force_password_for_links: boolean;
    min_length_password: number;
    max_link_duration: number;
    force_expiration_date: boolean;
}

// -----------------------------------------------------------------------------
// Component
// -----------------------------------------------------------------------------

/**
 * Ordnerpfad einer hochgeladenen Datei.
 *
 * react-dropzone setzt bei Ordner-Drops `path` ("/ordner/datei.txt"),
 * ein <input webkitdirectory> setzt `webkitRelativePath`
 * ("ordner/datei.txt"). Beide enthalten den Dateinamen am Ende, der hier
 * abgeschnitten wird. Ohne Ordner bleibt ein Leerstring.
 */
function folderPathOf(file: File): string {
    const raw = (file as any).path ?? (file as any).webkitRelativePath ?? '';

    if (!raw) return '';

    const parts = String(raw).split('/');
    parts.pop(); // Dateiname weg
    return parts.filter(Boolean).join('/');
}

export default function PondDetailedPage(props: PondDetailProps) {
    const { pond, collaborators, available_users } = props;

    const canWrite = pond.is_owner || pond.my_permission === 'write';

    const { t } = useTranslation();

    // Die Dateiansicht wird an zwei Stellen gerendert (mit und ohne Deferred),
    // deshalb einmal definiert statt zweimal geschrieben.
    const deleteFileHandler = (id: number) =>
        router.delete(destroyFile.url(id), {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => router.reload({ only: ['files'] }),
        });

    const breadcrumbs: BreadcrumbItem[] = [
        {
            title: t('ponds:title'),
            href: show.url(pond.id).replace(`/${pond.id}`, ''), // → /ponds
        },
        {
            title: pond.name,
            href: show.url(pond.id),
        },
    ];

    // -------------------------------------------------------------------------
    // Files State
    // -------------------------------------------------------------------------
    // const [files, setFiles] = useState<FileItem[]>(props.files)
    const lastFilesRef = React.useRef<FileItem[] | null>(null);
    if (props.files !== undefined) {
        lastFilesRef.current = props.files;
    }
    const files = props.files ?? lastFilesRef.current ?? [];

    const hasFiles = files.length > 0;

    const hasDownloadableFiles = files.some(
        (file) => file.scan_status !== 'infected',
    );

    const disableDownload = files.length === 0 || !hasDownloadableFiles;

    const totalFiles = files.length;
    const totalSizeBytes = files.reduce((sum, f) => sum + f.size, 0);

    // Flache Liste zum schnellen Finden, Ordner-Ansicht zum Durchklicken.
    // Die Wahl bleibt pro Browser gespeichert.
    const [fileView, setFileView] = useState<'list' | 'folders'>(() => {
        if (typeof window === 'undefined') return 'list';
        return (
            (window.localStorage.getItem('pondshare:fileView') as
                | 'list'
                | 'folders') ?? 'list'
        );
    });

    useEffect(() => {
        window.localStorage.setItem('pondshare:fileView', fileView);
    }, [fileView]);

    // Ordner, in dem die Ordner-Ansicht gerade steht. Uploads landen dort,
    // nicht in der Wurzel — in der Listenansicht bleibt es die Wurzel.
    const [uploadTarget, setUploadTarget] = useState('');
    const effectiveUploadTarget = fileView === 'folders' ? uploadTarget : '';

    const [showNewFilesBanner, setShowNewFilesBanner] = useState(false);
    const showNewFilesRef = React.useRef(showNewFilesBanner);
    useEffect(() => {
        showNewFilesRef.current = showNewFilesBanner;
    }, [showNewFilesBanner]);

    const onReloadFiles = async () => {
        console.log('Reload files called');
        await router.reload({ only: ['files'] });
        setShowNewFilesBanner(false);
    };

    // -------------------------------------------------------------------------
    // Preview Modal
    // -------------------------------------------------------------------------
    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewMime, setPreviewMime] = useState('');
    const [previewName, setPreviewName] = useState('');
    const [previewUrl, setPreviewUrl] = useState('');
    const [previewIndex, setPreviewIndex] = useState<number>(-1);

    const previewableFiles = files.filter((f) => f.previewable);

    const openPreview = (file: FileItem) => {
        const idx = previewableFiles.findIndex((f) => f.id === file.id);
        setPreviewIndex(idx);
        setPreviewMime(file.mime_type);
        setPreviewName(file.name);
        setPreviewUrl(previewFile.url(file.id));
        setPreviewOpen(true);
    };

    const navigatePrev = () => {
        if (previewIndex <= 0) return;
        const prev = previewableFiles[previewIndex - 1];
        setPreviewIndex(previewIndex - 1);
        setPreviewMime(prev.mime_type);
        setPreviewName(prev.name);
        setPreviewUrl(previewFile.url(prev.id));
    };

    const navigateNext = () => {
        if (previewIndex >= previewableFiles.length - 1) return;
        const next = previewableFiles[previewIndex + 1];
        setPreviewIndex(previewIndex + 1);
        setPreviewMime(next.mime_type);
        setPreviewName(next.name);
        setPreviewUrl(previewFile.url(next.id));
    };

    // -------------------------------------------------------------------------
    // Upload State
    // -------------------------------------------------------------------------
    const [uploading, setUploading] = useState(false);
    const [uploadErrors, setUploadErrors] = useState<string[]>([]);
    const [uploadPercent, setUploadPercent] = useState(0);
    const [uploadSpeed, setUploadSpeed] = useState('0 B/s');
    const [uploadEta, setUploadEta] = useState('00:00');
    // Alle Stuecke sind oben, der Server setzt noch zusammen.
    const [finalizing, setFinalizing] = useState(false);
    // Abbruch des laufenden Uploads. AbortController statt axios-CancelToken,
    // weil der Chunk-Uploader mit fetch arbeitet.
    const abortRef = React.useRef<AbortController | null>(null);

    // Beim Schliessen des Tabs warnen, solange etwas hochgeladen wird —
    // der Browser vergisst dabei die Datei, fortsetzen geht danach nicht.
    useUnloadWarning(uploading);

    // ETA helper
    const humanTime = (sec: number) => {
        if (!isFinite(sec) || sec <= 0) return '00:00';
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    // -------------------------------------------------------------------------
    // Upload Logic
    // -------------------------------------------------------------------------
    const CHUNK_SIZE = 5;

    // onDrop ist memoisiert; ueber eine Ref sieht es trotzdem immer den
    // aktuell geoeffneten Ordner.
    const uploadTargetRef = React.useRef('');
    useEffect(() => {
        uploadTargetRef.current = effectiveUploadTarget;
    }, [effectiveUploadTarget]);

    const onDrop = useCallback(
        async (acceptedFiles: File[]) => {
            if (!acceptedFiles.length) return;

            setUploading(true);
            setUploadErrors([]);
            setUploadPercent(0);
            setUploadSpeed('0 B/s');
            setUploadEta('00:00');
            setFinalizing(false);

            // Abbruch über AbortController statt axios — der Chunk-Uploader
            // arbeitet mit fetch.
            const controller = new AbortController();
            abortRef.current = controller;

            const totalBytes = acceptedFiles.reduce((s, f) => s + f.size, 0);
            let doneBytes = 0;
            const start = Date.now();

            const endpoints = {
                begin: `/ponds/${pond.id}/uploads`,
                chunk: '/uploads/{token}/chunk',
                status: '/uploads/{token}/status',
                complete: '/uploads/{token}/complete',
                abort: '/uploads/{token}',
            };

            const errors: string[] = [];

            try {
                // Nacheinander, nicht parallel: Der Fortschrittsbalken bleibt
                // dadurch ehrlich, und die Quota-Reservierung pro Sitzung kommt
                // sich nicht in die Quere.
                for (const file of acceptedFiles) {
                    const own = folderPathOf(file);
                    const target = uploadTargetRef.current;
                    const relativePath = [target, own]
                        .filter(Boolean)
                        .join('/');

                    try {
                        await uploadFileInChunks({
                            file,
                            endpoints,
                            relativePath,
                            signal: controller.signal,
                            onProgress: (sent) => {
                                const now = Date.now();
                                const overall = doneBytes + sent;

                                setUploadPercent(
                                    Math.round((overall / totalBytes) * 100),
                                );

                                const elapsed = (now - start) / 1000;
                                if (elapsed > 0) {
                                    const speed = overall / elapsed;
                                    setUploadSpeed(`${formatBytes(speed)}/s`);
                                    setUploadEta(
                                        humanTime(
                                            (totalBytes - overall) / speed,
                                        ),
                                    );
                                }
                            },
                            onRetry: (attempt) => {
                                setUploadSpeed(
                                    t('ponds:details.upload_retry', {
                                        attempt,
                                    }),
                                );
                            },
                            onFinalizing: () => setFinalizing(true),
                        });
                    } catch (err: any) {
                        if (err?.name === 'AbortError') throw err;
                        // Eine misslungene Datei soll den Rest nicht aufhalten.
                        errors.push(`${file.name}: ${err?.message ?? err}`);
                    }

                    // Zuruecksetzen, damit die naechste Datei wieder Tempo und
                    // Restzeit zeigt statt „wird abgeschlossen".
                    setFinalizing(false);

                    doneBytes += file.size;
                    setUploadPercent(
                        Math.round((doneBytes / totalBytes) * 100),
                    );
                }

                if (errors.length > 0) {
                    setUploadErrors(errors);
                }

                toast.info(t('ponds:details.new_files_ready'), {
                    duration: 3000,
                });

                onReloadFiles();
            } catch (err: any) {
                if (err?.name === 'AbortError') {
                    setUploadErrors([t('ponds:details.upload_canceled')]);
                } else {
                    setUploadErrors([err?.message ?? String(err)]);
                }
            } finally {
                setUploading(false);
                setFinalizing(false);
                abortRef.current = null;
            }
        },
        [pond.id, t],
    );

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        multiple: true,
        disabled: uploading || !canWrite,
        maxSize: 5 * 1024 * 1024 * 1024, // 5 GB
    });

    // Ordner lassen sich in die Dropzone ziehen; fuer die Auswahl per Klick
    // braucht es ein eigenes Feld mit webkitdirectory — das schliesst die
    // Einzeldateiauswahl aus und kann deshalb nicht dasselbe Feld sein.
    const folderInputRef = React.useRef<HTMLInputElement>(null);

    const handleFolderPick = (e: React.ChangeEvent<HTMLInputElement>) => {
        const picked = Array.from(e.target.files ?? []);
        if (picked.length > 0) onDrop(picked);
        e.target.value = '';
    };

    const [updating, setUpdating] = useState(false);
    const [editDialogOpen, setEditDialogOpen] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    const handleDialogOpenChange = (open: boolean) => {
        setEditDialogOpen(open);
        if (!open) {
            setErrors({});
        }
    };

    const handleUpdatePond = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setUpdating(true);

        const formData = new FormData(e.currentTarget);
        const newName = formData.get('pond_name') as string;

        // Sichtbarkeit darf nur der Eigentümer ändern; das Backend verwirft
        // die Felder ohnehin, wir schicken sie dann gar nicht erst mit.
        const payload: Record<string, string> = { name: newName };
        if (pond.is_owner) {
            payload.visibility =
                (formData.get('visibility') as string) ?? 'private';
            payload.team_permission =
                formData.get('team_readonly') === 'on' ? 'read' : 'write';
        }

        router.put(updatePond.url(pond.id), payload, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                toast.success(t('ponds:details.update_success'), {});
                router.reload({ only: ['pond'] });
                setUpdating(false);
                setEditDialogOpen(false);
            },
            onError: (errors: any) => {
                const formattedErrors: Record<string, string[]> = {};
                Object.keys(errors).forEach((key) => {
                    const value = errors[key];
                    formattedErrors[key] = Array.isArray(value)
                        ? value
                        : [String(value)];
                });
                setErrors(formattedErrors);

                Object.values(formattedErrors)
                    .flat()
                    .forEach((msg) =>
                        toast.error(t('common:error.unknown'), {
                            description: msg,
                        }),
                    );
                setUpdating(false);
            },
        });
    };

    useEcho(`pond.${pond.id}`, '.file.uploaded', (e: any) => {
        setShowNewFilesBanner(true);
    });

    useEcho(`pond.${pond.id}`, '.file.scan.finished', () => {
        if (!showNewFilesRef.current) {
            onReloadFiles();
        }
    });

    const [filesLoadedOnce, setFilesLoadedOnce] = useState(false);

    useEffect(() => {
        if (props.files) {
            setFilesLoadedOnce(true);
        }
    }, [props.files]);

    // -------------------------------------------------------------------------
    // Render
    // -------------------------------------------------------------------------

    const filesView =
        fileView === 'folders' ? (
            <PondFilesBrowser
                pondId={pond.id}
                files={files}
                canWrite={canWrite}
                onPreview={openPreview}
                onDeleteFile={deleteFileHandler}
                onPathChange={setUploadTarget}
            />
        ) : (
            <PondFilesTable
                files={files}
                canWrite={canWrite}
                showNewFilesBanner={showNewFilesBanner}
                onPreview={openPreview}
                onReloadFiles={onReloadFiles}
                onDeleteFile={deleteFileHandler}
            />
        );

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={pond.name} />

            <div className="space-y-10 p-4">
                {/* -------------------------------------------------------------- */}
                {/* HEADER */}
                {/* -------------------------------------------------------------- */}
                <div className="rounded-2xl border bg-background p-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 space-y-1">
                            <h1 className="flex items-center gap-2 truncate text-3xl font-bold">
                                <FolderOpen className="h-8 w-8 shrink-0" />
                                <span className="truncate">{pond.name}</span>
                            </h1>

                            {!filesLoadedOnce ? (
                                <Deferred
                                    data="files"
                                    fallback={
                                        <Skeleton className="h-4 w-[250px]" />
                                    }
                                >
                                    <p className="text-sm text-muted-foreground">
                                        {t('ponds:details.summary', {
                                            count: totalFiles,
                                            date: format(
                                                new Date(pond.created_at),
                                                'dd.MM.yyyy',
                                            ),
                                            size: formatBytes(totalSizeBytes),
                                        })}
                                    </p>
                                </Deferred>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    {t('ponds:details.summary', {
                                        count: totalFiles,
                                        date: format(
                                            new Date(pond.created_at),
                                            'dd.MM.yyyy',
                                        ),
                                        size: formatBytes(totalSizeBytes),
                                    })}
                                </p>
                            )}
                            {!pond.is_owner && pond.owner_name && (
                                <p className="text-sm text-muted-foreground">
                                    {t('ponds:details.owned_by', {
                                        name: pond.owner_name,
                                    })}
                                </p>
                            )}
                        </div>

                        <div className="flex items-center gap-2">
                            {canWrite && (
                                <Dialog
                                    open={editDialogOpen}
                                    onOpenChange={handleDialogOpenChange}
                                >
                                    <DialogTrigger asChild>
                                        <Button variant="outline">
                                            <Pencil />
                                        </Button>
                                    </DialogTrigger>
                                    <DialogContent className="sm:max-w-[425px]">
                                        <form onSubmit={handleUpdatePond}>
                                            <DialogHeader>
                                                <DialogTitle>
                                                    {t(
                                                        'ponds:details.edit_pond_title',
                                                    )}
                                                </DialogTitle>
                                                {/* <DialogDescription>
                                            {t("ponds:details.edit_pond_description")}
                                        </DialogDescription> */}
                                            </DialogHeader>
                                            <div className="mt-3 grid gap-4">
                                                <div className="grid gap-3">
                                                    <Label className="text-sm leading-none font-medium">
                                                        {t(
                                                            'ponds:details.edit_pond_name_label',
                                                        )}
                                                    </Label>
                                                    <Input
                                                        id="pond_name"
                                                        name="pond_name"
                                                        defaultValue={pond.name}
                                                        disabled={updating}
                                                        aria-invalid={
                                                            !!errors.name
                                                        }
                                                    />
                                                    {errors.name && (
                                                        <p className="text-sm text-fehler">
                                                            {errors.name[0]}
                                                        </p>
                                                    )}
                                                </div>

                                                {pond.is_owner && (
                                                    <div className="grid gap-2">
                                                        <Label className="text-sm leading-none font-medium">
                                                            {t(
                                                                'ponds:visibility.label',
                                                            )}
                                                        </Label>

                                                        <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-accent/20">
                                                            <input
                                                                type="radio"
                                                                name="visibility"
                                                                value="private"
                                                                className="mt-1"
                                                                defaultChecked={
                                                                    pond.visibility !==
                                                                    'team'
                                                                }
                                                                disabled={
                                                                    updating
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

                                                        <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-accent/20">
                                                            <input
                                                                type="radio"
                                                                name="visibility"
                                                                value="team"
                                                                className="mt-1"
                                                                defaultChecked={
                                                                    pond.visibility ===
                                                                    'team'
                                                                }
                                                                disabled={
                                                                    updating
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

                                                        <div className="flex items-center gap-2 pl-3">
                                                            <input
                                                                id="team_readonly_edit"
                                                                name="team_readonly"
                                                                type="checkbox"
                                                                defaultChecked={
                                                                    pond.team_permission ===
                                                                    'read'
                                                                }
                                                                disabled={
                                                                    updating
                                                                }
                                                            />
                                                            <Label
                                                                htmlFor="team_readonly_edit"
                                                                className="text-xs font-normal text-muted-foreground"
                                                            >
                                                                {t(
                                                                    'ponds:visibility.team_readonly',
                                                                )}
                                                            </Label>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                            <DialogFooter className="mt-2">
                                                <DialogClose asChild>
                                                    <Button variant="outline">
                                                        {t(
                                                            'common:actions.cancel',
                                                        )}
                                                    </Button>
                                                </DialogClose>
                                                <Button
                                                    type="submit"
                                                    disabled={updating}
                                                >
                                                    {updating
                                                        ? t(
                                                              'common:actions.saving',
                                                          )
                                                        : t(
                                                              'common:actions.save',
                                                          )}
                                                </Button>
                                            </DialogFooter>
                                        </form>
                                    </DialogContent>
                                </Dialog>
                            )}

                            {/* DELETE POND BUTTON */}
                            {pond.is_owner && (
                                <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                        <Button variant="destructive">
                                            {t('ponds:details.delete_button')}
                                        </Button>
                                    </AlertDialogTrigger>

                                    <AlertDialogContent>
                                        <AlertDialogHeader className="items-center text-center">
                                            <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/20 dark:bg-destructive/35">
                                                <TriangleAlertIcon className="size-6 text-destructive" />
                                            </div>
                                            <AlertDialogTitle>
                                                {t(
                                                    'ponds:details.delete_title',
                                                )}
                                            </AlertDialogTitle>

                                            <AlertDialogDescription>
                                                <Trans
                                                    i18nKey="ponds:details.delete_text"
                                                    values={{ name: pond.name }}
                                                    components={{
                                                        strong: <strong />,
                                                    }}
                                                />
                                            </AlertDialogDescription>
                                        </AlertDialogHeader>

                                        <AlertDialogFooter>
                                            <AlertDialogCancel>
                                                {t('common:actions.cancel')}
                                            </AlertDialogCancel>

                                            <AlertDialogAction
                                                className="bg-destructive text-white hover:bg-destructive dark:bg-destructive/60"
                                                onClick={() =>
                                                    router.delete(
                                                        destroyPond.url(
                                                            pond.id,
                                                        ),
                                                    )
                                                }
                                            >
                                                {t(
                                                    'ponds:details.delete_confirm',
                                                )}
                                            </AlertDialogAction>
                                        </AlertDialogFooter>
                                    </AlertDialogContent>
                                </AlertDialog>
                            )}
                        </div>
                    </div>
                </div>

                {/* -------------------------------------------------------------- */}
                {/* UPLOAD ZONE */}
                {/* -------------------------------------------------------------- */}
                {canWrite && (
                    <>
                        <input
                            ref={folderInputRef}
                            type="file"
                            // @ts-expect-error - nicht im React-Typ, aber von allen
                            // gaengigen Browsern unterstuetzt
                            webkitdirectory=""
                            directory=""
                            multiple
                            className="hidden"
                            onChange={handleFolderPick}
                        />
                        <div
                            {...getRootProps()}
                            className={cn(
                                'cursor-pointer rounded-2xl border border-dashed p-10 text-center transition',
                                isDragActive
                                    ? 'bg-muted/40'
                                    : uploading
                                      ? 'cursor-not-allowed bg-muted/10'
                                      : 'bg-muted/30 hover:bg-muted/40',
                            )}
                        >
                            <input {...getInputProps()} />

                            <UploadCloud className="mx-auto mb-3 h-10 w-10" />

                            {uploading ? (
                                <p className="text-base font-medium text-info">
                                    {t('ponds:details.upload_running')}
                                </p>
                            ) : isDragActive ? (
                                <p className="text-base font-medium">
                                    {t('ponds:details.upload_drag_active')}
                                </p>
                            ) : (
                                <>
                                    <p className="text-base font-medium">
                                        {t('ponds:details.upload_zone_idle')}
                                    </p>
                                    {effectiveUploadTarget && (
                                        <p className="mt-1 flex items-center justify-center gap-1 text-sm text-muted-foreground">
                                            <FolderOpen className="h-3.5 w-3.5" />
                                            {t(
                                                'ponds:details.browser.upload_into',
                                                {
                                                    folder: effectiveUploadTarget,
                                                },
                                            )}
                                        </p>
                                    )}
                                </>
                            )}
                        </div>

                        <div className="mt-2 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                            <span>{t('ponds:details.folders.or')}</span>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={uploading}
                                onClick={() => folderInputRef.current?.click()}
                            >
                                <FolderOpen className="mr-2 h-4 w-4" />
                                {t('ponds:details.folders.pick_folder')}
                            </Button>
                        </div>

                        {/* Upload Progress */}
                        {uploading && (
                            <div className="mt-2 space-y-2">
                                {/* Bewusst die Progress-Komponente statt eines nativen
                            <progress>: Das native Element nimmt die
                            Akzentfarbe des Browsers — unter macOS ein
                            Leuchtgruen, das in der Palette nicht vorkommt. */}
                                <div className="flex items-center gap-4">
                                    <Progress
                                        value={uploadPercent}
                                        className="h-2 flex-1"
                                    />
                                    <p className="text-sm ps-zahlen text-muted-foreground">
                                        {uploadPercent}%
                                    </p>
                                </div>

                                {/* Nach dem letzten Stueck setzt der Server die Datei
                            zusammen. Das kann dauern — ohne eigenen Hinweis
                            stuenden hier 100 % und „00:00", und es saehe
                            fertig aus, obwohl es das nicht ist. */}
                                <p className="text-sm text-muted-foreground">
                                    {finalizing ? (
                                        t('ponds:details.upload_finalizing')
                                    ) : (
                                        <>
                                            {t('ponds:details.upload_speed', {
                                                speed: uploadSpeed,
                                            })}{' '}
                                            ·{' '}
                                            {t('ponds:details.upload_eta', {
                                                eta: uploadEta,
                                            })}
                                        </>
                                    )}
                                </p>

                                {/* Beim Zusammensetzen gibt es nichts mehr abzubrechen,
                            was der Abbruch noch retten wuerde. */}
                                {!finalizing && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="mt-1"
                                        onClick={() =>
                                            abortRef.current?.abort()
                                        }
                                    >
                                        {t('ponds:details.upload_cancel')}
                                    </Button>
                                )}
                            </div>
                        )}

                        {uploadErrors.length > 0 && (
                            <ul className="list-disc pl-5 text-fehler">
                                {uploadErrors.map((e, i) => (
                                    <li key={i}>{e}</li>
                                ))}
                            </ul>
                        )}
                    </>
                )}

                {/* -------------------------------------------------------------- */}
                {/* FILES TABLE */}
                {/* -------------------------------------------------------------- */}
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="flex items-center text-xl font-semibold">
                            <FileIcon className="mr-2 h-5 w-5" />{' '}
                            {t('ponds:details.files_title')}
                        </h2>

                        <div className="flex items-center gap-2">
                            {/* Ansichtswechsel: flache Liste oder Ordner */}
                            <div className="flex rounded-lg border p-0.5">
                                <button
                                    type="button"
                                    onClick={() => setFileView('list')}
                                    aria-pressed={fileView === 'list'}
                                    title={t('ponds:details.browser.view_list')}
                                    className={cn(
                                        'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm transition',
                                        fileView === 'list'
                                            ? 'bg-accent font-medium'
                                            : 'text-muted-foreground hover:bg-accent/50',
                                    )}
                                >
                                    <List className="h-4 w-4" />
                                    <span className="hidden sm:inline">
                                        {t('ponds:details.browser.view_list')}
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setFileView('folders')}
                                    aria-pressed={fileView === 'folders'}
                                    title={t(
                                        'ponds:details.browser.view_folders',
                                    )}
                                    className={cn(
                                        'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm transition',
                                        fileView === 'folders'
                                            ? 'bg-accent font-medium'
                                            : 'text-muted-foreground hover:bg-accent/50',
                                    )}
                                >
                                    <FolderOpen className="h-4 w-4" />
                                    <span className="hidden sm:inline">
                                        {t(
                                            'ponds:details.browser.view_folders',
                                        )}
                                    </span>
                                </button>
                            </div>

                            <DownloadZipButton
                                pondId={pond.id}
                                pondName={pond.name}
                                disabled={disableDownload}
                            />
                        </div>
                    </div>

                    {!filesLoadedOnce ? (
                        <Deferred
                            data="files"
                            fallback={<PondFilesTableSkeleton />}
                        >
                            {filesView}
                        </Deferred>
                    ) : (
                        filesView
                    )}
                </div>

                {/* -------------------------------------------------------------- */}
                {/* LINKS — Download, Upload oder beides                            */}
                {/* -------------------------------------------------------------- */}
                <PondLinksTable
                    pondId={pond.id}
                    canWrite={canWrite}
                    forcePasswordForLinks={props.force_password_for_links}
                    minLengthPassword={props.min_length_password}
                    forceExpirationDate={props.force_expiration_date}
                    maxLinkDuration={props.max_link_duration}
                />

                {/* -------------------------------------------------------------- */}
                {/* COLLABORATORS */}
                {/* -------------------------------------------------------------- */}
                <CollaboratorsSection
                    pond={pond}
                    collaborators={collaborators}
                    availableUsers={available_users}
                    isOwner={pond.is_owner}
                />

                {/* -------------------------------------------------------------- */}
                {/* PREVIEW */}
                {/* -------------------------------------------------------------- */}
                <PreviewDialog
                    open={previewOpen}
                    onOpenChange={setPreviewOpen}
                    title={previewName}
                    mimeType={previewMime}
                    url={previewUrl}
                    hasPrevious={previewIndex > 0}
                    hasNext={previewIndex < previewableFiles.length - 1}
                    onPrevious={navigatePrev}
                    onNext={navigateNext}
                />
            </div>
        </AppLayout>
    );
}

// -----------------------------------------------------------------------------
// Collaborators Section
// -----------------------------------------------------------------------------

interface CollaboratorsSectionProps {
    pond: Pond;
    collaborators: Collaborator[];
    availableUsers: AvailableUser[];
    isOwner: boolean;
}

function CollaboratorsSection({
    pond,
    collaborators,
    availableUsers,
    isOwner,
}: CollaboratorsSectionProps) {
    const { t } = useTranslation();
    const [dialogOpen, setDialogOpen] = React.useState(false);
    const [comboOpen, setComboOpen] = React.useState(false);
    const [selectedUserId, setSelectedUserId] = React.useState<number | null>(
        null,
    );
    // Auf einem Nur-Lesen-Team-Pond bewirkt "read" nichts — dort ist das
    // Hinzufuegen nur sinnvoll, um Schreibrecht zu geben.
    const defaultPermission: 'read' | 'write' =
        pond.visibility === 'team' ? 'write' : 'read';
    const [permission, setPermission] = React.useState<'read' | 'write'>(
        defaultPermission,
    );
    const [adding, setAdding] = React.useState(false);
    const [removeTarget, setRemoveTarget] = React.useState<Collaborator | null>(
        null,
    );

    const selectedUser =
        availableUsers.find((u) => u.id === selectedUserId) ?? null;

    const handleAdd = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedUser) return;
        setAdding(true);
        router.post(
            `/ponds/${pond.id}/collaborators`,
            { email: selectedUser.email, permission },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    setSelectedUserId(null);
                    setPermission(defaultPermission);
                    setDialogOpen(false);
                    router.reload({
                        only: ['collaborators', 'available_users'],
                    });
                },
                onFinish: () => setAdding(false),
            },
        );
    };

    const handleRemove = () => {
        if (!removeTarget) return;
        router.delete(
            `/ponds/${pond.id}/collaborators/${removeTarget.user_id}`,
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    setRemoveTarget(null);
                    router.reload({
                        only: ['collaborators', 'available_users'],
                    });
                },
            },
        );
    };

    const isTeamPond = pond.visibility === 'team';
    const teamMayWrite = isTeamPond && pond.team_permission === 'write';

    // Auf einem Team-Pond mit Schreibrecht hat ohnehin jeder vollen Zugriff —
    // ein Collaborator-Eintrag gewährt dort nichts Zusätzliches. Die Sektion
    // würde nur Verwirrung stiften ("No collaborators yet" auf einem Pond,
    // den das ganze Team bearbeiten darf).
    if (teamMayWrite) {
        return (
            <div className="space-y-2">
                <h2 className="flex items-center gap-2 text-xl font-semibold">
                    <Users className="h-5 w-5" />
                    {t('ponds:details.collaborators.title')}
                </h2>
                <div className="rounded-lg border p-4 text-sm text-muted-foreground">
                    {t('ponds:visibility.team_full_access_hint')}
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-2">
            {/* Header */}
            <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-xl font-semibold">
                    <Users className="h-5 w-5" />
                    {isTeamPond
                        ? t('ponds:visibility.team_exceptions_title')
                        : t('ponds:details.collaborators.title')}
                </h2>

                {isOwner && (
                    <Dialog
                        open={dialogOpen}
                        onOpenChange={(o) => {
                            setDialogOpen(o);
                            if (!o) {
                                setSelectedUserId(null);
                                setPermission(defaultPermission);
                            }
                        }}
                    >
                        <DialogTrigger asChild>
                            <Button disabled={availableUsers.length === 0}>
                                <UserPlus className="mr-2 h-4 w-4" />
                                {t('ponds:details.collaborators.add_button')}
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-md">
                            <DialogHeader>
                                <DialogTitle>
                                    {t(
                                        'ponds:details.collaborators.dialog_title',
                                    )}
                                </DialogTitle>
                                <DialogDescription>
                                    {t(
                                        'ponds:details.collaborators.dialog_description',
                                    )}
                                </DialogDescription>
                            </DialogHeader>

                            <form
                                onSubmit={handleAdd}
                                className="mt-2 space-y-4"
                            >
                                {/* Combobox user picker */}
                                <div className="space-y-1">
                                    <label className="text-sm font-medium">
                                        {t(
                                            'ponds:details.collaborators.col_user',
                                        )}
                                    </label>
                                    <Popover
                                        open={comboOpen}
                                        onOpenChange={setComboOpen}
                                    >
                                        <PopoverTrigger asChild>
                                            <Button
                                                variant="outline"
                                                role="combobox"
                                                aria-expanded={comboOpen}
                                                className="w-full justify-between font-normal"
                                            >
                                                {selectedUser
                                                    ? `${selectedUser.name} (${selectedUser.email})`
                                                    : t(
                                                          'ponds:details.collaborators.select_user',
                                                      )}
                                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent
                                            className="w-[var(--radix-popover-trigger-width)] p-0"
                                            align="start"
                                        >
                                            <Command>
                                                <CommandInput
                                                    placeholder={t(
                                                        'ponds:details.collaborators.search_placeholder',
                                                    )}
                                                />
                                                <CommandList>
                                                    <CommandEmpty>
                                                        {t(
                                                            'ponds:details.collaborators.no_users_available',
                                                        )}
                                                    </CommandEmpty>
                                                    <CommandGroup>
                                                        {availableUsers.map(
                                                            (u) => (
                                                                <CommandItem
                                                                    key={u.id}
                                                                    value={`${u.name} ${u.email}`}
                                                                    onSelect={() => {
                                                                        setSelectedUserId(
                                                                            u.id,
                                                                        );
                                                                        setComboOpen(
                                                                            false,
                                                                        );
                                                                    }}
                                                                >
                                                                    <Check
                                                                        className={`mr-2 h-4 w-4 ${selectedUserId === u.id ? 'opacity-100' : 'opacity-0'}`}
                                                                    />
                                                                    <span>
                                                                        {u.name}
                                                                    </span>
                                                                    <span className="ml-1 text-xs text-muted-foreground">
                                                                        (
                                                                        {
                                                                            u.email
                                                                        }
                                                                        )
                                                                    </span>
                                                                </CommandItem>
                                                            ),
                                                        )}
                                                    </CommandGroup>
                                                </CommandList>
                                            </Command>
                                        </PopoverContent>
                                    </Popover>
                                </div>

                                {/* Permission select */}
                                <div className="space-y-1">
                                    <label className="text-sm font-medium">
                                        {t(
                                            'ponds:details.collaborators.permission_label',
                                        )}
                                    </label>
                                    <Select
                                        value={permission}
                                        onValueChange={(v) =>
                                            setPermission(v as 'read' | 'write')
                                        }
                                    >
                                        <SelectTrigger className="w-full">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="read">
                                                {t(
                                                    'ponds:details.collaborators.permission_read',
                                                )}
                                            </SelectItem>
                                            <SelectItem value="write">
                                                {t(
                                                    'ponds:details.collaborators.permission_write',
                                                )}
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <DialogFooter>
                                    <DialogClose asChild>
                                        <Button variant="outline" type="button">
                                            {t('common:actions.cancel')}
                                        </Button>
                                    </DialogClose>
                                    <Button
                                        type="submit"
                                        disabled={adding || !selectedUser}
                                    >
                                        {t(
                                            'ponds:details.collaborators.add_button',
                                        )}
                                    </Button>
                                </DialogFooter>
                            </form>
                        </DialogContent>
                    </Dialog>
                )}
            </div>

            {/* Table */}
            <div className="rounded-2xl border bg-background p-4">
                {collaborators.length === 0 ? (
                    <p className="py-2 text-sm text-muted-foreground">
                        {isTeamPond
                            ? t('ponds:visibility.team_no_exceptions')
                            : t('ponds:details.collaborators.no_collaborators')}
                    </p>
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b">
                                <th className="pb-2 text-left font-medium text-muted-foreground">
                                    {t('ponds:details.collaborators.col_user')}
                                </th>
                                <th className="pb-2 text-left font-medium text-muted-foreground">
                                    {t(
                                        'ponds:details.collaborators.col_permission',
                                    )}
                                </th>
                                {isOwner && (
                                    <th className="pb-2 text-right font-medium text-muted-foreground">
                                        {t(
                                            'ponds:details.collaborators.col_actions',
                                        )}
                                    </th>
                                )}
                            </tr>
                        </thead>
                        <tbody>
                            {collaborators.map((c) => (
                                <tr
                                    key={c.id}
                                    className="border-b last:border-0"
                                >
                                    <td className="py-3">
                                        <div className="font-medium">
                                            {c.name}
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            {c.email}
                                        </div>
                                    </td>
                                    <td className="py-3">
                                        <Badge
                                            variant="outline"
                                            className="font-normal"
                                        >
                                            {c.permission === 'write'
                                                ? t(
                                                      'ponds:details.collaborators.permission_write',
                                                  )
                                                : t(
                                                      'ponds:details.collaborators.permission_read',
                                                  )}
                                        </Badge>
                                    </td>
                                    {isOwner && (
                                        <td className="py-3 text-right">
                                            <Button
                                                size="icon"
                                                variant="ghost"
                                                onClick={() =>
                                                    setRemoveTarget(c)
                                                }
                                            >
                                                <Trash2Icon className="h-4 w-4" />
                                            </Button>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Remove confirm dialog */}
            <AlertDialog
                open={!!removeTarget}
                onOpenChange={(open) => !open && setRemoveTarget(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader className="items-center text-center">
                        <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/20 dark:bg-destructive/35">
                            <TriangleAlertIcon className="size-6 text-destructive" />
                        </div>
                        <AlertDialogTitle>
                            {t('ponds:details.collaborators.remove_title')}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('ponds:details.collaborators.remove_message', {
                                name:
                                    removeTarget?.name ??
                                    removeTarget?.email ??
                                    '',
                            })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            {t('common:actions.cancel')}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive text-white hover:bg-destructive dark:bg-destructive/60"
                            onClick={handleRemove}
                        >
                            {t('common:actions.delete')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
