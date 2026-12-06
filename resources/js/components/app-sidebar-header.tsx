import { router, usePage } from '@inertiajs/react';
import {
    ArrowUpRight,
    Bell,
    CircleHelp,
    Package,
    Truck,
    Zap,
    BookOpen,
    Keyboard,
    ShoppingCart,
    ClipboardList,
    ArrowLeftRight,
    Users,
    Building2,
    History,
    Settings,
} from 'lucide-react';
import { useState } from 'react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { SidebarTrigger } from '@/components/ui/sidebar';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useWorkspacePreview } from '@/lib/workspace-preview';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

const quickActions = [
    { label: 'Open cashier terminal', href: '/pos', Icon: ShoppingCart },
    { label: 'Manage products', href: '/products', Icon: Package },
    { label: 'Receive stock', href: '/receiving', Icon: Truck },
    {
        label: 'Stock transfers',
        href: '/stock-movements/transfers',
        permission: '/stock-movements',
        Icon: ArrowLeftRight,
    },
    {
        label: 'Stock adjustments',
        href: '/stock-movements/adjustments',
        permission: '/stock-movements',
        Icon: ClipboardList,
    },
    {
        label: 'Purchase requests',
        href: '/purchase-requests',
        Icon: ClipboardList,
    },
    { label: 'Purchase orders', href: '/purchase-orders', Icon: ClipboardList },
    { label: 'Manage users', href: '/team', Icon: Users },
    { label: 'Sales transactions', href: '/sales', Icon: ClipboardList },
];
const iconButton =
    'relative grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring';

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const { role, canAccess } = useWorkspacePreview();
    const page = usePage();
    const fallbackTitle =
        typeof page.props.title === 'string' ? page.props.title : '';
    const [help, setHelp] = useState<'guide' | 'shortcuts' | null>(null);
    const notices = (page.props.workspaceNotifications ?? []) as {
        id: string;
        type: string;
        date: string;
        unread: boolean;
    }[];
    const unread = notices.some((notice) => notice.unread);
    const adminActions = [
        { label: 'Manage users', href: '/team', Icon: Users },
        { label: 'Manage branches', href: '/branches', Icon: Building2 },
        {
            label: 'Review register sessions',
            href: '/branches/sessions',
            Icon: ClipboardList,
        },
        { label: 'View audit logs', href: '/audit-logs', Icon: History },
        {
            label: 'Business settings',
            href: '/business-settings',
            Icon: Settings,
        },
    ];
    const actions =
        role === 'Administrator'
            ? adminActions.filter((action) => canAccess(action.href))
            : quickActions
                  .filter((action) =>
                      canAccess(action.permission ?? action.href),
                  )
                  .map((action) => ({
                      ...action,
                      label:
                          role === 'Manager' && action.href === '/products'
                              ? 'View products'
                              : role === 'Manager' &&
                                  action.href === '/stock-movements/transfers'
                                ? 'Review stock transfers'
                                : role === 'Manager' &&
                                    action.href ===
                                        '/stock-movements/adjustments'
                                  ? 'Review stock adjustments'
                                  : role === 'Cashier' &&
                                      action.href === '/sales'
                                    ? 'My transactions'
                                    : action.label,
                  }));
    return (
        <>
            <header className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-sidebar-border/50 px-3 py-2 md:px-4">
                <div className="flex min-w-0 items-center gap-2">
                    <SidebarTrigger className="-ml-1 shrink-0" />
                    <div className="min-w-0 truncate">
                        {breadcrumbs.length ? (
                            <Breadcrumbs breadcrumbs={breadcrumbs} />
                        ) : (
                            <span className="text-sm font-medium">
                                {fallbackTitle}
                            </span>
                        )}
                    </div>
                </div>
                <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                aria-label={
                                    unread
                                        ? 'Notifications, unread messages'
                                        : 'Notifications'
                                }
                                title="Notifications"
                                className={iconButton}
                            >
                                <Bell size={18} />
                                {unread && (
                                    <span className="absolute top-1.5 right-1.5 size-2 rounded-full border border-background bg-emerald-500" />
                                )}
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            sideOffset={10}
                            className="w-[min(340px,calc(100vw-24px))] p-0"
                        >
                            <DropdownMenuLabel className="p-3">
                                Notifications
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator className="m-0" />
                            <div className="max-h-64 overflow-y-auto">
                                {notices.map((notice) => (
                                    <div
                                        key={notice.id}
                                        className="border-b p-3 text-sm last:border-b-0"
                                    >
                                        <p
                                            className={
                                                notice.unread
                                                    ? 'font-semibold'
                                                    : undefined
                                            }
                                        >
                                            {notice.type}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {notice.date}
                                        </p>
                                    </div>
                                ))}
                                {!notices.length && (
                                    <p className="p-6 text-center text-sm text-muted-foreground">
                                        No notifications yet.
                                    </p>
                                )}
                            </div>
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                className={iconButton}
                                aria-label="Quick actions"
                                title="Quick actions"
                            >
                                <Zap size={18} />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            sideOffset={10}
                            className="w-60"
                        >
                            <DropdownMenuLabel>Quick actions</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {actions.map(({ label, href, Icon }) => (
                                <DropdownMenuItem
                                    key={href}
                                    onSelect={() => router.visit(href)}
                                >
                                    <Icon size={16} />
                                    {label}
                                    <ArrowUpRight
                                        className="ml-auto"
                                        size={13}
                                    />
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                className={iconButton}
                                aria-label="Help and shortcuts"
                                title="Help and shortcuts"
                            >
                                <CircleHelp size={18} />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            sideOffset={10}
                            className="w-56"
                        >
                            <DropdownMenuLabel>
                                Help & shortcuts
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={() => setHelp('guide')}>
                                <BookOpen size={16} />
                                User guide
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                onSelect={() => setHelp('shortcuts')}
                            >
                                <Keyboard size={16} />
                                Keyboard shortcuts
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </header>
            <Dialog
                open={help !== null}
                onOpenChange={(open) => {
                    if (!open) setHelp(null);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {help === 'guide'
                                ? 'User guide'
                                : 'Keyboard shortcuts'}
                        </DialogTitle>
                        <DialogDescription>
                            Precision Commerce
                        </DialogDescription>
                    </DialogHeader>
                    {help === 'guide' ? (
                        <div className="space-y-3 text-sm text-muted-foreground">
                            <p>
                                Use the sidebar to open the modules available in
                                your assigned workspace.
                            </p>
                            <p>Quick actions open frequently used pages.</p>
                            <p>
                                Appearance preferences are in Personal Settings.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3 text-sm">
                            <div className="flex justify-between">
                                <span>Close dialog</span>
                                <kbd className="rounded border px-2">Esc</kbd>
                            </div>
                            <div className="flex justify-between">
                                <span>Navigate controls</span>
                                <kbd className="rounded border px-2">Tab</kbd>
                            </div>
                            {canAccess('/pos') && (
                                <>
                                    <div className="flex justify-between">
                                        <span>POS scanner</span>
                                        <kbd className="rounded border px-2">
                                            F2
                                        </kbd>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Open payment</span>
                                        <kbd className="rounded border px-2">
                                            F9
                                        </kbd>
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
