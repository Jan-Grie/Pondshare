import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { dashboard, usage } from '@/routes';
import { index as BinIndex } from '@/routes/bin';
import { index as PondIdex } from '@/routes/ponds';
import { type NavItem, type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import {
    FileChartPie,
    FileLock,
    FolderOpen,
    LayoutGrid,
    Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import AppLogo from './app-logo';

export function AppSidebar() {
    const { t } = useTranslation();
    const { auth } = usePage<SharedData>().props;
    const isAdmin = auth?.user?.role_id === 1;

    // The same entries in the same order as in the header bar.
    const mainNavItems: NavItem[] = [
        {
            title: t('sidebar:dashboard_title'),
            href: dashboard(),
            icon: LayoutGrid,
        },
        {
            title: t('sidebar:ponds_title'),
            href: PondIdex(),
            icon: FolderOpen,
        },
        {
            title: t('sidebar:usage_title'),
            href: usage(),
            icon: FileChartPie,
        },
        ...(isAdmin
            ? [
                  {
                      title: t('sidebar:security_title'),
                      href: '/admin/file-security',
                      icon: FileLock,
                  },
              ]
            : []),
        {
            title: t('sidebar:bin_title'),
            href: BinIndex(),
            icon: Trash2,
        },
    ];

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            asChild
                            className="hover:bg-transparent active:bg-transparent"
                        >
                            <Link href={dashboard()} prefetch>
                                <AppLogo className="text-base" />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={mainNavItems} />
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
