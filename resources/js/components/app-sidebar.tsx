import { Link } from '@inertiajs/react';
import { ArrowLeftRight, Boxes, Building2, ChartNoAxesCombined, ChartPie, ClipboardList, History, Layers, LayoutGrid, Package, PackageCheck, Receipt, RotateCcw, ShoppingBag, ShoppingCart, Tags, Truck, Users, UsersRound, Wallet, Warehouse } from 'lucide-react';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { ChevronRight } from 'lucide-react';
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
    const { isCurrentUrl } = useCurrentUrl();
    const available = groups.map(group => ({ ...group, items: group.items.filter(item => previewIncludes(role, typeof item.href === 'string' ? item.href : '/dashboard')) })).filter(group => group.items.length > 0);
    const active = available.find(group => group.items.some(item => isCurrentUrl(item.href)));
    const moduleIcons = { Overview: LayoutGrid, Commerce: ShoppingCart, Inventory: Boxes, Procurement: ShoppingBag, Analytics: ChartPie, Administration: UsersRound };
    const moduleNames: Record<string,string> = { Overview:'Overview', Commerce:'Commerce', Inventory:'Inventory', Procurement:'Purchasing', Analytics:'Reports', Administration:'Administration' };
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

            <SidebarContent className="commerce-sidebar-scroll gap-3">
                <div className="px-2">
                    <p className="mb-1 px-2 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase group-data-[collapsible=icon]:hidden">Workspaces</p>
                    <SidebarMenu>
                        {available.map(group => {
                            const Icon = moduleIcons[group.label as keyof typeof moduleIcons];
                            const target = group.items.find(item => item.href !== '/pos') ?? group.items[0];
                            return <SidebarMenuItem key={group.label}>
                                <SidebarMenuButton asChild isActive={active?.label === group.label} tooltip={{children:moduleNames[group.label]}}>
                                    <Link href={target.href}><Icon/><span>{moduleNames[group.label]}</span><ChevronRight className="ml-auto size-3 opacity-60 group-data-[collapsible=icon]:hidden"/></Link>
                                </SidebarMenuButton>
                            </SidebarMenuItem>;
                        })}
                    </SidebarMenu>
                </div>
                {active && active.label !== 'Overview' && <div className="border-t border-sidebar-border pt-2">
                    <NavMain key={active.label} label={moduleNames[active.label] + ' tools'} items={active.items}/>
                </div>}
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
