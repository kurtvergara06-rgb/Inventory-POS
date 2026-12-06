import { useInventoryWorkspace } from '@/hooks/use-inventory-workspace';
import TableRowActions from '@/components/table-row-actions';
import DetailsDialog, {
    DetailsSection,
    DetailsGrid,
    DetailsStatus,
} from '@/components/details-dialog';
import {
    AttributeManager,
    attributeLabels,
    attributeIcons,
} from '@/components/catalog-attributes';
import type {
    AttributeKind,
    Attributes,
} from '@/components/catalog-attributes';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
    DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import TableToolbar from '@/components/table-toolbar';
import ProductPricingForm from '@/components/product-pricing-form';
import ProductForm from '@/components/product-form';
import type { Product } from '@/lib/catalog-product';
import { stockStatus as status } from '@/lib/catalog-product';
import ProductPhoto from '@/components/product-photo';
import KpiGrid from '@/components/kpi-grid';
import StockTools from '@/components/stock-tools';
import {
    canManageInventory,
    useWorkspacePreview,
} from '@/lib/workspace-preview';
import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    Boxes,
    ChevronLeft,
    ChevronRight,
    Download,
    Eye,
    Pencil,
    Package,
    Plus,
    TriangleAlert,
    PackageX,
    Settings2,
    ChevronDown,
    ClipboardPlus,
} from 'lucide-react';
import { useState } from 'react';

const currency = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
});
export default function CommerceCatalog({
    inventory = false,
}: {
    inventory?: boolean;
}) {
    const { role, branches, canAccess } = useWorkspacePreview();
    if (!canAccess(inventory ? '/inventory' : '/products')) {
        return (
            <main className="p-6">
                <Head title={inventory ? 'Stock Management' : 'Products'} />
                <p>Your role does not have access to this inventory page.</p>
                <Link href="/dashboard" className="text-primary">
                    Dashboard
                </Link>
            </main>
        );
    }
    const assignedBranches =
        inventory && role === 'Inventory Officer'
            ? branches.map((branch) => branch.name)
            : undefined;
    return (
        <Catalog
            key={JSON.stringify([role, inventory, assignedBranches])}
            inventory={inventory}
            canManage={!inventory && canManageInventory(role)}
            canPrice={role === 'Manager' && !inventory}
            assignedBranches={assignedBranches}
        />
    );
}

function Catalog({
    inventory,
    canManage,
    canPrice,
    assignedBranches,
}: {
    inventory: boolean;
    canManage: boolean;
    canPrice: boolean;
    assignedBranches?: string[];
}) {
    const {
        data,
        mutate,
        loadCatalog,
        loadWarehouseCatalog,
        loadWarehouses,
        loadBranches,
    } = useInventoryWorkspace();
    const missingAssignment = assignedBranches?.length === 0;
    const [records, setRecords] = useState(() =>
        missingAssignment
            ? []
            : inventory
              ? loadWarehouseCatalog()
              : loadCatalog(),
    );
    const warehouseLocations =
        inventory && !missingAssignment ? loadWarehouses() : [];
    const branches = inventory ? loadBranches().branches : [];
    const branchWarehouses =
        assignedBranches &&
        new Set(
            warehouseLocations
                .filter((warehouse) =>
                    branches.some(
                        (branch) =>
                            branch.id === warehouse.branchId &&
                            branch.status === 'Active' &&
                            assignedBranches.some(
                                (name) =>
                                    name.trim().toLowerCase() ===
                                    branch.name.trim().toLowerCase(),
                            ),
                    ),
                )
                .map((warehouse) => warehouse.name),
        );
    const warehouses = [
        ...new Set([
            ...warehouseLocations.map((location) => location.name),
            ...records.map((product) => product.warehouse),
        ]),
    ];
    const defaultWarehouse = branchWarehouses
        ? 'Assigned branch warehouses'
        : 'All warehouses';
    const warehouseOptions = [
        ...(branchWarehouses
            ? [{ value: defaultWarehouse, label: defaultWarehouse }]
            : []),
        { value: 'All warehouses', label: 'All warehouses' },
        ...warehouses.map((name) => {
            const location = warehouseLocations.find(
                (warehouse) => warehouse.name === name,
            );
            const branch = branches.find(
                (branch) => branch.id === location?.branchId,
            );
            return {
                value: name,
                label: branch ? `${name} · ${branch.name}` : name,
            };
        }),
    ];
    const [attributes, setAttributes] = useState<Attributes>(data.attributes);
    const [pricing, setPricing] = useState<Product | null>(null),
        [notice, setNotice] = useState('');
    const [managing, setManaging] = useState<AttributeKind | null>(() => {
        const value =
            typeof window === 'undefined'
                ? null
                : new URLSearchParams(window.location.search).get('catalog');
        return value === 'category' || value === 'unit' || value === 'brand'
            ? value
            : null;
    });
    const [brand, setBrand] = useState('All brands');
    const [unit, setUnit] = useState('All units');
    const [warehouse, setWarehouse] = useState(() => {
        if (!inventory || typeof window === 'undefined')
            return defaultWarehouse;
        const requested = new URLSearchParams(window.location.search).get(
            'warehouse',
        );
        return requested && warehouses.includes(requested)
            ? requested
            : defaultWarehouse;
    });
    const scopedRecords =
        warehouse === 'Assigned branch warehouses'
            ? records.filter((product) =>
                  branchWarehouses?.has(product.warehouse),
              )
            : warehouse === 'All warehouses'
              ? records
              : records.filter((product) => product.warehouse === warehouse);
    async function saveAttribute(
        kind: AttributeKind,
        name: string,
        previous?: string,
    ) {
        if (!canManage) return;
        try {
            const saved = await mutate(
                'attributes',
                { kind, name, previous },
                'POST',
                false,
            );
            setAttributes(saved.attributes);
            setRecords(inventory ? saved.warehouseCatalog : saved.catalog);
        } catch (error) {
            setNotice(
                error instanceof Error
                    ? error.message
                    : 'Unable to save attribute.',
            );
            throw error;
        }
    }
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('All categories');
    const [availability, setAvailability] = useState('All statuses');

    const [sort, setSort] = useState('default');
    const [page, setPage] = useState(1);
    const [selected, setSelected] = useState<Product | null>(null);
    const [adding, setAdding] = useState(false);
    const [editing, setEditing] = useState<Product | null>(null);
    const title = inventory ? 'Stock Management' : 'Products';
    const categories = attributes.category;
    const filtered = scopedRecords
        .filter(
            (p) =>
                (
                    p.name +
                    ' ' +
                    p.sku +
                    ' ' +
                    p.warehouse +
                    ' ' +
                    (p.barcode ?? '')
                )
                    .toLowerCase()
                    .includes(search.toLowerCase()) &&
                (category === 'All categories' || p.category === category) &&
                (brand === 'All brands' ||
                    (brand === 'Unbranded' ? !p.brand : p.brand === brand)) &&
                (unit === 'All units' || (p.unit || 'Piece') === unit) &&
                (availability === 'All statuses' || status(p) === availability),
        )
        .sort((a, b) =>
            sort === 'name'
                ? a.name.localeCompare(b.name)
                : sort === 'reverse'
                  ? b.name.localeCompare(a.name)
                  : sort === 'high'
                    ? inventory
                        ? b.stock - a.stock
                        : b.price - a.price
                    : sort === 'low'
                      ? inventory
                          ? a.stock - b.stock
                          : a.price - b.price
                      : 0,
        );
    const pageSize = 8;
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const current = Math.min(page, pages);
    const visible = filtered.slice(
        (current - 1) * pageSize,
        current * pageSize,
    );
    function exportPreview() {
        const csv = [
            'SKU,Product,Category,Price,Stock,Warehouse,Status',
            ...filtered.map((p) =>
                [
                    p.sku,
                    p.name,
                    p.category,
                    p.price,
                    p.stock,
                    p.warehouse,
                    status(p),
                ]
                    .map(
                        (v) =>
                            '"' +
                            String(v)
                                .replace(/"/g, '""')
                                .replace(/^[=+@-]/, "'$&") +
                            '"',
                    )
                    .join(','),
            ),
        ].join('\n');
        const url = URL.createObjectURL(
            new Blob([csv], { type: 'text/csv;charset=utf-8' }),
        );
        const link = document.createElement('a');
        link.href = url;
        link.download = 'catalog.csv';
        link.click();
        URL.revokeObjectURL(url);
    }
    return (
        <>
            <Head title={title} />
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <div className="mb-1 flex items-center gap-2">
                            <span className="text-xs font-semibold tracking-wide text-primary uppercase">
                                Inventory
                            </span>
                        </div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {title}
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {inventory
                                ? branchWarehouses
                                    ? 'Stock Management starts with your assigned branch. Use the warehouse filter to view other locations.'
                                    : 'Monitor stock levels across your locations.'
                                : canPrice
                                  ? 'Monitor products and manage selling prices.'
                                  : 'Manage product identification and availability.'}
                        </p>
                    </div>
                    {inventory && <StockTools />}
                    {!inventory && !canManage && (
                        <Link
                            href="/dashboard"
                            className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm hover:bg-accent"
                        >
                            <ArrowLeft size={16} />
                            Dashboard
                        </Link>
                    )}
                    {!inventory && canManage && (
                        <div className="flex flex-wrap gap-2">
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <button className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm hover:bg-accent">
                                        <Settings2 size={16} />
                                        Catalog settings
                                        <ChevronDown size={14} />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    {(
                                        Object.keys(
                                            attributeLabels,
                                        ) as AttributeKind[]
                                    ).map((kind) => {
                                        const Icon = attributeIcons[kind];
                                        return (
                                            <DropdownMenuItem
                                                key={kind}
                                                onSelect={() =>
                                                    setManaging(kind)
                                                }
                                            >
                                                <Icon size={16} />
                                                {attributeLabels[kind]}
                                            </DropdownMenuItem>
                                        );
                                    })}
                                </DropdownMenuContent>
                            </DropdownMenu>
                            <button
                                onClick={() => {
                                    setEditing(null);
                                    setAdding(true);
                                }}
                                className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                            >
                                <Plus size={16} />
                                Add product
                            </button>
                        </div>
                    )}
                </header>

                {assignedBranches && (
                    <p className="text-sm text-muted-foreground">
                        {missingAssignment
                            ? 'Ask an Administrator to assign your account to an active branch.'
                            : `Assigned ${assignedBranches.length === 1 ? 'branch' : 'branches'}: ${assignedBranches.join(', ')}`}
                    </p>
                )}
                <KpiGrid
                    metrics={[
                        {
                            label: 'Total products',
                            value: scopedRecords.length,
                            detail: inventory ? warehouse : 'All catalog SKUs',
                            icon: Package,
                            tone: 'info',
                            accent: true,
                        },
                        {
                            label: inventory
                                ? 'Units in stock'
                                : 'Healthy stock',
                            value: inventory
                                ? scopedRecords.reduce((n, p) => n + p.stock, 0)
                                : scopedRecords.filter(
                                      (p) => status(p) === 'In stock',
                                  ).length,
                            detail: inventory
                                ? warehouse
                                : 'Products above reorder level',
                            icon: Boxes,
                            tone: 'positive',
                        },
                        {
                            label: 'Low stock',
                            value: scopedRecords.filter(
                                (p) => status(p) === 'Low stock',
                            ).length,
                            detail: 'At or below reorder level',
                            icon: TriangleAlert,
                            tone: 'warning',
                            accent: true,
                        },
                        {
                            label: 'Out of stock',
                            value: scopedRecords.filter((p) => p.stock === 0)
                                .length,
                            detail: 'No units available',
                            icon: PackageX,
                            tone: 'danger',
                            accent: true,
                        },
                    ]}
                />
                <section className="rounded-lg border bg-card">
                    <div className="border-b p-3">
                        <TableToolbar
                            search={search}
                            onSearch={(v) => {
                                setSearch(v);
                                setPage(1);
                            }}
                            searchPlaceholder="Search products or SKU..."
                            fields={[
                                ...(inventory
                                    ? [
                                          {
                                              name: 'warehouse',
                                              label: 'Warehouse',
                                              type: 'select' as const,
                                              options: warehouseOptions,
                                          },
                                      ]
                                    : []),
                                {
                                    name: 'category',
                                    label: 'Category',
                                    type: 'select',
                                    options: [
                                        'All categories',
                                        ...categories,
                                    ].map((v) => ({ value: v, label: v })),
                                },
                                ...(!inventory
                                    ? [
                                          {
                                              name: 'brand',
                                              label: 'Brand',
                                              type: 'select' as const,
                                              options: [
                                                  'All brands',
                                                  'Unbranded',
                                                  ...attributes.brand,
                                              ].map((v) => ({
                                                  value: v,
                                                  label: v,
                                              })),
                                          },
                                          {
                                              name: 'unit',
                                              label: 'Unit',
                                              type: 'select' as const,
                                              options: [
                                                  'All units',
                                                  ...attributes.unit,
                                              ].map((v) => ({
                                                  value: v,
                                                  label: v,
                                              })),
                                          },
                                      ]
                                    : []),
                                {
                                    name: 'status',
                                    label: 'Stock status',
                                    type: 'select',
                                    options: [
                                        'All statuses',
                                        'In stock',
                                        'Low stock',
                                        'Out of stock',
                                    ].map((v) => ({ value: v, label: v })),
                                },
                            ]}
                            filters={{
                                category,
                                status: availability,
                                ...(inventory
                                    ? { warehouse }
                                    : { brand, unit }),
                            }}
                            defaults={{
                                category: 'All categories',
                                status: 'All statuses',
                                ...(inventory
                                    ? { warehouse: defaultWarehouse }
                                    : {
                                          brand: 'All brands',
                                          unit: 'All units',
                                      }),
                            }}
                            onFilter={(v) => {
                                setCategory(v.category);
                                setAvailability(v.status);
                                setBrand(v.brand ?? 'All brands');
                                setUnit(v.unit ?? 'All units');
                                setWarehouse(v.warehouse ?? defaultWarehouse);
                                setPage(1);
                            }}
                            sort={sort}
                            defaultSort="default"
                            onSort={(v) => {
                                setSort(v);
                                setPage(1);
                            }}
                            sortOptions={[
                                { value: 'default', label: 'Default order' },
                                { value: 'name', label: 'Name (A–Z)' },
                                { value: 'reverse', label: 'Name (Z–A)' },
                                {
                                    value: 'high',
                                    label: inventory
                                        ? 'Highest stock'
                                        : 'Highest price',
                                },
                                {
                                    value: 'low',
                                    label: inventory
                                        ? 'Lowest stock'
                                        : 'Lowest price',
                                },
                            ]}
                            actions={
                                <button
                                    onClick={exportPreview}
                                    className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-accent"
                                >
                                    <Download size={15} />
                                    Export
                                </button>
                            }
                        />
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[760px] text-left text-sm">
                            <thead className="bg-muted/40 text-xs text-muted-foreground">
                                <tr>
                                    {[
                                        'Product',
                                        'SKU',
                                        inventory ? 'Warehouse' : 'Category',
                                        inventory
                                            ? 'Available'
                                            : 'Retail price',
                                        ...(!inventory
                                            ? ['Wholesale price']
                                            : []),
                                        'Status',
                                        'Action',
                                    ].map((c) => (
                                        <th
                                            key={c}
                                            scope="col"
                                            className="px-4 py-3 font-medium"
                                        >
                                            {c}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {visible.map((p) => (
                                    <tr
                                        key={p.sku + ':' + p.warehouse}
                                        className="border-t transition-colors hover:bg-muted/25"
                                    >
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <ProductPhoto
                                                    sku={p.sku}
                                                    name={p.name}
                                                    photo={p.photo}
                                                    className="size-10 border"
                                                />
                                                <div>
                                                    <p className="font-medium">
                                                        {p.name}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {inventory
                                                            ? p.category
                                                            : p.active === false
                                                              ? 'Inactive product'
                                                              : 'Product catalog'}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                                            {p.sku}
                                        </td>
                                        <td className="px-4 py-3">
                                            {inventory
                                                ? p.warehouse
                                                : p.category}
                                        </td>
                                        <td className="px-4 py-3 font-medium tabular-nums">
                                            {inventory
                                                ? p.stock
                                                : p.price > 0
                                                  ? currency.format(p.price)
                                                  : 'Not configured'}
                                        </td>
                                        {!inventory && (
                                            <td className="px-4 py-3 tabular-nums">
                                                {p.wholesalePrice !== undefined
                                                    ? currency.format(
                                                          p.wholesalePrice,
                                                      )
                                                    : '—'}
                                            </td>
                                        )}
                                        <td className="px-4 py-3">
                                            <span
                                                className={
                                                    'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs whitespace-nowrap ' +
                                                    (p.stock === 0
                                                        ? 'bg-red-500/10 text-red-700 dark:text-red-300'
                                                        : status(p) ===
                                                            'Low stock'
                                                          ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                                                          : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300')
                                                }
                                            >
                                                <span className="size-1.5 rounded-full bg-current" />
                                                {status(p)}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <TableRowActions
                                                actions={[
                                                    {
                                                        label: 'View',
                                                        icon: Eye,
                                                        description:
                                                            'View ' + p.name,
                                                        onClick: () =>
                                                            setSelected(p),
                                                    },
                                                    ...(inventory &&
                                                    canManage &&
                                                    status(p) !== 'In stock'
                                                        ? [
                                                              {
                                                                  label: 'Request restock',
                                                                  icon: ClipboardPlus,
                                                                  href:
                                                                      '/purchase-requests?sku=' +
                                                                      encodeURIComponent(
                                                                          p.sku,
                                                                      ),
                                                              },
                                                          ]
                                                        : []),
                                                    ...(!inventory && canManage
                                                        ? [
                                                              {
                                                                  label: 'Edit',
                                                                  icon: Pencil,
                                                                  description:
                                                                      'Edit ' +
                                                                      p.name,
                                                                  onClick:
                                                                      () => {
                                                                          setEditing(
                                                                              p,
                                                                          );
                                                                          setAdding(
                                                                              true,
                                                                          );
                                                                      },
                                                              },
                                                          ]
                                                        : []),
                                                    ...(canPrice
                                                        ? [
                                                              {
                                                                  label: 'Edit pricing',
                                                                  icon: Pencil,
                                                                  description:
                                                                      'Edit pricing for ' +
                                                                      p.name,
                                                                  onClick: () =>
                                                                      setPricing(
                                                                          p,
                                                                      ),
                                                              },
                                                          ]
                                                        : []),
                                                ]}
                                            />
                                        </td>
                                    </tr>
                                ))}
                                {!visible.length && (
                                    <tr>
                                        <td
                                            colSpan={inventory ? 6 : 7}
                                            className="py-16 text-center text-muted-foreground"
                                        >
                                            {records.length
                                                ? 'No products match your filters.'
                                                : inventory
                                                  ? 'No stock records in your assigned warehouses.'
                                                  : 'No catalog products yet.'}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    <footer className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-xs text-muted-foreground">
                        <span>
                            Showing{' '}
                            {filtered.length ? (current - 1) * pageSize + 1 : 0}
                            –{Math.min(current * pageSize, filtered.length)} of{' '}
                            {filtered.length} products
                        </span>
                        <div className="flex items-center gap-2">
                            <button
                                aria-label="Previous page"
                                disabled={current === 1}
                                onClick={() => setPage(current - 1)}
                                className="rounded border p-1.5 disabled:opacity-30"
                            >
                                <ChevronLeft size={15} />
                            </button>
                            <span>
                                Page {current} of {pages}
                            </span>
                            <button
                                aria-label="Next page"
                                disabled={current === pages}
                                onClick={() => setPage(current + 1)}
                                className="rounded border p-1.5 disabled:opacity-30"
                            >
                                <ChevronRight size={15} />
                            </button>
                        </div>
                    </footer>
                </section>
                <p className="text-xs text-muted-foreground">
                    Product and stock records are stored in PostgreSQL.
                </p>
            </main>
            <DetailsDialog
                open={selected !== null}
                onClose={() => setSelected(null)}
                title="Product details"
                description="Catalog information"
                icon={Package}
            >
                {selected && (
                    <>
                        <div className="flex items-center gap-4">
                            <ProductPhoto
                                key={selected.sku}
                                sku={selected.sku}
                                name={selected.name}
                                photo={selected.photo}
                                className="size-24 border"
                            />
                            <div className="min-w-0 space-y-2">
                                <h3 className="text-lg font-semibold">
                                    {selected.name}
                                </h3>
                                <p className="text-xs text-muted-foreground">
                                    {selected.sku} · {selected.category}
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    <DetailsStatus
                                        tone={
                                            selected.active === false
                                                ? 'neutral'
                                                : 'positive'
                                        }
                                    >
                                        {selected.active === false
                                            ? 'Inactive'
                                            : 'Active'}
                                    </DetailsStatus>
                                    <DetailsStatus
                                        tone={
                                            selected.stock === 0
                                                ? 'danger'
                                                : status(selected) ===
                                                    'Low stock'
                                                  ? 'warning'
                                                  : 'positive'
                                        }
                                    >
                                        {status(selected)}
                                    </DetailsStatus>
                                </div>
                                <p className="text-lg font-semibold tabular-nums">
                                    {selected.price > 0
                                        ? currency.format(selected.price)
                                        : 'Not configured'}
                                </p>
                            </div>
                        </div>
                        <DetailsSection
                            title="Product information"
                            icon={Package}
                        >
                            <DetailsGrid
                                fields={[
                                    ['SKU', selected.sku],
                                    ['Barcode', selected.barcode || '—'],
                                    ['Category', selected.category],
                                    ['Brand', selected.brand || '—'],
                                    ['Unit', selected.unit || 'Piece'],
                                    [
                                        'Preferred supplier',
                                        selected.supplier || '—',
                                    ],
                                ]}
                            />
                        </DetailsSection>
                        <DetailsSection
                            title="Inventory information"
                            icon={Boxes}
                        >
                            <DetailsGrid
                                fields={[
                                    ['Warehouse', selected.warehouse],
                                    ['Available stock', selected.stock],
                                    [
                                        'Reorder level',
                                        selected.reorderLevel ?? 10,
                                    ],
                                    ['Stock status', status(selected)],
                                ]}
                            />
                        </DetailsSection>
                        <DetailsSection title="Pricing information">
                            <DetailsGrid
                                fields={[
                                    [
                                        'Retail price',
                                        selected.price > 0
                                            ? currency.format(selected.price)
                                            : 'Not configured',
                                    ],
                                    [
                                        'Cost price',
                                        selected.cost === undefined
                                            ? '—'
                                            : currency.format(selected.cost),
                                    ],
                                    [
                                        'Wholesale price',
                                        selected.wholesalePrice === undefined
                                            ? '—'
                                            : currency.format(
                                                  selected.wholesalePrice,
                                              ),
                                    ],
                                    [
                                        'Minimum wholesale quantity',
                                        selected.wholesaleMinimum ?? '—',
                                    ],
                                ]}
                            />
                        </DetailsSection>
                        <DetailsSection title="Product tracking">
                            <DetailsGrid
                                fields={[
                                    [
                                        'Batch tracking',
                                        selected.batchTracking
                                            ? 'Enabled'
                                            : 'Disabled',
                                    ],
                                    [
                                        'Expiration tracking',
                                        selected.expirationTracking
                                            ? 'Enabled'
                                            : 'Disabled',
                                    ],
                                ]}
                            />
                        </DetailsSection>
                        <DetailsSection title="Description">
                            <p className="text-sm break-words whitespace-pre-wrap">
                                {selected.description || '—'}
                            </p>
                        </DetailsSection>
                    </>
                )}
            </DetailsDialog>
            {notice && (
                <p role="status" className="text-sm text-primary">
                    {notice}
                </p>
            )}
            {canPrice && pricing && (
                <ProductPricingForm
                    key={pricing.sku}
                    product={pricing}
                    onClose={() => setPricing(null)}
                    onSave={async (changes) => {
                        if (!canPrice) return;
                        const product = loadCatalog().find(
                            (p) => p.sku === pricing.sku,
                        );
                        if (!product) return;
                        try {
                            const saved = await mutate(
                                `products/${product.id}/pricing`,
                                {
                                    ...changes,
                                    reason:
                                        changes.pricingHistory?.at(-1)
                                            ?.reason ?? '',
                                },
                                'PATCH',
                            );
                            setRecords(saved.catalog);
                            setPricing(null);
                        } catch (error) {
                            setNotice(
                                error instanceof Error
                                    ? error.message
                                    : 'Unable to save prices.',
                            );
                        }
                    }}
                />
            )}
            {canManage && managing && (
                <AttributeManager
                    key={managing}
                    kind={managing}
                    values={attributes[managing]}
                    onClose={() => setManaging(null)}
                    onSave={(name, previous) =>
                        saveAttribute(managing, name, previous)
                    }
                    onDelete={async (name) => {
                        const saved = await mutate(
                            'attributes',
                            { kind: managing, name },
                            'DELETE',
                            false,
                        );
                        setAttributes(saved.attributes);
                        setRecords(saved.catalog);
                    }}
                />
            )}
            {canManage && adding && (
                <ProductForm
                    product={editing ?? undefined}
                    records={records}
                    categories={categories}
                    attributes={attributes}
                    onCreateAttribute={(kind, name) =>
                        saveAttribute(kind, name)
                    }
                    onCancel={() => {
                        setAdding(false);
                        setEditing(null);
                    }}
                    onSave={async (product) => {
                        if (!canManage) return;
                        const existing = editing
                            ? loadCatalog().find((p) => p.sku === editing.sku)
                            : undefined;
                        try {
                            const saved = await mutate(
                                existing
                                    ? `products/${existing.id}`
                                    : 'products',
                                product,
                                existing ? 'PATCH' : 'POST',
                            );
                            setRecords(saved.catalog);
                            setAdding(false);
                            setEditing(null);
                        } catch (error) {
                            setNotice(
                                error instanceof Error
                                    ? error.message
                                    : 'Unable to save product.',
                            );
                        }
                    }}
                />
            )}
        </>
    );
}
