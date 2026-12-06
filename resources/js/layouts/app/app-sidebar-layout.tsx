import { CommerceProvider } from '@/hooks/use-commerce-workspace';
import NavigationSkeleton from '@/components/navigation-skeleton';
import { Head, Link, usePage } from '@inertiajs/react';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { useWorkspacePreview } from '@/lib/workspace-preview';
import { CashierFocusProvider, useCashierFocus } from '@/lib/cashier-focus';
import type { AppLayoutProps } from '@/types';

function WorkspaceLayout({ children, breadcrumbs = [] }: AppLayoutProps) {
    const page = usePage();
    const { canAccess } = useWorkspacePreview();
    const path = new URL(page.url, 'http://localhost').pathname;
    // Personal account settings remain available to every authenticated role.
    const isSecurityConfirmation =
        page.component === 'settings/confirm-security' &&
        Boolean(page.props.auth.user);
    const allowed =
        isSecurityConfirmation ||
        path === '/settings' ||
        path.startsWith('/settings/') ||
        canAccess(path);
    const isPos = page.component === 'pos' && allowed;
    const { focused, setFocused } = useCashierFocus();
    if (!isPos && focused) setFocused(false);
    const hideChrome = isPos && focused;
    return (
        <AppShell variant="sidebar">
            {!hideChrome && <AppSidebar />}
            <AppContent
                key="workspace-content"
                variant="sidebar"
                className="min-w-0 overflow-x-clip"
            >
                {!hideChrome && <AppSidebarHeader breadcrumbs={breadcrumbs} />}
                <NavigationSkeleton disabled={isPos}>
                    <div key="workspace-page" className="min-w-0">
                        {allowed ? (
                            children
                        ) : (
                            <main className="space-y-3 p-6">
                                <Head title="Workspace unavailable" />
                                <h1 className="text-xl font-semibold">
                                    Workspace unavailable
                                </h1>
                                <p className="text-sm text-muted-foreground">
                                    Your assigned role does not have access to
                                    this module.
                                </p>
                                <Link
                                    href="/dashboard"
                                    className="inline-flex rounded-md border bg-card px-3 py-2 text-sm hover:bg-accent"
                                >
                                    Back to dashboard
                                </Link>
                            </main>
                        )}
                    </div>
                </NavigationSkeleton>
            </AppContent>
        </AppShell>
    );
}
export default function AppSidebarLayout(props: AppLayoutProps) {
    return (
        <CommerceProvider>
            <CashierFocusProvider>
                <WorkspaceLayout {...props} />
            </CashierFocusProvider>
        </CommerceProvider>
    );
}
