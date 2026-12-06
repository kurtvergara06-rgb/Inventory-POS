import { useCommerceWorkspace } from '@/hooks/use-commerce-workspace';
import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import {
    ArrowLeft,
    Receipt,
    Wallet,
    CircleCheck,
    CircleX,
    Eye,
    Download,
    ChevronLeft,
    ChevronRight,
    Package,
} from 'lucide-react';
import KpiGrid from '@/components/kpi-grid';
import TableToolbar from '@/components/table-toolbar';
import TableRowActions from '@/components/table-row-actions';
import DetailsDialog, {
    DetailsSection,
    DetailsGrid,
    DetailsStatus,
} from '@/components/details-dialog';
import ProductPhoto from '@/components/product-photo';
import { Button } from '@/components/ui/button';
import { saleMoney } from '@/lib/sales-demo';
import type { Sale } from '@/lib/sales-demo';
import {
    useCheckoutCashier,
    useWorkspacePreview,
} from '@/lib/workspace-preview';
const defaults = {
    from: '',
    to: '',
    status: 'all',
    method: 'all',
    pricing: 'all',
    branch: 'all',
    cashier: 'all',
};
const options = (values: string[]) => [
    { value: 'all', label: 'All' },
    ...values.map((value) => ({ value, label: value })),
];
const date = (s: Sale) =>
    s.date ? new Date(s.date).toLocaleString('en-PH') : '—';
const status = (s: Sale) => (
    <DetailsStatus tone={s.status === 'Completed' ? 'positive' : 'danger'}>
        {s.status}
    </DetailsStatus>
);
const localDay = (s: Sale) =>
    s.date ? new Date(s.date).toLocaleDateString('sv-SE') : '';
export default function Sales() {
    const { role, canAccess } = useWorkspacePreview();
    return canAccess('/sales') ? (
        <Workspace key={role} manager={role === 'Manager'} />
    ) : (
        <main className="p-6">
            <Head title="Sales Transactions" />
            <Link href="/dashboard">Dashboard</Link>
        </main>
    );
}
function Workspace({ manager }: { manager: boolean }) {
    const { loadSales, loadReturns } = useCommerceWorkspace();
    const [loaded] = useState(() => {
        try {
            return { records: loadSales(), error: false };
        } catch {
            return { records: [] as Sale[], error: true };
        }
    });
    const [search, setSearch] = useState(''),
        [filters, setFilters] = useState<Record<string, string>>(defaults),
        [sort, setSort] = useState('newest'),
        [page, setPage] = useState(1),
        [selected, setSelected] = useState<Sale | null>(null);
    const cashierId = useCheckoutCashier()?.id ?? null;
    const refunds = (() => {
        try {
            return loadReturns();
        } catch {
            return [];
        }
    })();
    const records = loaded.records.filter(
        (s) =>
            manager ||
            (cashierId !== null &&
                s.source === 'checkout' &&
                s.cashierId === cashierId),
    );
    const filtered = records
        .filter(
            (s) =>
                [
                    s.id,
                    s.customer,
                    s.customerId,
                    s.cashier,
                    s.branch,
                    s.paymentReference,
                    s.registerCode,
                    s.sessionId === undefined
                        ? ''
                        : 'SHIFT-' + String(s.sessionId).padStart(3, '0'),
                ]
                    .join(' ')
                    .toLowerCase()
                    .includes(search.trim().toLowerCase()) &&
                (!filters.from || (!!s.date && localDay(s) >= filters.from)) &&
                (!filters.to || (!!s.date && localDay(s) <= filters.to)) &&
                (
                    [
                        'status',
                        'method',
                        'pricing',
                        'branch',
                        'cashier',
                    ] as const
                ).every(
                    (k) =>
                        filters[k] === 'all' ||
                        (s[k] ?? 'Unavailable') === filters[k],
                ),
        )
        .sort((a, b) =>
            sort === 'highest'
                ? b.totalCents - a.totalCents
                : sort === 'lowest'
                  ? a.totalCents - b.totalCents
                  : sort === 'reference'
                    ? a.id.localeCompare(b.id)
                    : !a.date && !b.date
                      ? a.id.localeCompare(b.id)
                      : !a.date
                        ? 1
                        : !b.date
                          ? -1
                          : sort === 'oldest'
                            ? a.date.localeCompare(b.date)
                            : b.date.localeCompare(a.date),
        );
    const completed = filtered.filter((s) => s.status === 'Completed'),
        size = 10,
        pages = Math.max(1, Math.ceil(filtered.length / size)),
        current = Math.min(page, pages);
    function exportCsv() {
        const rows = [
            [
                'Reference',
                'Date',
                'Cashier',
                'Branch',
                'Register',
                'Shift',
                'Customer',
                'Payment',
                'Payment reference',
                'Simulated verification at',
                'Pricing',
                'Total PHP',
                'Status',
            ],
            ...filtered.map((s) => [
                s.id,
                s.date ?? '',
                s.cashier ?? '',
                s.branch ?? '',
                s.registerCode ?? '',
                s.sessionId === undefined ? '' : String(s.sessionId),
                s.customer,
                s.method,
                s.paymentReference ?? '',
                s.paymentVerifiedAt ?? '',
                s.pricing ?? '',
                (s.totalCents / 100).toFixed(2),
                s.status,
            ]),
        ];
        const csv = rows
            .map((row) =>
                row
                    .map(
                        (v) =>
                            '"' +
                            (/^[=+@\-\t\r\n]/.test(v) ? "'" + v : v).replaceAll(
                                '"',
                                '""',
                            ) +
                            '"',
                    )
                    .join(','),
            )
            .join('\r\n');
        const url = URL.createObjectURL(
                new Blob([csv], { type: 'text/csv;charset=utf-8' }),
            ),
            link = document.createElement('a');
        link.href = url;
        link.download = 'sales.csv';
        link.click();
        URL.revokeObjectURL(url);
    }
    return (
        <main className="space-y-4 p-4 md:p-6">
            <Head title="Sales Transactions" />
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2 text-xs font-medium text-primary">
                        COMMERCE / SALES{' '}
                    </div>
                    <h1 className="mt-2 text-2xl font-semibold tracking-tight">
                        Sales Transactions
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {manager
                            ? 'Review recorded sales.'
                            : 'Review sales recorded by your signed-in account.'}
                    </p>
                </div>
                <Button variant="outline" asChild>
                    <Link href="/dashboard">
                        <ArrowLeft size={16} />
                        Dashboard
                    </Link>
                </Button>
            </header>
            {loaded.error && (
                <p role="alert" className="text-destructive">
                    Browser sales storage is unavailable.
                </p>
            )}
            <KpiGrid
                metrics={[
                    {
                        label: 'Total transactions',
                        value: filtered.length,
                        detail: 'Matching records',
                        icon: Receipt,
                        tone: 'info',
                    },
                    {
                        label: 'Sales revenue',
                        value: saleMoney(
                            completed.reduce((n, s) => n + s.totalCents, 0),
                        ),
                        detail: 'Completed sales before refunds',
                        icon: Wallet,
                        tone: 'positive',
                    },
                    {
                        label: 'Completed sales',
                        value: completed.length,
                        detail: 'Recorded sales',
                        icon: CircleCheck,
                        tone: 'positive',
                    },
                    {
                        label: 'Voided sales',
                        value: filtered.filter((s) => s.status === 'Voided')
                            .length,
                        detail: 'Excluded from revenue',
                        icon: CircleX,
                        tone: 'danger',
                    },
                ]}
            />
            <section className="overflow-hidden rounded-xl border bg-card">
                <div className="border-b p-3">
                    <TableToolbar
                        search={search}
                        onSearch={(v) => {
                            setSearch(v);
                            setPage(1);
                        }}
                        searchPlaceholder="Search sale or payment reference, customer..."
                        filters={filters}
                        defaults={defaults}
                        onFilter={(v) => {
                            setFilters(v);
                            setPage(1);
                        }}
                        validate={(v) =>
                            v.from && v.to && v.from > v.to
                                ? 'Start date must precede end date.'
                                : ''
                        }
                        fields={[
                            { name: 'from', label: 'From', type: 'date' },
                            { name: 'to', label: 'To', type: 'date' },
                            ...(
                                [
                                    'status',
                                    'method',
                                    'pricing',
                                    'branch',
                                    'cashier',
                                ] as const
                            ).map((k) => ({
                                name: k,
                                label:
                                    k === 'method'
                                        ? 'Payment method'
                                        : k === 'pricing'
                                          ? 'Pricing mode'
                                          : k[0].toUpperCase() + k.slice(1),
                                type: 'select' as const,
                                options: options([
                                    ...new Set(
                                        records.map(
                                            (s) => s[k] ?? 'Unavailable',
                                        ),
                                    ),
                                ]),
                            })),
                        ]}
                        sort={sort}
                        defaultSort="newest"
                        onSort={(v) => {
                            setSort(v);
                            setPage(1);
                        }}
                        sortOptions={[
                            { value: 'newest', label: 'Newest first' },
                            { value: 'oldest', label: 'Oldest first' },
                            { value: 'highest', label: 'Highest amount' },
                            { value: 'lowest', label: 'Lowest amount' },
                            { value: 'reference', label: 'Reference' },
                        ]}
                        actions={
                            manager ? (
                                <Button variant="outline" onClick={exportCsv}>
                                    <Download size={15} />
                                    Export
                                </Button>
                            ) : undefined
                        }
                    />
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[1100px] text-left text-sm">
                        <thead className="bg-muted/40 text-xs text-muted-foreground">
                            <tr>
                                {[
                                    'Reference',
                                    'Date / time',
                                    'Cashier',
                                    'Branch',
                                    'Customer',
                                    'Payment',
                                    'Pricing',
                                    'Total',
                                    'Status',
                                    'Action',
                                ].map((h) => (
                                    <th
                                        key={h}
                                        scope="col"
                                        className="px-3 py-3 font-medium"
                                    >
                                        {h}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {filtered
                                .slice((current - 1) * size, current * size)
                                .map((s) => (
                                    <tr key={s.id} className="border-t">
                                        <td className="max-w-48 px-3 py-3 font-medium break-all">
                                            {s.id}
                                        </td>
                                        <td className="px-3 py-3">{date(s)}</td>
                                        <td className="px-3 py-3">
                                            {s.cashier ?? '—'}
                                        </td>
                                        <td className="px-3 py-3">
                                            {s.branch ?? '—'}
                                        </td>
                                        <td className="px-3 py-3">
                                            {s.customer}
                                        </td>
                                        <td className="px-3 py-3">
                                            {s.method}
                                        </td>
                                        <td className="px-3 py-3">
                                            {s.pricing ?? '—'}
                                        </td>
                                        <td className="px-3 py-3 whitespace-nowrap tabular-nums">
                                            {saleMoney(s.totalCents)}
                                        </td>
                                        <td className="px-3 py-3">
                                            {status(s)}
                                        </td>
                                        <td className="px-3 py-3">
                                            <TableRowActions
                                                actions={[
                                                    {
                                                        label: 'View',
                                                        icon: Eye,
                                                        onClick: () =>
                                                            setSelected(s),
                                                    },
                                                ]}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            {!filtered.length && (
                                <tr>
                                    <td
                                        colSpan={10}
                                        className="py-12 text-center text-muted-foreground"
                                    >
                                        No matching sales transactions.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <footer className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground">
                    <span>
                        {filtered.length ? (current - 1) * size + 1 : 0}–
                        {Math.min(current * size, filtered.length)} of{' '}
                        {filtered.length} records
                    </span>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="icon"
                            aria-label="Previous page"
                            disabled={current === 1}
                            onClick={() => setPage(current - 1)}
                        >
                            <ChevronLeft size={16} />
                        </Button>
                        Page {current} of {pages}
                        <Button
                            variant="outline"
                            size="icon"
                            aria-label="Next page"
                            disabled={current === pages}
                            onClick={() => setPage(current + 1)}
                        >
                            <ChevronRight size={16} />
                        </Button>
                    </div>
                </footer>
            </section>
            {selected && (
                <DetailsDialog
                    open
                    onClose={() => setSelected(null)}
                    title="Transaction details"
                    description={selected.id}
                    icon={Receipt}
                >
                    <DetailsSection
                        title="Transaction information"
                        icon={Receipt}
                    >
                        <DetailsGrid
                            fields={[
                                ['Date / time', date(selected)],
                                ['Status', status(selected)],
                                ['Cashier', selected.cashier ?? '—'],
                                ['Branch', selected.branch ?? '—'],
                                ['Register', selected.registerCode ?? '—'],
                                [
                                    'Shift',
                                    selected.sessionId === undefined
                                        ? '—'
                                        : 'SHIFT-' +
                                          String(selected.sessionId).padStart(
                                              3,
                                              '0',
                                          ),
                                ],
                                ['Customer', selected.customer],
                                ['Customer ID', selected.customerId ?? '—'],
                                ['Customer type', selected.customerType ?? '—'],
                                ['Pricing', selected.pricing ?? '—'],
                            ]}
                        />
                    </DetailsSection>
                    <DetailsSection title="Purchased items" icon={Package}>
                        {selected.lines ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="text-xs text-muted-foreground">
                                        <tr>
                                            {[
                                                'Product',
                                                'Qty',
                                                'Unit price',
                                                'Discount',
                                                'Net',
                                            ].map((h) => (
                                                <th key={h} className="p-2">
                                                    {h}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {selected.lines.map((l) => (
                                            <tr
                                                key={l.sku}
                                                className="border-t"
                                            >
                                                <td className="p-2">
                                                    <div className="flex items-center gap-2">
                                                        <ProductPhoto
                                                            sku={l.sku}
                                                            name={l.name}
                                                            className="size-9"
                                                        />
                                                        <div>
                                                            {l.name}
                                                            <p className="text-xs text-muted-foreground">
                                                                {l.sku}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td>{l.quantity}</td>
                                                <td>
                                                    {saleMoney(l.unitCents)}
                                                </td>
                                                <td>
                                                    {saleMoney(l.discountCents)}
                                                </td>
                                                <td>{saleMoney(l.netCents)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                Item details are unavailable for this
                                transaction.
                            </p>
                        )}
                    </DetailsSection>
                    <DetailsSection title="Payment information" icon={Wallet}>
                        <DetailsGrid
                            fields={[
                                ['Method', selected.method],
                                [
                                    'Payment reference',
                                    selected.paymentReference ?? '—',
                                ],
                                [
                                    'Simulated verification',
                                    selected.paymentVerifiedAt
                                        ? new Date(
                                              selected.paymentVerifiedAt,
                                          ).toLocaleString('en-PH')
                                        : '—',
                                ],
                                ['Subtotal', saleMoney(selected.subtotalCents)],
                                ['Discount', saleMoney(selected.discountCents)],
                                [
                                    'Cash received',
                                    saleMoney(selected.receivedCents),
                                ],
                                ['Change', saleMoney(selected.changeCents)],
                                ['Total', saleMoney(selected.totalCents)],
                                [
                                    'Completed refunds',
                                    saleMoney(
                                        refunds
                                            .filter(
                                                (r) =>
                                                    r.saleId === selected.id &&
                                                    r.status === 'Completed',
                                            )
                                            .reduce(
                                                (n, r) => n + r.totalCents,
                                                0,
                                            ),
                                    ),
                                ],
                            ]}
                        />
                    </DetailsSection>
                </DetailsDialog>
            )}
            <p className="text-xs text-muted-foreground">
                Sales and stock changes on this page are stored in this browser
                session.
            </p>
        </main>
    );
}
Sales.layout = {
    breadcrumbs: [{ title: 'Sales Transactions', href: '/sales' }],
};
