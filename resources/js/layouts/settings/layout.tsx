import { PageHeader } from '@/components/page-header';
import { cn, isSameUrl, resolveUrl } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';
import { edit } from '@/routes/profile';
import { security } from '@/routes/profile/index';
import { show } from '@/routes/two-factor';
import { edit as editPassword } from '@/routes/user-password';
import { type NavItem } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { type PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Rahmen der Einstellungen im Stil der App: Seitenkopf wie ueberall,
 * links eine schmale Navigation, rechts der Inhalt in Karten.
 */
export default function SettingsLayout({
    children,
    fullWidth,
}: PropsWithChildren<{ fullWidth?: boolean }>) {
    const { t } = useTranslation('settings');
    const page = usePage();
    const user = (page.props as any).auth?.user;

    const sidebarNavItems: NavItem[] = [
        {
            title: t('nav.profile'),
            href: edit(),
            icon: null,
        },
        ...(user?.provider === null
            ? [
                  {
                      title: t('nav.password'),
                      href: editPassword(),
                      icon: null,
                  },
                  {
                      title: t('nav.two_factor'),
                      href: show(),
                      icon: null,
                  },
              ]
            : []),
        {
            title: t('nav.appearance'),
            href: editAppearance(),
            icon: null,
        },
        ...(user?.role_id === 1
            ? [
                  {
                      title: t('nav.system_management'),
                      href: '/settings/system',
                      icon: null,
                  },
                  {
                      title: t('nav.security'),
                      href: security(),
                      icon: null,
                  },
                  {
                      title: t('nav.user_management'),
                      href: '/settings/users',
                      icon: null,
                  },
                  {
                      title: t('nav.admin_overview'),
                      href: '/settings/admin-overview',
                      icon: null,
                  },
              ]
            : []),
    ];

    // When server-side rendering, we only render the layout on the client...
    if (typeof window === 'undefined') {
        return null;
    }

    const currentPath = window.location.pathname;

    return (
        <>
            <PageHeader
                title={t('nav.title')}
                description={t('nav.description')}
            />

            <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
                <aside className="w-full lg:w-56 lg:shrink-0">
                    <nav className="flex gap-1 overflow-x-auto lg:flex-col">
                        {sidebarNavItems.map((item, index) => {
                            const aktiv = isSameUrl(currentPath, item.href);

                            return (
                                <Link
                                    key={`${resolveUrl(item.href)}-${index}`}
                                    href={item.href}
                                    className={cn(
                                        'rounded-md px-3 py-2 text-body font-medium whitespace-nowrap transition-colors',
                                        aktiv
                                            ? 'ps-kachel'
                                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                                    )}
                                >
                                    {item.title}
                                </Link>
                            );
                        })}
                    </nav>
                </aside>

                <div
                    className={cn('min-w-0 flex-1', !fullWidth && 'max-w-2xl')}
                >
                    <section className="space-y-6">{children}</section>
                </div>
            </div>
        </>
    );
}
