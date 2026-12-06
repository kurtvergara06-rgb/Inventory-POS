import { Head } from '@inertiajs/react';
import { useWorkspacePreview } from '@/lib/workspace-preview';
import type { AccountOverview } from '@/components/admin-dashboard';
import AdminDashboard from '@/components/admin-dashboard';
import CashierDashboard from '@/components/cashier-dashboard';
import InventoryDashboard from '@/components/inventory-dashboard';
import { dashboard } from '@/routes';
import ManagerDashboard from '@/components/manager-dashboard';

export default function Dashboard({
    accountOverview,
}: {
    accountOverview?: AccountOverview;
}) {
    const { role } = useWorkspacePreview();
    if (role === 'Administrator')
        return <AdminDashboard accountOverview={accountOverview} />;
    if (role === 'Inventory Officer') return <InventoryDashboard />;
    if (role === 'Cashier') return <CashierDashboard />;
    if (role === 'Manager') return <ManagerDashboard />;
    return (
        <main className="space-y-2 p-6">
            <Head title="Dashboard" />
            <h1 className="text-xl font-semibold">Workspace access pending</h1>
            <p className="text-sm text-muted-foreground">
                Ask an Administrator to assign one business role to your
                account.
            </p>
        </main>
    );
}
Dashboard.layout = { breadcrumbs: [{ title: 'Dashboard', href: dashboard() }] };
