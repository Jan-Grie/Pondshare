import PublicShell from '@/pages/public/PublicShell';
import { Head } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';

export default function UploadExpired() {
    const { t } = useTranslation('public');

    return (
        <>
            <Head title={t('upload.expired.title')} />
            <PublicShell
                title={t('upload.expired.title')}
                description={t('upload.expired.description')}
            />
        </>
    );
}
