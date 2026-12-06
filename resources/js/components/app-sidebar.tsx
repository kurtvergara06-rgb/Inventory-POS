import { Link } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import {
    ArrowLeftRight,
    Boxes,
    Building2,
    ChartNoAxesCombined,
    ChartPie,
    ChevronDown,
    History,
    LayoutGrid,
    Package,
    PackageCheck,
    Receipt,
    RotateCcw,
    ShoppingBag,
    ShoppingCart,
    Truck,
    Users,
    Wallet,
    Warehouse,
    Settings,
    ClipboardCheck,
    UserPlus,
    ShieldCheck,
    Monitor,
    Clock,
    Activity,
    FileText,
    SlidersHorizontal,
    CreditCard,
    Percent,
    Bell,
    DatabaseBackup,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { adminSections } from '@/lib/admin-navigation';
import { inventorySection } from '@/lib/inventory-navigation';
import { useWorkspacePreview } from '@/lib/workspace-preview';

type Item = { title: string; href: string; icon: LucideIcon };
type Group = { title: string; icon: LucideIcon; items: Item[] };
const home = { title: 'Dashboard', href: '/dashboard', icon: LayoutGrid };
const pos = { title: 'Point of Sale', href: '/pos', icon: ShoppingCart };
const sales: Group = {
    title: 'Sales',
    icon: Receipt,
    items: [
        { title: 'Transactions', href: '/sales', icon: Receipt },
        { title: 'Returns & Refunds', href: '/returns', icon: RotateCcw },
        { title: 'Customers', href: '/customers', icon: Users },
    ],
};
const inventory: Group = {
    title: 'Inventory',
    icon: Boxes,
    items: [
        { title: 'Products', href: '/products', icon: Package },
        { title: 'Stock Management', href: '/inventory', icon: Boxes },
        {
            title: 'Stock Movements',
            href: '/stock-movements',
            icon: ArrowLeftRight,
        },
        { title: 'Warehouses', href: '/warehouses', icon: Warehouse },
    ],
};
const purchasing: Group = {
    title: 'Purchasing',
    icon: ShoppingBag,
    items: [
        {
            title: 'Purchase Requests',
            href: '/purchase-requests',
            icon: ClipboardCheck,
        },
        {
            title: 'Purchase Orders',
            href: '/purchase-orders',
            icon: ShoppingBag,
        },
        { title: 'Receiving', href: '/receiving', icon: PackageCheck },
        { title: 'Suppliers', href: '/suppliers', icon: Truck },
    ],
};
const reports: Group = {
    title: 'Reports',
    icon: ChartPie,
    items: [
        {
            title: 'Sales Reports',
            href: '/sales-reports',
            icon: ChartNoAxesCombined,
        },
        {
            title: 'Inventory Reports',
            href: '/inventory-reports',
            icon: ChartPie,
        },
        { title: 'Profit Reports', href: '/profit-reports', icon: Wallet },
    ],
};
const adminIcons: Record<string, LucideIcon> = {
    'User Management': Users,
    Branches: Building2,
    Reports: ChartPie,
    'Audit Logs': History,
    'Business Settings': Settings,
};
const childIcons: Record<string, LucideIcon> = {
    '/team': Users,
    '/team/pending': UserPlus,
    '/team/roles': ShieldCheck,
    '/branches': Building2,
    '/branches/registers': Monitor,
    '/branches/sessions': Clock,
    '/sales-reports': ChartNoAxesCombined,
    '/inventory-reports': Boxes,
    '/profit-reports': Wallet,
    '/audit-logs': History,
    '/audit-logs/accounts': Activity,
    '/audit-logs/records': FileText,
    '/business-settings': SlidersHorizontal,
    '/business-settings/business': Building2,
    '/business-settings/tax': Percent,
    '/business-settings/payments': CreditCard,
    '/business-settings/receipt': Receipt,
    '/business-settings/pos': Monitor,
    '/business-settings/inventory': Boxes,
    '/business-settings/notifications': Bell,
    '/business-settings/system': DatabaseBackup,
};
const adminGroups: Group[] = adminSections.map((section) => ({
    title: section.title === 'Business Settings' ? 'Settings' : section.title,
    icon: adminIcons[section.title] ?? Settings,
    items: section.tabs.map((tab) => ({
        title: section.title === 'Reports' ? tab.label + ' Reports' : tab.label,
        href: tab.href,
        icon: childIcons[tab.href] ?? FileText,
    })),
}));

export function AppSidebar() {
    const { role, paths } = useWorkspacePreview();
    const allowed = (href: string) =>
        href === '/dashboard' || paths.includes(href);
    const { currentUrl } = useCurrentUrl();
    const currentSection = inventorySection(currentUrl);
    const activeHref = currentSection?.href ?? currentUrl;
    const isActive = (href: string) => href === activeHref;
    const { state, setOpen } = useSidebar();
    const [expanded, setExpanded] = useState<
        Partial<Record<string, Record<string, boolean>>>
    >({});
    const admin = role === 'Administrator';
    const officer = role === 'Inventory Officer';
    const cashier = role === 'Cashier';
    const direct: Item[] = admin
        ? [home]
        : cashier
          ? [
                home,
                pos,
                ...sales.items.map((item) => ({
                    ...item,
                    title:
                        item.href === '/sales'
                            ? 'My Transactions'
                            : item.href === '/returns'
                              ? 'Returns & Refunds'
                              : item.title,
                })),
            ]
          : [home];
    const groups = (
        cashier
            ? []
            : officer
              ? [inventory, purchasing, reports]
              : admin
                ? adminGroups
                : [
                      {
                          ...sales,
                          items: [
                              ...sales.items,
                              {
                                  title: 'Cash Reconciliation',
                                  href: '/branches/sessions',
                                  icon: Clock,
                              },
                          ],
                      },
                      inventory,
                      purchasing,
                      reports,
                  ]
    )
        .map((group) => ({
            ...group,
            items: group.items.filter((item) => allowed(item.href)),
        }))
        .filter((group) => group.items.length);
    const current = groups.find((group) =>
        group.items.some((item) => isActive(item.href)),
    )?.title;
    useEffect(() => {
        if (!current) return;
        setExpanded((previous) => {
            const groupsForRole = previous[role];
            if (groupsForRole?.[current] !== undefined) return previous;
            return {
                ...previous,
                [role]: { ...groupsForRole, [current]: true },
            };
        });
    }, [current, role]);
    const directItem = (item: Item) => (
        <SidebarMenuItem key={item.href}>
            <SidebarMenuButton
                asChild
                isActive={isActive(item.href)}
                tooltip={item.title}
            >
                <Link
                    href={item.href}
                    aria-current={isActive(item.href) ? 'page' : undefined}
                >
                    <item.icon />
                    <span>{item.title}</span>
                </Link>
            </SidebarMenuButton>
        </SidebarMenuItem>
    );
    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href="/dashboard">
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>
            <SidebarContent className="commerce-sidebar-scroll gap-2 px-2">
                <p className="px-2 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase group-data-[collapsible=icon]:hidden">
                    Navigation
                </p>
                <SidebarMenu>
                    {direct
                        .filter((item) => allowed(item.href))
                        .map(directItem)}
                    {groups.map((group) => {
                        const active = group.title === current;
                        const open = expanded[role]?.[group.title] ?? active;
                        return (
                            <SidebarMenuItem key={group.title}>
                                <SidebarMenuButton
                                    type="button"
                                    isActive={active}
                                    tooltip={group.title}
                                    aria-expanded={
                                        open && state !== 'collapsed'
                                    }
                                    onClick={() => {
                                        const collapsed = state === 'collapsed';
                                        if (collapsed) setOpen(true);
                                        setExpanded((previous) => ({
                                            ...previous,
                                            [role]: {
                                                ...previous[role],
                                                [group.title]:
                                                    collapsed || !open,
                                            },
                                        }));
                                    }}
                                >
                                    <group.icon />
                                    <span>{group.title}</span>
                                    <ChevronDown
                                        className={
                                            'ml-auto size-3 transition-transform group-data-[collapsible=icon]:hidden ' +
                                            (open ? '' : '-rotate-90')
                                        }
                                    />
                                </SidebarMenuButton>
                                {open && (
                                    <SidebarMenuSub>
                                        {group.items.map((item) => (
                                            <SidebarMenuSubItem key={item.href}>
                                                <SidebarMenuSubButton
                                                    asChild
                                                    isActive={isActive(
                                                        item.href,
                                                    )}
                                                >
                                                    <Link
                                                        href={item.href}
                                                        aria-current={
                                                            isActive(item.href)
                                                                ? 'page'
                                                                : undefined
                                                        }
                                                    >
                                                        <item.icon />
                                                        <span>
                                                            {item.title}
                                                        </span>
                                                    </Link>
                                                </SidebarMenuSubButton>
                                            </SidebarMenuSubItem>
                                        ))}
                                    </SidebarMenuSub>
                                )}
                            </SidebarMenuItem>
                        );
                    })}
                </SidebarMenu>
            </SidebarContent>
            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
