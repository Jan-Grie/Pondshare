// resources/js/components/preview-dialog.tsx

import { Button } from '@/components/ui/button';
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
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface PreviewDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    mimeType: string;
    url: string;
    hasPrevious?: boolean;
    hasNext?: boolean;
    onPrevious?: () => void;
    onNext?: () => void;
}

export default function PreviewDialog({
    open,
    onOpenChange,
    title,
    mimeType,
    url,
    hasPrevious = false,
    hasNext = false,
    onPrevious,
    onNext,
}: PreviewDialogProps) {
    const { t } = useTranslation();

    // Loading Status
    const [isLoading, setIsLoading] = useState(true);

    // Reset loading whenever the dialog opens or new URL
    useEffect(() => {
        if (open) {
            setIsLoading(true);
        }
    }, [open, url]);

    // Keyboard navigation
    useEffect(() => {
        if (!open) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'ArrowLeft' && hasPrevious) {
                onPrevious?.();
            } else if (e.key === 'ArrowRight' && hasNext) {
                onNext?.();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [open, hasPrevious, hasNext, onPrevious, onNext]);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogTrigger asChild>
                <span />
            </DialogTrigger>

            <DialogContent className="!w-[90vw] !max-w-none sm:!max-w-none">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>
                        {t('common:previewDialog.description')}
                    </DialogDescription>
                </DialogHeader>

                <div className="relative mt-4 flex min-h-[200px] items-center justify-center">
                    {/* Spinner */}
                    {isLoading && (
                        <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/50 backdrop-blur-sm">
                            <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
                        </div>
                    )}

                    {/* === IMAGE === */}
                    {mimeType.startsWith('image/') && (
                        <img
                            src={url}
                            alt={title}
                            onLoad={() => setIsLoading(false)}
                            onError={() => setIsLoading(false)}
                            className={`max-h-[80vh] w-full object-contain ${isLoading ? 'opacity-0' : 'opacity-100'}`}
                        />
                    )}

                    {/* === PDF === */}
                    {mimeType === 'application/pdf' && (
                        <iframe
                            src={url}
                            title={title}
                            onLoad={() => setIsLoading(false)}
                            className={`h-[80vh] w-full border-none ${isLoading ? 'opacity-0' : 'opacity-100'}`}
                        />
                    )}

                    {/* === VIDEO === */}
                    {mimeType.startsWith('video/') && (
                        <video
                            controls
                            src={url}
                            onLoadedData={() => setIsLoading(false)}
                            onError={() => setIsLoading(false)}
                            className={`max-h-[60vh] w-full ${isLoading ? 'opacity-0' : 'opacity-100'}`}
                        />
                    )}

                    {/* === AUDIO === */}
                    {mimeType.startsWith('audio/') && (
                        <audio
                            controls
                            src={url}
                            onLoadedData={() => setIsLoading(false)}
                            onError={() => setIsLoading(false)}
                            className={`w-full ${isLoading ? 'opacity-0' : 'opacity-100'}`}
                        />
                    )}

                    {/* === TEXT FILES === */}
                    {mimeType.startsWith('text/') && (
                        <iframe
                            src={url}
                            title={title}
                            onLoad={() => setIsLoading(false)}
                            onError={() => setIsLoading(false)}
                            className={`h-[80vh] w-full border-none ${isLoading ? 'opacity-0' : 'opacity-100'}`}
                        />
                    )}

                    {/* === UNSUPPORTED === */}
                    {!(
                        mimeType.startsWith('image/') ||
                        mimeType === 'application/pdf' ||
                        mimeType.startsWith('video/') ||
                        mimeType.startsWith('audio/') ||
                        mimeType.startsWith('text/')
                    ) && (
                        <p className="py-4 text-center text-muted-foreground">
                            {t('common:previewDialog.unsupported_file_type')}
                        </p>
                    )}
                </div>

                <DialogFooter className="flex items-center justify-between sm:justify-between">
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            size="icon"
                            disabled={!hasPrevious}
                            onClick={onPrevious}
                            title={t('common:actions.previous')}
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            size="icon"
                            disabled={!hasNext}
                            onClick={onNext}
                            title={t('common:actions.next')}
                        >
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                    </div>

                    <DialogClose asChild>
                        <Button variant="secondary">
                            {t('common:actions.close')}
                        </Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
