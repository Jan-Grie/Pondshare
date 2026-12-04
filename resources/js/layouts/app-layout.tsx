import { Toaster } from '@/components/ui/sonner';
import AppLayoutTopnav from '@/layouts/app/app-header-layout';
import AppLayoutSidebar from '@/layouts/app/app-sidebar-layout';
import { type BreadcrumbItem } from '@/types';
import { usePage } from '@inertiajs/react';
import { type ReactNode } from 'react';

interface AppLayoutProps {
    children: ReactNode;
    breadcrumbs?: BreadcrumbItem[];
    auth?: {
        user?: {
            app_layout?: 'sidebar' | 'topnav';
        };
    };
}

export default function AppLayout({
    children,
    breadcrumbs,
    ...props
}: AppLayoutProps) {
    const page = usePage();

    const user = (page.props as any).auth?.user;
    const layout = user?.app_layout ?? 'topnav';

    const LayoutComponent =
        layout === 'sidebar' ? AppLayoutSidebar : AppLayoutTopnav;

    return (
        <LayoutComponent breadcrumbs={breadcrumbs} {...props}>
            {children}
            <Toaster />
        </LayoutComponent>
    );
}

// import AppLayoutTemplate from '@/layouts/app/app-header-layout';
// import { type BreadcrumbItem } from '@/types';
// import { type ReactNode } from 'react';
// import { Toaster } from "@/components/ui/sonner"

// interface AppLayoutProps {
//     children: ReactNode;
//     breadcrumbs?: BreadcrumbItem[];
// }

// export default ({ children, breadcrumbs, ...props }: AppLayoutProps) => (
//     <AppLayoutTemplate breadcrumbs={breadcrumbs} {...props}>
//         {children}
//         <Toaster />
//     </AppLayoutTemplate>
// );
