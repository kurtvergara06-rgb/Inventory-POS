export const inventorySections = [
    {
        title: 'Products',
        href: '/products',
        tabs: [{ label: 'Products', href: '/products' }],
    },
    {
        title: 'Stock Management',
        href: '/inventory',
        tabs: [
            { label: 'Stock Overview', href: '/inventory' },
            { label: 'Stock Count', href: '/stock-count' },
            { label: 'Batches & Expiration', href: '/batches' },
        ],
    },
    {
        title: 'Stock Movements',
        href: '/stock-movements',
        tabs: [
            { label: 'All Movements', href: '/stock-movements' },
            { label: 'Stock In', href: '/stock-movements/in' },
            { label: 'Stock Out', href: '/stock-movements/out' },
            { label: 'Transfers', href: '/stock-movements/transfers' },
            { label: 'Adjustments', href: '/stock-movements/adjustments' },
        ],
    },
    {
        title: 'Warehouses',
        href: '/warehouses',
        tabs: [
            { label: 'Locations', href: '/warehouses' },
            { label: 'Stock per Location', href: '/warehouses/stock' },
        ],
    },
];

export function inventorySection(path: string) {
    return inventorySections.find((section) =>
        section.tabs.some((tab) => tab.href === path),
    );
}
