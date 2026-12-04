import PublicShell from '@/pages/public/PublicShell';
import { Head } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';

export default function ShareExpired() {
    const { t } = useTranslation('public');

    return (
        <>
            <Head title={t('share.expired.title')} />
            <PublicShell
                title={t('share.expired.title')}
                description={t('share.expired.description')}
            />
        </>
    );
}
