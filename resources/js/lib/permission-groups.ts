export type PermissionItem = {
    path: string;
    label: string;
    description: string;
    related?: boolean;
};
export type PermissionGroup = {
    key: string;
    label: string;
    description: string;
    items: PermissionItem[];
};
const definitions: (Omit<PermissionGroup, 'items'> & {
    items: [string, string, string, boolean?][];
})[] = [
    {
        key: 'people',
        label: 'People & access',
        description: 'Account governance and employee access.',
        items: [
            ['/team', 'Users', 'Review employee accounts and assigned access.'],
            [
                '/team/pending',
                'Pending requests',
                'Review registration requests.',
            ],
            [
                '/team/roles',
                'Roles & permissions',
                'Manage access within the role templates.',
            ],
            [
                '/team/permissions',
                'Permission shortcut',
                'Open the legacy permissions shortcut.',
                true,
            ],
        ],
    },
    {
        key: 'branches',
        label: 'Branches & registers',
        description: 'Business locations and register oversight.',
        items: [
            ['/branches', 'Branches', 'Manage business locations.'],
            [
                '/branches/registers',
                'POS registers',
                'Configure physical checkout counters.',
            ],
            [
                '/branches/sessions',
                'Register sessions',
                'Review cashier shifts and reconciliation.',
            ],
        ],
    },
    {
        key: 'sales',
        label: 'Sales & customers',
        description: 'Checkout, sales history and approved returns.',
        items: [
            ['/pos', 'Point of sale', 'Open shifts and complete checkout.'],
            ['/sales', 'Sales history', 'View sales within assigned access.'],
            [
                '/returns',
                'Returns & refunds',
                'Access the role’s return workflow.',
            ],
            ['/customers', 'Customers', 'Access registered customer profiles.'],
        ],
    },
    {
        key: 'catalog',
        label: 'Product catalog',
        description: 'Products, catalog attributes and pricing.',
        items: [
            [
                '/products',
                'Products',
                'Access the catalog and role-specific product actions.',
            ],
            ['/categories', 'Categories', 'Open category management.', true],
            [
                '/products/units',
                'Units of measure',
                'Open unit management.',
                true,
            ],
            ['/products/brands', 'Brands', 'Open brand management.', true],
        ],
    },
    {
        key: 'inventory',
        label: 'Inventory operations',
        description: 'Stock, warehouses and movement workflows.',
        items: [
            [
                '/inventory',
                'Stock overview',
                'View assigned warehouse balances.',
            ],
            [
                '/stock-movements',
                'Stock movements',
                'Access the movement ledger and role-specific actions.',
            ],
            ['/warehouses', 'Warehouses', 'Access warehouse locations.'],
            [
                '/stock-count',
                'Stock counts',
                'Access physical counting and review workflows.',
            ],
            [
                '/batches',
                'Batches & expiration',
                'Review recorded lots and expiration dates.',
            ],
            [
                '/stock-movements/in',
                'Stock in shortcut',
                'Open the inbound movement workspace.',
                true,
            ],
            [
                '/stock-movements/out',
                'Stock out shortcut',
                'Open the withdrawal workspace.',
                true,
            ],
            [
                '/stock-movements/transfers',
                'Transfer shortcut',
                'Open the transfer workspace.',
                true,
            ],
            [
                '/stock-movements/adjustments',
                'Adjustment shortcut',
                'Open the adjustment workspace.',
                true,
            ],
            [
                '/warehouses/stock',
                'Warehouse stock shortcut',
                'Open stock from warehouse navigation.',
                true,
            ],
            [
                '/inventory/expiration',
                'Expiration shortcut',
                'Open the expiration workspace.',
                true,
            ],
        ],
    },
    {
        key: 'purchasing',
        label: 'Purchasing & receiving',
        description: 'Replenishment, supplier orders and deliveries.',
        items: [
            [
                '/purchase-requests',
                'Purchase requests',
                'Access requests and role-specific reviews.',
            ],
            [
                '/purchase-orders',
                'Purchase orders',
                'Access supplier orders and authorization.',
            ],
            [
                '/receiving',
                'Receiving',
                'Inspect deliveries and record accepted quantities.',
            ],
            ['/suppliers', 'Suppliers', 'Access supplier records.'],
        ],
    },
    {
        key: 'reports',
        label: 'Reports',
        description: 'Read-only business and inventory reporting.',
        items: [
            [
                '/sales-reports',
                'Sales reports',
                'Review recorded revenue and refunds.',
            ],
            [
                '/inventory-reports',
                'Inventory reports',
                'Review balances and recorded stock value.',
            ],
            [
                '/profit-reports',
                'Profit reports',
                'Review historical costs, gross profit and margin.',
            ],
        ],
    },
    {
        key: 'audit',
        label: 'Audit activity',
        description: 'Read-only records of server activity.',
        items: [
            ['/audit-logs', 'All activity', 'Review the audit trail.'],
            [
                '/audit-logs/accounts',
                'Account activity',
                'Review account governance events.',
            ],
            [
                '/audit-logs/records',
                'Record changes',
                'Review changes to business records.',
            ],
        ],
    },
    {
        key: 'settings',
        label: 'Business settings',
        description: 'Shared business configuration and preferences.',
        items: [
            [
                '/business-settings',
                'General settings',
                'Manage shared general preferences.',
            ],
            [
                '/business-settings/business',
                'Business profile',
                'Manage identity and tax preferences.',
            ],
            [
                '/business-settings/pos',
                'Sales & POS settings',
                'Manage payment availability and saved preferences.',
            ],
            [
                '/business-settings/inventory',
                'Inventory settings',
                'Manage saved inventory preferences.',
            ],
            [
                '/business-settings/system',
                'System settings',
                'Manage saved notification and backup preferences.',
            ],
            [
                '/business-settings/tax',
                'Tax shortcut',
                'Open business tax preferences.',
                true,
            ],
            [
                '/business-settings/payments',
                'Payments shortcut',
                'Open payment configuration.',
                true,
            ],
            [
                '/business-settings/receipt',
                'Receipt shortcut',
                'Open receipt preferences.',
                true,
            ],
            [
                '/business-settings/notifications',
                'Notifications shortcut',
                'Open notification preferences.',
                true,
            ],
        ],
    },
];
export function permissionGroups(paths: string[]): PermissionGroup[] {
    const allowed = new Set(paths);
    const groups = definitions
        .map(({ items, ...group }) => ({
            ...group,
            items: items
                .filter(([path]) => allowed.has(path))
                .map(([path, label, description, related]) => ({
                    path,
                    label,
                    description,
                    related,
                })),
        }))
        .filter((group) => group.items.length > 0);
    const known = new Set(
        groups.flatMap((group) => group.items.map((item) => item.path)),
    );
    const other = paths.filter((path) => !known.has(path));
    if (other.length)
        groups.push({
            key: 'other',
            label: 'Other workspace access',
            description: 'Additional access in this role template.',
            items: other.map((path) => ({
                path,
                label: path,
                description: 'Additional workspace route.',
                related: undefined,
            })),
        });
    return groups;
}
export function samePermissions(left: string[], right: string[]): boolean {
    return (
        JSON.stringify([...left].sort((a, b) => a.localeCompare(b))) ===
        JSON.stringify([...right].sort((a, b) => a.localeCompare(b)))
    );
}
