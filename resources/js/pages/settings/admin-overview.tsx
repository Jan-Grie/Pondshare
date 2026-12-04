'use client';

import { Head } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';

import { SettingsSection } from '@/components/settings-section';
import { StatCard } from '@/components/stat-card';
import { Progress } from '@/components/ui/progress';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { formatBytes } from '@/lib/formatBytes';
import { type BreadcrumbItem } from '@/types';
import { Files, FolderOpen, HardDrive, Users } from 'lucide-react';

interface TopUser {
    id: number;
    name: string;
    email: string;
    used_bytes: number;
    quota_bytes: number;
    ponds_count: number;
}

interface Props {
    stats: {
        total_users: number;
        active_users: number;
        total_ponds: number;
        total_files: number;
        total_storage_bytes: number;
    };
    top_users: TopUser[];
}

export default function AdminOverview({ stats, top_users }: Props) {
    const { t } = useTranslation('settings');

    const breadcrumbs: BreadcrumbItem[] = [
        {
            title: t('admin_overview.breadcrumb'),
            href: '/settings/admin-overview',
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('admin_overview.head_title')} />
            <SettingsLayout fullWidth>
                <div className="space-y-8">
                    <div className="space-y-1">
                        <h2 className="text-h2 text-foreground">
                            {t('admin_overview.title')}
                        </h2>
                        <p className="text-body text-muted-foreground">
                            {t('admin_overview.description')}
                        </p>
                    </div>

                    {/* Kennzahlen */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <StatCard
                            icon={<Users />}
                            label={t('admin_overview.stat_total_users')}
                            value={stats.total_users}
                            footer={`${stats.active_users} ${t('admin_overview.stat_active_users').toLowerCase()}`}
                        />
                        <StatCard
                            icon={<FolderOpen />}
                            label={t('admin_overview.stat_total_ponds')}
                            value={stats.total_ponds}
                        />
                        <StatCard
                            icon={<Files />}
                            label={t('admin_overview.stat_total_files')}
                            value={stats.total_files}
                        />
                        <StatCard
                            icon={<HardDrive />}
                            label={t('admin_overview.stat_total_storage')}
                            value={formatBytes(stats.total_storage_bytes)}
                        />
                    </div>

                    {/* Top users */}
                    <SettingsSection
                        title={t('admin_overview.top_users_title')}
                        bodyClassName="overflow-x-auto p-0"
                    >
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-border">
                                    <th className="h-11 px-3 text-left text-small font-medium text-muted-foreground first:pl-5">
                                        {t('admin_overview.col_user')}
                                    </th>
                                    <th className="h-11 px-3 text-left text-small font-medium text-muted-foreground">
                                        {t('admin_overview.col_used')}
                                    </th>
                                    <th className="h-11 px-3 text-left text-small font-medium text-muted-foreground">
                                        {t('admin_overview.col_quota')}
                                    </th>
                                    <th className="h-11 w-40 px-3 text-left text-small font-medium text-muted-foreground">
                                        %
                                    </th>
                                    <th className="h-11 px-3 pr-5 text-right text-small font-medium text-muted-foreground">
                                        {t('admin_overview.col_ponds')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {top_users.map((user) => {
                                    const percent =
                                        user.quota_bytes > 0
                                            ? Math.min(
                                                  100,
                                                  Math.round(
                                                      (user.used_bytes /
                                                          user.quota_bytes) *
                                                          100,
                                                  ),
                                              )
                                            : 0;
                                    return (
                                        <tr
                                            key={user.id}
                                            className="border-b border-border last:border-0"
                                        >
                                            <td className="px-3 py-3.5 pl-5">
                                                <div className="text-body font-semibold text-foreground">
                                                    {user.name}
                                                </div>
                                                <div className="text-small text-muted-foreground">
                                                    {user.email}
                                                </div>
                                            </td>
                                            <td className="px-3 py-3.5 ps-zahlen">
                                                {formatBytes(user.used_bytes)}
                                            </td>
                                            <td className="px-3 py-3.5 ps-zahlen text-muted-foreground">
                                                {formatBytes(user.quota_bytes)}
                                            </td>
                                            <td className="px-3 py-3.5">
                                                <div className="flex items-center gap-2">
                                                    <Progress
                                                        value={percent}
                                                        className="h-1.5 flex-1"
                                                    />
                                                    <span className="w-9 text-right text-small ps-zahlen">
                                                        {percent}%
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-3 py-3.5 pr-5 text-right ps-zahlen">
                                                {user.ponds_count}
                                            </td>
                                        </tr>
                                    );
                                })}
                                {top_users.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={5}
                                            className="px-3 py-10 text-center text-muted-foreground"
                                        >
                                            —
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </SettingsSection>
                </div>
            </SettingsLayout>
        </AppLayout>
    );
}
