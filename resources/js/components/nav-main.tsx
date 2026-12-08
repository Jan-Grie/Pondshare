import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { resolveUrl } from '@/lib/utils';
import { type NavItem } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';

export function NavMain({ items = [] }: { items: NavItem[] }) {
    const page = usePage();
    const { t } = useTranslation();
    return (
        <SidebarGroup className="px-2 py-0">
            <SidebarGroupLabel className="text-small">
                {t('sidebar:group_label')}
            </SidebarGroupLabel>
            <SidebarMenu>
                {items.map((item) => {
                    // "/" would otherwise match every address and the
                    // dashboard would stay highlighted everywhere.
                    const ziel = resolveUrl(item.href);
                    const aktiv =
                        ziel === '/'
                            ? page.url === '/'
                            : page.url.startsWith(ziel);

                    return (
                        <SidebarMenuItem key={item.title}>
                            <SidebarMenuButton
                                asChild
                                isActive={aktiv}
                                tooltip={{ children: item.title }}
                                className="data-[active=true]:ps-kachel text-body data-[active=true]:font-medium"
                            >
                                <Link href={item.href} prefetch>
                                    {item.icon && <item.icon />}
                                    <span>{item.title}</span>
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    );
}
