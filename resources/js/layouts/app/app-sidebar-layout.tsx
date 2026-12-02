import { usePage } from '@inertiajs/react';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { WorkspacePreviewProvider } from '@/lib/workspace-preview';
import { CashierFocusProvider, useCashierFocus } from '@/lib/cashier-focus';
import type { AppLayoutProps } from '@/types';

function WorkspaceLayout({children,breadcrumbs=[]}:AppLayoutProps) {
    const isPos=usePage().component==='pos';
    const {focused,setFocused}=useCashierFocus();
    if(!isPos&&focused)setFocused(false);
    const hideChrome=isPos&&focused;
    return <AppShell variant="sidebar">
        {!hideChrome&&<AppSidebar/>}
        <AppContent key="workspace-content" variant="sidebar" className="min-w-0 overflow-x-clip">
            {!hideChrome&&<AppSidebarHeader breadcrumbs={breadcrumbs}/>}
            <div key="workspace-page" className="min-w-0">{children}</div>
        </AppContent>
    </AppShell>;
}
export default function AppSidebarLayout(props:AppLayoutProps) {
    return <WorkspacePreviewProvider><CashierFocusProvider><WorkspaceLayout {...props}/></CashierFocusProvider></WorkspacePreviewProvider>;
}
