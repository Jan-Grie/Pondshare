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
    ActivityIcon,
    Check,
    ChevronsUpDown,
    EllipsisVertical,
    FileIcon,
    FileMinusIcon,
    FileUpIcon,
    FolderMinusIcon,
    FolderOpen,
    FolderPlusIcon,
    LinkIcon,
    List,
    Pencil,
    Trash2Icon,
    TriangleAlertIcon,
    UploadCloud,
    UserPlus,
    Users,
} from 'lucide-react';

// Child Components
import { Breadcrumbs } from '@/components/breadcrumbs';
import { IconTile, PondTile } from '@/components/icon-tile';
import PreviewDialog from '@/components/PreviewDialog';
import { Card } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getDateFnsLocale } from '@/lib/getDateFnsLocale';
import { VisibilityBadge } from '@/pages/dashboard/card-list';
import LinkDialog from '@/pages/ponds/LinkDialog';
import PondFilesBrowser from '@/pages/ponds/PondFilesBrowser';
import PondFilesTable from '@/pages/ponds/PondFilesTable';
import PondLinksTable from '@/pages/ponds/PondLinksTable';
import { formatDistanceToNow } from 'date-fns';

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

export interface PondActivityItem {
    id: number;
    type: string;
    description: string;
    actor: string | null;
    when: string;
}

interface PondDetailProps {
    pond: Pond;
    files?: FileItem[];
    links: { items: any[] };
    activities?: PondActivityItem[];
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

    const {
        getRootProps,
        getInputProps,
        isDragActive,
        open: openFileDialog,
    } = useDropzone({
        onDrop,
        multiple: true,
        disabled: uploading || !canWrite,
        maxSize: 5 * 1024 * 1024 * 1024, // 5 GB
        // Das App-Design setzt zwei eigene Schaltflaechen in die Ablageflaeche.
        // Ohne noClick wuerde jeder Klick darauf zusaetzlich die Dateiauswahl
        // oeffnen — einmal vom Knopf, einmal von der Flaeche.
        noClick: true,
        noKeyboard: true,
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
    const [deletePondOpen, setDeletePondOpen] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    // Welcher Reiter offen ist. Die Suche und die Pond-Liste steuern mit
    // ?tab= oder ?share_link= gezielt einen an — sonst stehen die Dateien
    // vorn, so wie im App-Design.
    const [tab, setTab] = useState('files');

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const gewuenscht = params.get('tab');

        if (
            gewuenscht &&
            ['files', 'links', 'people', 'activity'].includes(gewuenscht)
        ) {
            setTab(gewuenscht);
            return;
        }

        if (
            params.get('share_link') ||
            params.get('upload_link') ||
            params.get('link')
        ) {
            setTab('links');
        }
    }, []);

    const linkCount = props.links?.items?.length ?? 0;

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

    // Ansichtswechsel und "Als ZIP" sitzen im App-Design in derselben Zeile
    // wie Filter beziehungsweise Pfad - deshalb gehen sie als Werkzeugleiste
    // in die jeweilige Ansicht hinein.
    const filesToolbar = (
        <>
            <div className="inline-flex items-center rounded-md bg-muted p-1">
                {(
                    [
                        ['list', List, 'ponds:details.browser.view_list'],
                        [
                            'folders',
                            FolderOpen,
                            'ponds:details.browser.view_folders',
                        ],
                    ] as const
                ).map(([wert, Zeichen, schluessel]) => (
                    <button
                        key={wert}
                        type="button"
                        onClick={() => setFileView(wert)}
                        aria-pressed={fileView === wert}
                        title={t(schluessel)}
                        className={cn(
                            'flex cursor-pointer items-center gap-1.5 rounded-sm px-3 py-1.5 text-small font-medium transition-colors',
                            fileView === wert
                                ? 'bg-background text-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        <Zeichen className="size-4" />
                        <span className="hidden sm:inline">
                            {t(schluessel)}
                        </span>
                    </button>
                ))}
            </div>

            <DownloadZipButton
                pondId={pond.id}
                pondName={pond.name}
                disabled={disableDownload}
            />
        </>
    );

    const filesView =
        fileView === 'folders' ? (
            <PondFilesBrowser
                pondId={pond.id}
                files={files}
                canWrite={canWrite}
                onPreview={openPreview}
                onDeleteFile={deleteFileHandler}
                onPathChange={setUploadTarget}
                toolbar={filesToolbar}
            />
        ) : (
            <PondFilesTable
                files={files}
                canWrite={canWrite}
                showNewFilesBanner={showNewFilesBanner}
                onPreview={openPreview}
                onReloadFiles={onReloadFiles}
                onDeleteFile={deleteFileHandler}
                toolbar={filesToolbar}
            />
        );

    const zusammenfassung = (
        <>
            {t('ponds:details.summary_files', {
                count: totalFiles,
                size: formatBytes(totalSizeBytes),
            })}
            {' · '}
            {t('ponds:details.summary_created', {
                date: format(new Date(pond.created_at), 'dd.MM.yyyy'),
                name: pond.owner_name ?? '',
            })}
        </>
    );

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={pond.name} />

            {/* Der Pfad steht im App-Design direkt ueber der Ueberschrift. */}
            <Breadcrumbs breadcrumbs={breadcrumbs} />

            {/* -------------------------------------------------------------- */}
            {/* HEADER */}
            {/* -------------------------------------------------------------- */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-4">
                    <IconTile className="size-14 rounded-lg [&>svg]:size-7">
                        <PondTile bare />
                    </IconTile>

                    <div className="min-w-0 space-y-2">
                        <h1 className="truncate text-h1 text-foreground">
                            {pond.name}
                        </h1>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-small text-muted-foreground">
                            <VisibilityBadge visibility={pond.visibility} />

                            {!filesLoadedOnce ? (
                                <Deferred
                                    data="files"
                                    fallback={
                                        <Skeleton className="h-4 w-[250px]" />
                                    }
                                >
                                    <span>{zusammenfassung}</span>
                                </Deferred>
                            ) : (
                                <span>{zusammenfassung}</span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2 sm:shrink-0">
                    {canWrite && (
                        <Dialog
                            open={editDialogOpen}
                            onOpenChange={handleDialogOpenChange}
                        >
                            <DialogTrigger asChild>
                                <Button
                                    variant="outline"
                                    size="icon-lg"
                                    aria-label={t(
                                        'ponds:details.edit_pond_title',
                                    )}
                                >
                                    <Pencil className="size-4" />
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-[425px]">
                                <form onSubmit={handleUpdatePond}>
                                    <DialogHeader>
                                        <DialogTitle>
                                            {t('ponds:details.edit_pond_title')}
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
                                                aria-invalid={!!errors.name}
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
                                                        disabled={updating}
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
                                                        disabled={updating}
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
                                                        disabled={updating}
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
                                                {t('common:actions.cancel')}
                                            </Button>
                                        </DialogClose>
                                        <Button
                                            type="submit"
                                            disabled={updating}
                                        >
                                            {updating
                                                ? t('common:actions.saving')
                                                : t('common:actions.save')}
                                        </Button>
                                    </DialogFooter>
                                </form>
                            </DialogContent>
                        </Dialog>
                    )}

                    {canWrite && (
                        <LinkDialog
                            pondId={pond.id}
                            forcePasswordForLinks={
                                props.force_password_for_links
                            }
                            forceExpirationDate={props.force_expiration_date}
                            minLengthPassword={props.min_length_password}
                            maxLinkDuration={props.max_link_duration}
                            trigger={
                                <Button size="lg">
                                    <LinkIcon className="size-4" />
                                    {t('ponds:details.links.create_button')}
                                </Button>
                            }
                        />
                    )}

                    {pond.is_owner && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    variant="outline"
                                    size="icon-lg"
                                    aria-label={t('ponds:actions')}
                                >
                                    <EllipsisVertical className="size-4" />
                                </Button>
                            </DropdownMenuTrigger>

                            <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                    variant="destructive"
                                    onSelect={() => setDeletePondOpen(true)}
                                >
                                    <Trash2Icon className="size-4" />
                                    {t('ponds:details.delete_button')}
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>
            </div>

            {/* Loeschen liegt ausserhalb des Menues — Radix nimmt den Dialog
                sonst beim Schliessen des Menues gleich mit. */}
            <AlertDialog open={deletePondOpen} onOpenChange={setDeletePondOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader className="items-center text-center">
                        <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-fehler-flaeche">
                            <TriangleAlertIcon className="size-6 text-fehler" />
                        </div>
                        <AlertDialogTitle>
                            {t('ponds:details.delete_title')}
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
                                router.delete(destroyPond.url(pond.id))
                            }
                        >
                            {t('ponds:details.delete_confirm')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* -------------------------------------------------------------- */}
            {/* REITER */}
            {/* -------------------------------------------------------------- */}
            <Tabs value={tab} onValueChange={setTab} className="gap-6">
                {/* Die Reiter sind im App-Design keine Segmente, sondern
                    Beschriftungen auf einer durchgehenden Linie, die aktive
                    mit einem Strich darunter. */}
                <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b border-border bg-transparent p-0">
                    {(
                        [
                            ['files', FileIcon, 'files', totalFiles],
                            ['links', LinkIcon, 'links', linkCount],
                            ['people', Users, 'people', null],
                            ['activity', ActivityIcon, 'activity', null],
                        ] as const
                    ).map(([wert, Zeichen, schluessel, anzahl]) => (
                        <TabsTrigger
                            key={wert}
                            value={wert}
                            className="h-auto flex-none cursor-pointer rounded-none border-0 border-b-2 border-transparent bg-transparent px-3 py-3 text-[15px] font-medium text-muted-foreground shadow-none hover:text-foreground data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
                        >
                            <Zeichen className="size-4" />
                            {t(`ponds:details.tabs.${schluessel}`)}
                            {anzahl !== null && (
                                <span className="text-small ps-zahlen text-muted-foreground">
                                    {anzahl}
                                </span>
                            )}
                        </TabsTrigger>
                    ))}
                </TabsList>

                {/* ---------------------------------------------------------- */}
                {/* DATEIEN */}
                {/* ---------------------------------------------------------- */}
                <TabsContent value="files" className="space-y-4">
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
                                    'flex flex-col gap-4 rounded-lg border border-dashed border-border p-5 transition-colors sm:flex-row sm:items-center',
                                    isDragActive &&
                                        'border-primary bg-muted/60',
                                    uploading && 'opacity-70',
                                )}
                            >
                                <input {...getInputProps()} />

                                <IconTile
                                    variant="ruhig"
                                    className="size-11 [&>svg]:size-5"
                                >
                                    <UploadCloud />
                                </IconTile>

                                <div className="min-w-0 flex-1">
                                    <p className="text-body font-semibold text-foreground">
                                        {uploading
                                            ? t('ponds:details.upload_running')
                                            : isDragActive
                                              ? t(
                                                    'ponds:details.upload_drag_active',
                                                )
                                              : t(
                                                    'ponds:details.upload_zone_title',
                                                )}
                                    </p>

                                    <p className="text-small text-muted-foreground">
                                        {effectiveUploadTarget
                                            ? t(
                                                  'ponds:details.browser.upload_into',
                                                  {
                                                      folder: effectiveUploadTarget,
                                                  },
                                              )
                                            : t(
                                                  'ponds:details.upload_zone_hint',
                                              )}
                                    </p>
                                </div>

                                <div className="flex shrink-0 flex-wrap gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="lg"
                                        disabled={uploading}
                                        onClick={() =>
                                            folderInputRef.current?.click()
                                        }
                                    >
                                        <FolderOpen className="size-4" />
                                        {t('ponds:details.folders.pick_folder')}
                                    </Button>

                                    <Button
                                        type="button"
                                        size="lg"
                                        disabled={uploading}
                                        onClick={openFileDialog}
                                    >
                                        <UploadCloud className="size-4" />
                                        {t('ponds:details.folders.pick_files')}
                                    </Button>
                                </div>
                            </div>

                            {/* Upload Progress */}
                            {uploading && (
                                <div className="space-y-2">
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
                                                {t(
                                                    'ponds:details.upload_speed',
                                                    {
                                                        speed: uploadSpeed,
                                                    },
                                                )}{' '}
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
                </TabsContent>

                {/* ---------------------------------------------------------- */}
                {/* LINKS — Download, Upload oder beides                        */}
                {/* ---------------------------------------------------------- */}
                <TabsContent value="links">
                    <PondLinksTable
                        pondId={pond.id}
                        canWrite={canWrite}
                        forcePasswordForLinks={props.force_password_for_links}
                        minLengthPassword={props.min_length_password}
                        forceExpirationDate={props.force_expiration_date}
                        maxLinkDuration={props.max_link_duration}
                    />
                </TabsContent>

                {/* ---------------------------------------------------------- */}
                {/* BETEILIGTE */}
                {/* ---------------------------------------------------------- */}
                <TabsContent value="people">
                    <CollaboratorsSection
                        pond={pond}
                        collaborators={collaborators}
                        availableUsers={available_users}
                        isOwner={pond.is_owner}
                    />
                </TabsContent>

                {/* ---------------------------------------------------------- */}
                {/* AKTIVITAET */}
                {/* ---------------------------------------------------------- */}
                <TabsContent value="activity">
                    <Deferred
                        data="activities"
                        fallback={
                            <Card className="p-5">
                                <Skeleton className="h-4 w-[260px]" />
                            </Card>
                        }
                    >
                        <PondActivity activities={props.activities ?? []} />
                    </Deferred>
                </TabsContent>
            </Tabs>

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
        </AppLayout>
    );
}

// -----------------------------------------------------------------------------
// Aktivitaet
// -----------------------------------------------------------------------------

/**
 * Was in diesem Pond passiert ist. Dieselbe Darstellung wie die letzten
 * Aktivitaeten auf dem Dashboard, nur auf einen Pond eingegrenzt.
 */
function PondActivity({ activities }: { activities: PondActivityItem[] }) {
    const { t, i18n } = useTranslation();
    const locale = getDateFnsLocale(i18n.language);

    if (activities.length === 0) {
        return (
            <Card className="p-5">
                <p className="text-body text-muted-foreground">
                    {t('ponds:details.activity.empty')}
                </p>
            </Card>
        );
    }

    const zeichen: Record<string, { icon: React.ReactNode; klasse: string }> = {
        pond_created: {
            icon: <FolderPlusIcon />,
            klasse: 'bg-erfolg-flaeche text-erfolg',
        },
        pond_deleted: {
            icon: <FolderMinusIcon />,
            klasse: 'bg-fehler-flaeche text-fehler',
        },
        file_uploaded: {
            icon: <FileUpIcon />,
            klasse: 'bg-info-flaeche text-info',
        },
        file_deleted: {
            icon: <FileMinusIcon />,
            klasse: 'bg-warnung-flaeche text-warnung',
        },
    };

    return (
        <Card className="gap-0 overflow-hidden py-0">
            <ul>
                {activities.map((eintrag) => {
                    const art = zeichen[eintrag.type];

                    return (
                        <li
                            key={eintrag.id}
                            className="flex items-start gap-3 border-b border-border px-5 py-3.5 last:border-0"
                        >
                            <IconTile
                                variant="ruhig"
                                className={cn('rounded-full', art?.klasse)}
                            >
                                {art?.icon ?? <ActivityIcon />}
                            </IconTile>

                            <div className="min-w-0 flex-1">
                                <p className="text-body leading-snug text-foreground">
                                    {eintrag.description}
                                </p>
                                <p className="text-small text-muted-foreground">
                                    {eintrag.actor ? `${eintrag.actor} · ` : ''}
                                    {formatDistanceToNow(
                                        new Date(eintrag.when),
                                        { addSuffix: true, locale },
                                    )}
                                </p>
                            </div>
                        </li>
                    );
                })}
            </ul>
        </Card>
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
            <Card className="flex-row items-start gap-3 p-5">
                <Users className="mt-0.5 size-[18px] shrink-0 text-muted-foreground" />
                <div className="space-y-1">
                    <p className="text-body font-semibold text-foreground">
                        {t('ponds:details.collaborators.title')}
                    </p>
                    <p className="text-body text-muted-foreground">
                        {t('ponds:visibility.team_full_access_hint')}
                    </p>
                </div>
            </Card>
        );
    }

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between gap-3">
                <h2 className="text-h2 text-foreground">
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
                            <Button
                                size="lg"
                                disabled={availableUsers.length === 0}
                            >
                                <UserPlus className="size-4" />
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
            <Card className="gap-0 overflow-hidden py-0">
                {collaborators.length === 0 ? (
                    <p className="p-5 text-body text-muted-foreground">
                        {isTeamPond
                            ? t('ponds:visibility.team_no_exceptions')
                            : t('ponds:details.collaborators.no_collaborators')}
                    </p>
                ) : (
                    <ul>
                        {collaborators.map((c) => (
                            <li
                                key={c.id}
                                className="flex items-center gap-3 border-b border-border px-5 py-3.5 last:border-0"
                            >
                                <IconTile className="rounded-full">
                                    <Users />
                                </IconTile>

                                <div className="min-w-0 flex-1">
                                    <div className="truncate text-body font-semibold text-foreground">
                                        {c.name}
                                    </div>
                                    <div className="truncate text-small text-muted-foreground">
                                        {c.email}
                                    </div>
                                </div>

                                <Badge className="ps-status-marke px-2.5 py-1">
                                    {c.permission === 'write'
                                        ? t(
                                              'ponds:details.collaborators.permission_write',
                                          )
                                        : t(
                                              'ponds:details.collaborators.permission_read',
                                          )}
                                </Badge>

                                {isOwner && (
                                    <Button
                                        size="icon-sm"
                                        variant="ghost"
                                        aria-label={t('common:actions.delete')}
                                        onClick={() => setRemoveTarget(c)}
                                    >
                                        <Trash2Icon className="size-4" />
                                    </Button>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </Card>

            {/* Remove confirm dialog */}
            <AlertDialog
                open={!!removeTarget}
                onOpenChange={(open) => !open && setRemoveTarget(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader className="items-center text-center">
                        <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-fehler-flaeche">
                            <TriangleAlertIcon className="size-6 text-fehler" />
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
