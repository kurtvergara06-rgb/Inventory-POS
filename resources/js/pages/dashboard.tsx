import { useWorkspacePreview } from '@/lib/workspace-preview';
import AdminDashboard from '@/components/admin-dashboard';
import CashierDashboard from '@/components/cashier-dashboard';
import InventoryDashboard from '@/components/inventory-dashboard';
import { dashboard } from '@/routes';
import ManagerDashboard from '@/components/manager-dashboard';

export default function Dashboard() {
    const { role } = useWorkspacePreview();
    if (role === 'Administrator') return <AdminDashboard />;
    if (role === 'Inventory Officer') return <InventoryDashboard />;
    if (role === 'Cashier') return <CashierDashboard />;
    return <ManagerDashboard />;
}
Dashboard.layout = { breadcrumbs: [{ title: 'Dashboard', href: dashboard() }] };
