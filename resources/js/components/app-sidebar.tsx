import { Link } from '@inertiajs/react';
import { ArrowLeftRight, Boxes, Building2, ChartNoAxesCombined, ChartPie, ClipboardList, History, Layers, LayoutGrid, Package, PackageCheck, Receipt, RotateCcw, ShoppingBag, ShoppingCart, Tags, Truck, Users, UsersRound, Wallet, Warehouse } from 'lucide-react';
import AppLogo from '@/components/app-logo';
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
import { dashboard } from '@/routes';
import { previewIncludes, useWorkspacePreview } from '@/lib/workspace-preview';
import type { NavItem } from '@/types';

const groups: { label: string; items: NavItem[] }[] = [
    { label: 'Overview', items: [{ title: 'Dashboard', href: dashboard(), icon: LayoutGrid }] },
    { label: 'Commerce', items: [{ title: 'Point of Sale', href: '/pos', icon: ShoppingCart }, { title: 'Sales Transactions', href: '/sales', icon: Receipt }, { title: 'Returns & Refunds', href: '/returns', icon: RotateCcw }, { title: 'Customers', href: '/customers', icon: Users }] },
    { label: 'Inventory', items: [{ title: 'Products', href: '/products', icon: Package }, { title: 'Categories & Units', href: '/categories', icon: Tags }, { title: 'Stock Overview', href: '/inventory', icon: Boxes }, { title: 'Stock Movements', href: '/stock-movements', icon: ArrowLeftRight }, { title: 'Warehouses', href: '/warehouses', icon: Warehouse }, { title: 'Stock Count', href: '/stock-count', icon: ClipboardList }, { title: 'Batch Management', href: '/batches', icon: Layers }] },
    { label: 'Procurement', items: [{ title: 'Purchase Orders', href: '/purchase-orders', icon: ShoppingBag }, { title: 'Receiving', href: '/receiving', icon: PackageCheck }, { title: 'Suppliers', href: '/suppliers', icon: Truck }] },
    { label: 'Analytics', items: [{ title: 'Sales Reports', href: '/sales-reports', icon: ChartNoAxesCombined }, { title: 'Inventory Reports', href: '/inventory-reports', icon: ChartPie }, { title: 'Profit Reports', href: '/profit-reports', icon: Wallet }] },
    { label: 'Administration', items: [{ title: 'Branches', href: '/branches', icon: Building2 }, { title: 'Users & Permissions', href: '/team', icon: UsersRound }, { title: 'Audit Logs', href: '/audit-logs', icon: History }] },
];



export function AppSidebar() {
    const { role } = useWorkspacePreview();
    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                {groups.map(group => ({...group, items: group.items.filter(item => previewIncludes(role, typeof item.href === 'string' ? item.href : '/dashboard'))})).filter(group => group.items.length > 0).map(group => <NavMain key={group.label} label={group.label} items={group.items} />)}
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
