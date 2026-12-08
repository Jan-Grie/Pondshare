import { Button } from '@/components/ui/button';
import { FolderDownIcon, Loader2Icon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

export function DownloadZipButton({
    pondId,
    pondName,
    disabled,
}: {
    pondId: number;
    pondName: string;
    disabled?: boolean;
}) {
    const { t } = useTranslation();
    const [isLoading, setIsLoading] = useState(false);

    const handleDownload = async () => {
        setIsLoading(true);

        // As an info toast rather than a neutral one, so the info colour
        // from the design tokens applies.
        toast.info(t('common:zip_download.preparing'), {
            description: t('common:zip_download.loading'),
            duration: 3000,
        });

        let downloadFailed = false;
        try {
            const response = await fetch(`/ponds/${pondId}/download-zip`);
            if (!response.ok) throw new Error('Zip download failed');

            const blob = await response.blob();

            const filename = `${pondName}.zip`;

            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        } catch (error) {
            downloadFailed = true;
            toast.error(t('common:zip_download.error'), {
                description: t('common:zip_download.error_description'),
            });
        } finally {
            setIsLoading(false);
            if (!downloadFailed) {
                toast.success(t('common:zip_download.success'), {
                    description: t('common:zip_download.success_description'),
                });
            }
        }
    };

    return (
        <Button
            size="sm"
            variant="outline"
            onClick={handleDownload}
            disabled={isLoading || disabled}
        >
            {isLoading ? (
                <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
            ) : (
                <FolderDownIcon className="mr-2 h-4 w-4" />
            )}
            {t('ponds:details.download_zip')}
        </Button>
    );
}
