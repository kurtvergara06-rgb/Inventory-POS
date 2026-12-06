import TableRowActions from '@/components/table-row-actions';
import DetailsDialog, {
    DetailsSection,
    DetailsGrid,
    DetailsStatus,
} from '@/components/details-dialog';
import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import {
    ArrowLeft,
    Layers,
    CalendarClock,
    TriangleAlert,
    PackageX,
    Download,
    Eye,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';
import KpiGrid from '@/components/kpi-grid';
import TableToolbar from '@/components/table-toolbar';
import type { ToolbarField } from '@/components/table-toolbar';
import ProductPhoto from '@/components/product-photo';
import StockTools from '@/components/stock-tools';
import { Button } from '@/components/ui/button';
import type { Product } from '@/lib/catalog-product';
import { useInventoryWorkspace } from '@/hooks/use-inventory-workspace';
import { useWorkspacePreview } from '@/lib/workspace-preview';

type Batch = {
    id: string;
    sku: string;
    received: string;
    expires: string | null;
    quantity: number;
};
const snapshot = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
}).format(new Date());
type Row = Batch & { product: Product };
const days = (r: Row) =>
    r.expires
        ? Math.round((Date.parse(r.expires) - Date.parse(snapshot)) / 86400000)
        : null;
const expiry = (r: Row) => {
    const n = days(r);
    return n === null
        ? 'No expiration date'
        : n < 0
          ? 'Expired'
          : n <= 30
            ? 'Expiring soon'
            : 'Valid';
};
const batchStatus = (r: Row) => (r.quantity > 0 ? 'In stock' : 'Depleted');
const defaults = {
    warehouse: 'all',
    category: 'all',
    expiry: 'all',
    status: 'all',
    from: '',
    to: '',
};
const options = (values: readonly string[], label: string) => [
    { value: 'all', label },
    ...values.map((value) => ({ value, label: value })),
];
const batchFields = (rows: Row[]): ToolbarField[] => [
    {
        name: 'warehouse',
        label: 'Warehouse',
        type: 'select',
        options: options(
            [...new Set(rows.map((r) => r.product.warehouse))],
            'All warehouses',
        ),
    },
    {
        name: 'category',
        label: 'Category',
        type: 'select',
        options: options(
            [...new Set(rows.map((r) => r.product.category))],
            'All categories',
        ),
    },
    {
        name: 'expiry',
        label: 'Expiration status',
        type: 'select',
        options: options(
            ['Expired', 'Expiring soon', 'Valid', 'No expiration date'],
            'All expiration statuses',
        ),
    },
    {
        name: 'status',
        label: 'Batch status',
        type: 'select',
        options: options(['In stock', 'Depleted'], 'All batch statuses'),
    },
    { name: 'from', label: 'Expiration from', type: 'date' },
    { name: 'to', label: 'Expiration to', type: 'date' },
];
const sorts = [
    { value: 'expiry', label: 'Earliest expiration first' },
    { value: 'received', label: 'Newest received first' },
    { value: 'name', label: 'Product name (A–Z)' },
    { value: 'quantity', label: 'Highest quantity' },
];
const tone = (r: Row) =>
    expiry(r) === 'Expired'
        ? 'bg-red-500/10 text-red-700 dark:text-red-300'
        : expiry(r) === 'Expiring soon'
          ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
          : expiry(r) === 'Valid'
            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            : 'bg-muted text-muted-foreground';

export default function Batches() {
    const { data } = useInventoryWorkspace();
    const rows = data.batches;
    const { canAccess } = useWorkspacePreview();
    const [search, setSearch] = useState(''),
        [filters, setFilters] = useState<Record<string, string>>(defaults),
        [sort, setSort] = useState('expiry'),
        [page, setPage] = useState(1),
        [selected, setSelected] = useState<Row | null>(null);
    const filtered = rows
        .filter(
            (r) =>
                (r.id + ' ' + r.sku + ' ' + r.product.name)
                    .toLowerCase()
                    .includes(search.trim().toLowerCase()) &&
                (filters.warehouse === 'all' ||
                    r.product.warehouse === filters.warehouse) &&
                (filters.category === 'all' ||
                    r.product.category === filters.category) &&
                (filters.expiry === 'all' || expiry(r) === filters.expiry) &&
                (filters.status === 'all' ||
                    batchStatus(r) === filters.status) &&
                (!filters.from ||
                    (r.expires !== null && r.expires >= filters.from)) &&
                (!filters.to ||
                    (r.expires !== null && r.expires <= filters.to)),
        )
        .sort((a, b) =>
            sort === 'name'
                ? a.product.name.localeCompare(b.product.name)
                : sort === 'quantity'
                  ? b.quantity - a.quantity
                  : sort === 'received'
                    ? b.received.localeCompare(a.received)
                    : (a.expires ?? '9999').localeCompare(
                          b.expires ?? '9999',
                      ) || a.id.localeCompare(b.id),
        );
    const size = 8,
        pages = Math.max(1, Math.ceil(filtered.length / size)),
        current = Math.min(page, pages),
        visible = filtered.slice((current - 1) * size, current * size);
    function exportRows() {
        const cell = (v: unknown) =>
            '"' +
            String(v)
                .replace(/^[=+@-]/, "'$&")
                .replace(/"/g, '""') +
            '"';
        const data = [
            [
                'Batch',
                'SKU',
                'Product',
                'Warehouse',
                'Received',
                'Expiration',
                'Quantity',
                'Batch status',
                'Expiration status',
            ],
            ...filtered.map((r) => [
                r.id,
                r.sku,
                r.product.name,
                r.product.warehouse,
                r.received,
                r.expires ?? '',
                r.quantity,
                batchStatus(r),
                expiry(r),
            ]),
        ];
        const url = URL.createObjectURL(
            new Blob([data.map((r) => r.map(cell).join(',')).join('\n')], {
                type: 'text/csv;charset=utf-8',
            }),
        );
        const a = document.createElement('a');
        a.href = url;
        a.download = 'batches-expiration.csv';
        a.click();
        URL.revokeObjectURL(url);
    }
    if (!canAccess('/batches'))
        return (
            <main className="p-6">
                <Head title="Batches & Expiration" />
                <p>Your role does not have access to this inventory page.</p>
                <Link href="/dashboard" className="text-primary">
                    Dashboard
                </Link>
            </main>
        );
    return (
        <>
            <Head title="Batches & Expiration" />
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <div className="mb-1 flex items-center gap-2">
                            <span className="text-xs font-semibold tracking-wide text-primary uppercase">
                                Inventory
                            </span>
                        </div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Batches & Expiration
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Monitor lots and shelf life · As of {snapshot}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <StockTools path="/batches" />
                        <Link
                            href="/inventory"
                            className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm hover:bg-accent"
                        >
                            <ArrowLeft size={16} />
                            Stock overview
                        </Link>
                    </div>
                </header>
                <KpiGrid
                    metrics={[
                        {
                            label: 'Total batches',
                            value: filtered.length,
                            detail: 'Matching batches',
                            icon: Layers,
                            tone: 'info',
                        },
                        {
                            label: 'Expiring soon',
                            value: filtered.filter(
                                (r) => expiry(r) === 'Expiring soon',
                            ).length,
                            detail: 'Within 30 days of snapshot',
                            icon: CalendarClock,
                            tone: 'warning',
                        },
                        {
                            label: 'Expired batches',
                            value: filtered.filter(
                                (r) => expiry(r) === 'Expired',
                            ).length,
                            detail: 'Past the expiration date',
                            icon: PackageX,
                            tone: 'danger',
                        },
                        {
                            label: 'Units at risk',
                            value: filtered
                                .filter((r) =>
                                    ['Expired', 'Expiring soon'].includes(
                                        expiry(r),
                                    ),
                                )
                                .reduce((n, r) => n + r.quantity, 0),
                            detail: 'Expired or expiring units',
                            icon: TriangleAlert,
                            tone: 'structure',
                        },
                    ]}
                />
                <section className="rounded-xl border bg-card">
                    <div className="border-b p-3">
                        <TableToolbar
                            search={search}
                            onSearch={(v) => {
                                setSearch(v);
                                setPage(1);
                            }}
                            searchPlaceholder="Search batch, product or SKU..."
                            fields={batchFields(rows)}
                            filters={filters}
                            defaults={defaults}
                            onFilter={(v) => {
                                setFilters(v);
                                setPage(1);
                            }}
                            validate={(v) =>
                                v.from && v.to && v.from > v.to
                                    ? 'Choose a valid expiration range.'
                                    : ''
                            }
                            sortOptions={sorts}
                            sort={sort}
                            defaultSort="expiry"
                            onSort={(v) => {
                                setSort(v);
                                setPage(1);
                            }}
                            actions={
                                <Button
                                    variant="outline"
                                    className="h-9"
                                    disabled={!filtered.length}
                                    onClick={exportRows}
                                >
                                    <Download size={15} />
                                    Export
                                </Button>
                            }
                        />
                    </div>
                    <div className="overflow-x-auto">
                        <table
                            aria-label="Batch and expiration records"
                            className="w-full min-w-[900px] text-left text-sm"
                        >
                            <thead className="bg-muted/40 text-xs text-muted-foreground">
                                <tr>
                                    {[
                                        'Batch',
                                        'Product',
                                        'Warehouse',
                                        'Received',
                                        'Expiration',
                                        'Quantity',
                                        'Expiration status',
                                        'Action',
                                    ].map((h) => (
                                        <th
                                            key={h}
                                            scope="col"
                                            className="px-4 py-3 font-medium"
                                        >
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {visible.map((r) => (
                                    <tr
                                        key={r.id}
                                        className="border-t transition-colors hover:bg-muted/25"
                                    >
                                        <td className="px-4 py-3 font-medium">
                                            {r.id}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <ProductPhoto
                                                    sku={r.sku}
                                                    name={r.product.name}
                                                    className="size-10 border"
                                                />
                                                <div>
                                                    <p className="font-medium">
                                                        {r.product.name}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {r.sku}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            {r.product.warehouse}
                                        </td>
                                        <td className="px-4 py-3 tabular-nums">
                                            {r.received}
                                        </td>
                                        <td className="px-4 py-3 tabular-nums">
                                            {r.expires ?? '—'}
                                        </td>
                                        <td className="px-4 py-3 tabular-nums">
                                            {r.quantity}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span
                                                className={
                                                    'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs whitespace-nowrap ' +
                                                    tone(r)
                                                }
                                            >
                                                <span className="size-1.5 rounded-full bg-current" />
                                                {expiry(r)}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <TableRowActions
                                                actions={[
                                                    {
                                                        label: 'View',
                                                        icon: Eye,
                                                        description:
                                                            'View ' + r.id,
                                                        onClick: () =>
                                                            setSelected(r),
                                                    },
                                                ]}
                                            />
                                        </td>
                                    </tr>
                                ))}
                                {!visible.length && (
                                    <tr>
                                        <td
                                            colSpan={8}
                                            className="py-16 text-center text-muted-foreground"
                                        >
                                            No matching batches.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    <footer className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-xs text-muted-foreground">
                        <span>
                            Showing{' '}
                            {filtered.length ? (current - 1) * size + 1 : 0}–
                            {Math.min(current * size, filtered.length)} of{' '}
                            {filtered.length} batches
                        </span>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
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
                                type="button"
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
                    Batch tracking has no records in this workspace.
                </p>
                <DetailsDialog
                    open={selected !== null}
                    onClose={() => setSelected(null)}
                    title="Batch details"
                    description={
                        selected
                            ? selected.id + ' · Record details'
                            : 'Record details'
                    }
                    icon={Layers}
                >
                    {selected && (
                        <>
                            <div className="flex items-center gap-3">
                                <ProductPhoto
                                    sku={selected.sku}
                                    name={selected.product.name}
                                    className="size-16 border"
                                />
                                <div>
                                    <p className="font-semibold">
                                        {selected.product.name}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {selected.sku}
                                    </p>
                                </div>
                            </div>
                            <DetailsSection
                                title="Batch information"
                                icon={Layers}
                            >
                                <DetailsGrid
                                    fields={[
                                        ['Batch number', selected.id],
                                        [
                                            'Warehouse',
                                            selected.product.warehouse,
                                        ],
                                        ['Received', selected.received],
                                        ['Quantity', selected.quantity],
                                        [
                                            'Batch status',
                                            selected.quantity > 0 ? (
                                                <DetailsStatus tone="positive">
                                                    {batchStatus(selected)}
                                                </DetailsStatus>
                                            ) : (
                                                <DetailsStatus>
                                                    {batchStatus(selected)}
                                                </DetailsStatus>
                                            ),
                                        ],
                                    ]}
                                />
                            </DetailsSection>
                            <DetailsSection
                                title="Expiration information"
                                icon={CalendarClock}
                            >
                                <DetailsGrid
                                    fields={[
                                        ['Expiration', selected.expires ?? '—'],
                                        [
                                            'Days remaining',
                                            days(selected) ?? '—',
                                        ],
                                        [
                                            'Expiration status',
                                            <DetailsStatus
                                                tone={
                                                    expiry(selected) ===
                                                    'Expired'
                                                        ? 'danger'
                                                        : expiry(selected) ===
                                                            'Expiring soon'
                                                          ? 'warning'
                                                          : expiry(selected) ===
                                                              'Valid'
                                                            ? 'positive'
                                                            : 'neutral'
                                                }
                                            >
                                                {expiry(selected)}
                                            </DetailsStatus>,
                                        ],
                                    ]}
                                />
                            </DetailsSection>
                        </>
                    )}
                </DetailsDialog>
            </main>
        </>
    );
}
