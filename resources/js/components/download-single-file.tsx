import { Button } from '@/components/ui/button';
import { DownloadIcon, Loader2Icon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

export function DownloadSingleFileButton({
    fileId,
    disabled,
}: {
    fileId: number;
    disabled?: boolean;
}) {
    const { t } = useTranslation();
    const [isLoading, setIsLoading] = useState(false);

    const handleDownload = () => {
        if (disabled) return;
        setIsLoading(true);
        console.log('Preparing download for file ID:', fileId);
        toast.info(t('common:download.preparing'), {
            description: t('common:download.loading'),
            duration: 3000,
        });

        window.location.href = `/files/${fileId}/download`;

        setIsLoading(false);
        toast.success(t('common:download.started'), {
            description: t('common:download.in_progress'),
        });
    };

    return (
        <Button
            size="icon"
            variant="ghost"
            title={t('common:download.title')}
            onClick={handleDownload}
            disabled={isLoading || disabled}
        >
            {isLoading ? (
                <Loader2Icon className="h-4 w-4 animate-spin" />
            ) : (
                <DownloadIcon className="h-4 w-4" />
            )}
        </Button>
    );
}
