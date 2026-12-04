import { Head } from '@inertiajs/react';

import AppearanceTabs from '@/components/appearance-tabs';
import { SettingsSection } from '@/components/settings-section';
import { type BreadcrumbItem } from '@/types';

import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { edit as editAppearance } from '@/routes/appearance';
import { useTranslation } from 'react-i18next';

export default function Appearance() {
    const { t } = useTranslation('settings');

    const breadcrumbs: BreadcrumbItem[] = [
        {
            title: t('appearance.breadcrumb'),
            href: editAppearance().url,
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('appearance.title')} />

            <SettingsLayout>
                <SettingsSection
                    title={t('appearance.title')}
                    description={t('appearance.description')}
                >
                    <AppearanceTabs />
                </SettingsSection>
            </SettingsLayout>
        </AppLayout>
    );
}
