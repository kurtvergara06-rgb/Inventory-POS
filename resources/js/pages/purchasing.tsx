import TableRowActions from '@/components/table-row-actions';
import { Head, Link } from '@inertiajs/react';
import { useRef, useState } from 'react';
import {
    ClipboardList,
    ShoppingBag,
    PackageCheck,
    Clock,
    CircleCheck,
    Boxes,
    Plus,
    Eye,
    Download,
    Pencil,
    ChevronLeft,
    ChevronRight,
    ArrowLeft,
    Check,
    Undo2,
    XCircle,
} from 'lucide-react';
import KpiGrid from '@/components/kpi-grid';
import TableToolbar from '@/components/table-toolbar';
import type { ToolbarField } from '@/components/table-toolbar';
import DetailsDialog, {
    DetailsGrid,
    DetailsSection,
    DetailsStatus,
} from '@/components/details-dialog';
import ConfirmationDialog from '@/components/confirmation-dialog';
import { useFieldValidation } from '@/components/field-validation';
import ProductPhoto from '@/components/product-photo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/components/ui/dialog';
import { usePurchasingWorkspace } from '@/hooks/use-purchasing-workspace';
import {
    activeSuppliers,
    dateNow,
    total,
    accepted,
    remaining,
    orderStatus,
    openOrder,
    nextId,
    covered,
} from '@/lib/purchasing-demo';
import type { Data, Request, Order, Receipt } from '@/lib/purchasing-demo';
import { useWorkspacePreview } from '@/lib/workspace-preview';

type Mode = 'requests' | 'orders' | 'receiving';
type Action =
    | { kind: 'request'; id?: string; sku?: string }
    | { kind: 'review'; id: string }
    | { kind: 'order'; id?: string }
    | { kind: 'approve'; id: string }
    | { kind: 'receive'; id?: string };
type Row = {
    id: string;
    reference: string;
    warehouse: string;
    date: string;
    status: string;
    summary: string;
    amount: number;
    source: Request | Order | Receipt;
};
const config = {
    requests: {
        title: 'Purchase Requests',
        description: 'Request and review inventory replenishment.',
        icon: ClipboardList,
    },
    orders: {
        title: 'Purchase Orders',
        description: 'Prepare supplier orders from approved requests.',
        icon: ShoppingBag,
    },
    receiving: {
        title: 'Receiving',
        description: 'Receive and inspect approved supplier deliveries.',
        icon: PackageCheck,
    },
};
const cash = (n: number) =>
    new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(n);
const tone = (s: string) =>
    ['Completed', 'Approved'].includes(s)
        ? 'positive'
        : s === 'Rejected'
          ? 'danger'
          : ['Converted to PO', 'Awaiting delivery'].includes(s)
            ? 'info'
            : 'warning';
const defaults = { warehouse: 'all', status: 'all', from: '', to: '' };
const control = 'h-9 w-full rounded-md border bg-background px-2 text-sm';
const options = (v: string[], label: string) => [
    { value: 'all', label },
    ...v.map((value) => ({ value, label: value })),
];
export default function Purchasing({ mode }: { mode: Mode }) {
    const { role, canAccess } = useWorkspacePreview();
    const path =
        mode === 'requests'
            ? '/purchase-requests'
            : mode === 'orders'
              ? '/purchase-orders'
              : '/receiving';
    return canAccess(path) ? (
        <Workspace
            key={mode + role}
            mode={mode}
            officer={role === 'Inventory Officer'}
            manager={role === 'Manager'}
        />
    ) : (
        <main className="p-6">
            <Head title={config[mode].title} />
            <p>
                Your assigned role does not have access to this purchasing page.
            </p>
            <Link href="/dashboard">Dashboard</Link>
        </main>
    );
}
function Workspace({
    mode,
    officer,
    manager,
}: {
    mode: Mode;
    officer: boolean;
    manager: boolean;
}) {
    const {
        load,
        product,
        activeWarehouseNames,
        save: savePurchasing,
    } = usePurchasingWorkspace();
    const [data, setData] = useState(load),
        [search, setSearch] = useState(''),
        [filters, setFilters] = useState<Record<string, string>>(defaults),
        [sort, setSort] = useState('newest'),
        [page, setPage] = useState(1),
        [selected, setSelected] = useState<Row | null>(null),
        [notice, setNotice] = useState('');
    const [receivingTab, setReceivingTab] = useState<'pending' | 'history'>(
        'pending',
    );
    const pendingDelivery = mode === 'receiving' && receivingTab === 'pending';
    const open = data.orders.filter((o) => openOrder(data, o));
    const [action, setAction] = useState<Action | null>(() => {
        if (mode !== 'requests' || !officer || typeof window === 'undefined')
            return null;
        const sku = new URLSearchParams(window.location.search).get('sku');
        return sku && product(sku) ? { kind: 'request', sku } : null;
    });
    const cfg = config[mode],
        rows: Row[] =
            mode === 'requests'
                ? data.requests.map((p) => ({
                      id: p.id,
                      reference: p.reason,
                      warehouse: p.warehouse,
                      date: p.date,
                      status: p.status,
                      summary: p.lines
                          .map((l) => product(l.sku)?.name ?? l.sku)
                          .join(', '),
                      amount: p.lines.reduce((n, l) => n + l.qty, 0),
                      source: p,
                  }))
                : mode === 'orders'
                  ? data.orders.map((o) => ({
                        id: o.id,
                        reference: o.pr,
                        warehouse: o.warehouse,
                        date: o.date,
                        status: orderStatus(data, o),
                        summary: o.supplier,
                        amount: total(o),
                        source: o,
                    }))
                  : pendingDelivery
                    ? open.map((o) => ({
                          id: o.id,
                          reference: o.pr,
                          warehouse: o.warehouse,
                          date: o.date,
                          status: orderStatus(data, o),
                          summary: o.supplier,
                          amount: o.lines.reduce(
                              (n, l) =>
                                  n + Math.max(0, remaining(data, o, l.sku)),
                              0,
                          ),
                          source: o,
                      }))
                    : data.receipts.map((r) => {
                          const o = data.orders.find((o) => o.id === r.po);
                          return {
                              id: r.id,
                              reference: r.po,
                              warehouse: o?.warehouse ?? '—',
                              date: r.date,
                              status: 'Completed',
                              summary: o?.supplier ?? '—',
                              amount: accepted(r),
                              source: r,
                          };
                      });
    const fields: ToolbarField[] = [
        {
            name: 'warehouse',
            label: 'Warehouse',
            type: 'select',
            options: options(
                [
                    ...new Set([
                        ...activeWarehouseNames(),
                        ...rows.map((r) => r.warehouse),
                    ]),
                ],
                'All warehouses',
            ),
        },
        {
            name: 'status',
            label: 'Status',
            type: 'select',
            options: options(
                [...new Set(rows.map((r) => r.status))],
                'All statuses',
            ),
        },
        { name: 'from', label: 'Date from', type: 'date' },
        { name: 'to', label: 'Date to', type: 'date' },
    ];
    const filtered = rows
        .filter(
            (r) =>
                [r.id, r.reference, r.summary, r.warehouse]
                    .join(' ')
                    .toLowerCase()
                    .includes(search.trim().toLowerCase()) &&
                (filters.warehouse === 'all' ||
                    r.warehouse === filters.warehouse) &&
                (filters.status === 'all' || r.status === filters.status) &&
                (!filters.from || r.date >= filters.from) &&
                (!filters.to || r.date <= filters.to),
        )
        .sort((a, b) =>
            sort === 'oldest'
                ? a.date.localeCompare(b.date) || a.id.localeCompare(b.id)
                : sort === 'reference'
                  ? a.id.localeCompare(b.id)
                  : b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
        );
    const pages = Math.max(1, Math.ceil(filtered.length / 10)),
        current = Math.min(page, pages);
    const pending = rows.filter((r) => r.status === 'Pending approval').length;
    async function save(next: Data) {
        if (!action) return false;
        try {
            const saved = await savePurchasing(action, next);
            setData(saved);
            setAction(null);
            setNotice('');
            return true;
        } catch (error) {
            setNotice(
                error instanceof Error
                    ? error.message
                    : 'Unable to save purchasing changes.',
            );
            return false;
        }
    }
    function exportRows() {
        const cell = (v: unknown) =>
            '"' +
            String(v)
                .replace(/^[=+@-]/, "'$&")
                .replace(/"/g, '""') +
            '"';
        const csv = [
            [
                'Reference',
                'Related reference',
                'Description',
                'Warehouse',
                'Date',
                'Quantity / amount',
                'Status',
            ],
            ...filtered.map((r) => [
                r.id,
                r.reference,
                r.summary,
                r.warehouse,
                r.date,
                r.amount,
                r.status,
            ]),
        ]
            .map((r) => r.map(cell).join(','))
            .join('\n');
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        const a = document.createElement('a');
        a.href = url;
        a.download =
            (mode === 'receiving' ? 'receiving-' + receivingTab : mode) +
            '.csv';
        a.click();
        URL.revokeObjectURL(url);
    }
    function rowAction(r: Row): Action | null {
        if (pendingDelivery && officer) return { kind: 'receive', id: r.id };
        if (mode === 'requests') {
            if (officer && r.status === 'Returned')
                return { kind: 'request', id: r.id };
            if (manager && r.status === 'Pending approval')
                return { kind: 'review', id: r.id };
            if (manager && r.status === 'Approved')
                return { kind: 'order', id: r.id };
        }
        if (mode === 'orders' && manager && r.status === 'Pending approval')
            return { kind: 'approve', id: r.id };
        return null;
    }
    return (
        <>
            <Head title={cfg.title} />
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <div className="mb-1 flex items-center gap-2">
                            <span className="text-xs font-semibold tracking-wide text-primary uppercase">
                                Purchasing
                            </span>
                        </div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {cfg.title}
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {cfg.description}
                        </p>
                    </div>
                    {mode === 'requests' && officer ? (
                        <Button onClick={() => setAction({ kind: 'request' })}>
                            <Plus size={16} />
                            New request
                        </Button>
                    ) : mode === 'orders' && manager ? (
                        <Button onClick={() => setAction({ kind: 'order' })}>
                            <Plus size={16} />
                            Create purchase order
                        </Button>
                    ) : (
                        <Button variant="outline" asChild>
                            <Link href="/dashboard">
                                <ArrowLeft aria-hidden="true" />
                                Dashboard
                            </Link>
                        </Button>
                    )}
                </header>
                <KpiGrid
                    metrics={
                        mode === 'receiving'
                            ? [
                                  {
                                      label: 'Pending deliveries',
                                      value: open.length,
                                      detail: 'Approved orders with outstanding units',
                                      icon: Clock,
                                      tone: 'warning',
                                  },
                                  {
                                      label: 'Completed receipts',
                                      value: data.receipts.length,
                                      detail: 'Recorded delivery receipts',
                                      icon: CircleCheck,
                                      tone: 'structure',
                                  },
                                  {
                                      label: 'Outstanding units',
                                      value: open.reduce(
                                          (n, o) =>
                                              n +
                                              o.lines.reduce(
                                                  (q, l) =>
                                                      q +
                                                      Math.max(
                                                          0,
                                                          remaining(
                                                              data,
                                                              o,
                                                              l.sku,
                                                          ),
                                                      ),
                                                  0,
                                              ),
                                          0,
                                      ),
                                      detail: 'Units still to be received',
                                      icon: PackageCheck,
                                      tone: 'info',
                                  },
                                  {
                                      label: 'Accepted units',
                                      value: data.receipts.reduce(
                                          (n, r) => n + accepted(r),
                                          0,
                                      ),
                                      detail: 'Accepted receipt units',
                                      icon: Boxes,
                                      tone: 'positive',
                                  },
                              ]
                            : [
                                  {
                                      label:
                                          mode === 'requests'
                                              ? 'Total requests'
                                              : mode === 'orders'
                                                ? 'Total orders'
                                                : 'Total receipts',
                                      value: rows.length,
                                      detail: 'Workspace records',
                                      icon: cfg.icon,
                                      tone: 'info',
                                  },
                                  {
                                      label:
                                          mode === 'requests'
                                              ? 'Pending approval'
                                              : 'Awaiting delivery',
                                      value:
                                          mode === 'requests'
                                              ? pending
                                              : mode === 'orders'
                                                ? rows.filter(
                                                      (r) =>
                                                          r.status ===
                                                          'Awaiting delivery',
                                                  ).length
                                                : open.length,
                                      detail: 'Awaiting action',
                                      icon: Clock,
                                      tone: 'warning',
                                  },
                                  {
                                      label:
                                          mode === 'requests'
                                              ? 'Approved requests'
                                              : mode === 'orders'
                                                ? 'Open orders'
                                                : 'Accepted units',
                                      value:
                                          mode === 'requests'
                                              ? rows.filter(
                                                    (r) =>
                                                        r.status === 'Approved',
                                                ).length
                                              : mode === 'orders'
                                                ? open.length
                                                : rows.reduce(
                                                      (n, r) => n + r.amount,
                                                      0,
                                                  ),
                                      detail: 'Purchasing workflow',
                                      icon: Boxes,
                                      tone: 'positive',
                                  },
                                  {
                                      label:
                                          mode === 'requests'
                                              ? 'Converted to PO'
                                              : mode === 'orders'
                                                ? 'Order value'
                                                : 'Completed receipts',
                                      value:
                                          mode === 'requests'
                                              ? rows.filter(
                                                    (r) =>
                                                        r.status ===
                                                        'Converted to PO',
                                                ).length
                                              : mode === 'orders'
                                                ? cash(
                                                      rows.reduce(
                                                          (n, r) =>
                                                              n + r.amount,
                                                          0,
                                                      ),
                                                  )
                                                : rows.length,
                                      detail: 'Workspace records',
                                      icon: CircleCheck,
                                      tone: 'structure',
                                  },
                              ]
                    }
                />
                {notice && (
                    <p role="status" className="text-sm text-primary">
                        {notice}
                    </p>
                )}
                <section className="rounded-xl border bg-card">
                    {mode === 'receiving' && (
                        <div
                            className="flex flex-wrap gap-1 border-b px-3 pt-2"
                            role="group"
                            aria-label="Receiving view"
                        >
                            {(
                                [
                                    {
                                        value: 'pending',
                                        label: 'Pending deliveries',
                                        count: open.length,
                                    },
                                    {
                                        value: 'history',
                                        label: 'Receiving history',
                                        count: data.receipts.length,
                                    },
                                ] as const
                            ).map((tab) => (
                                <button
                                    type="button"
                                    key={tab.value}
                                    aria-pressed={receivingTab === tab.value}
                                    className={
                                        'flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring ' +
                                        (receivingTab === tab.value
                                            ? 'border-primary text-primary'
                                            : 'border-transparent text-muted-foreground hover:text-foreground')
                                    }
                                    onClick={() => {
                                        setReceivingTab(tab.value);
                                        setFilters({ ...defaults });
                                        setSearch('');
                                        setSort('newest');
                                        setPage(1);
                                    }}
                                >
                                    {tab.label}
                                    <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs tabular-nums">
                                        {tab.count}
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                    <div className="border-b p-3">
                        <TableToolbar
                            search={search}
                            onSearch={(v) => {
                                setSearch(v);
                                setPage(1);
                            }}
                            fields={fields}
                            filters={filters}
                            defaults={defaults}
                            onFilter={(v) => {
                                setFilters(v);
                                setPage(1);
                            }}
                            validate={(v) =>
                                v.from && v.to && v.from > v.to
                                    ? 'Choose a valid date range.'
                                    : ''
                            }
                            sortOptions={[
                                { value: 'newest', label: 'Newest first' },
                                { value: 'oldest', label: 'Oldest first' },
                                {
                                    value: 'reference',
                                    label: 'Reference (A–Z)',
                                },
                            ]}
                            sort={sort}
                            defaultSort="newest"
                            onSort={(v) => {
                                setSort(v);
                                setPage(1);
                            }}
                            actions={
                                <Button
                                    variant="outline"
                                    onClick={exportRows}
                                    disabled={!filtered.length}
                                >
                                    <Download size={15} />
                                    Export
                                </Button>
                            }
                        />
                    </div>
                    <div className="overflow-x-auto">
                        <table
                            className="w-full min-w-[850px] text-left text-sm"
                            aria-label={cfg.title}
                        >
                            <thead className="bg-muted/40 text-xs text-muted-foreground">
                                <tr>
                                    {[
                                        pendingDelivery
                                            ? 'Purchase order'
                                            : 'Reference',
                                        mode === 'requests'
                                            ? 'Products'
                                            : 'Supplier',
                                        mode === 'requests'
                                            ? 'Reason'
                                            : pendingDelivery
                                              ? 'Purchase request'
                                              : 'Related reference',
                                        'Warehouse',
                                        pendingDelivery ? 'Order date' : 'Date',
                                        mode === 'orders'
                                            ? 'Amount'
                                            : pendingDelivery
                                              ? 'Outstanding units'
                                              : mode === 'receiving'
                                                ? 'Accepted units'
                                                : 'Units',
                                        'Status',
                                        'Action',
                                    ].map((h) => (
                                        <th
                                            key={h}
                                            className="px-4 py-3 font-medium"
                                        >
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {filtered
                                    .slice((current - 1) * 10, current * 10)
                                    .map((r) => {
                                        const a = rowAction(r);
                                        return (
                                            <tr
                                                key={r.id}
                                                className="border-t hover:bg-muted/25"
                                            >
                                                <td className="px-4 py-3 font-medium">
                                                    {r.id}
                                                </td>
                                                <td className="px-4 py-3">
                                                    {r.summary}
                                                </td>
                                                <td className="px-4 py-3">
                                                    {r.reference}
                                                </td>
                                                <td className="px-4 py-3">
                                                    {r.warehouse}
                                                </td>
                                                <td className="px-4 py-3">
                                                    {r.date}
                                                </td>
                                                <td className="px-4 py-3 tabular-nums">
                                                    {mode === 'orders'
                                                        ? cash(r.amount)
                                                        : r.amount}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <DetailsStatus
                                                        tone={tone(r.status)}
                                                    >
                                                        {r.status}
                                                    </DetailsStatus>
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <TableRowActions
                                                        actions={
                                                            a
                                                                ? [
                                                                      {
                                                                          label:
                                                                              a.kind ===
                                                                              'receive'
                                                                                  ? 'Receive'
                                                                                  : a.kind ===
                                                                                      'review'
                                                                                    ? 'Review'
                                                                                    : a.kind ===
                                                                                        'order'
                                                                                      ? 'Create PO'
                                                                                      : a.kind ===
                                                                                          'approve'
                                                                                        ? 'Review'
                                                                                        : 'Edit',
                                                                          icon:
                                                                              a.kind ===
                                                                              'receive'
                                                                                  ? PackageCheck
                                                                                  : a.kind ===
                                                                                          'review' ||
                                                                                      a.kind ===
                                                                                          'approve'
                                                                                    ? ClipboardList
                                                                                    : a.kind ===
                                                                                        'order'
                                                                                      ? ShoppingBag
                                                                                      : Pencil,
                                                                          onClick:
                                                                              () =>
                                                                                  setAction(
                                                                                      a,
                                                                                  ),
                                                                      },
                                                                  ]
                                                                : [
                                                                      {
                                                                          label: 'View',
                                                                          icon: Eye,
                                                                          description:
                                                                              'View ' +
                                                                              r.id,
                                                                          onClick:
                                                                              () =>
                                                                                  setSelected(
                                                                                      r,
                                                                                  ),
                                                                      },
                                                                  ]
                                                        }
                                                    />
                                                </td>
                                            </tr>
                                        );
                                    })}
                                {!filtered.length && (
                                    <tr>
                                        <td
                                            colSpan={8}
                                            className="p-12 text-center text-muted-foreground"
                                        >
                                            No matching records.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    <footer className="flex items-center justify-between border-t p-3 text-xs text-muted-foreground">
                        <span>{filtered.length} records</span>
                        <div className="flex items-center gap-2">
                            <Button
                                size="icon"
                                variant="ghost"
                                disabled={current === 1}
                                onClick={() => setPage(current - 1)}
                                aria-label="Previous page"
                            >
                                <ChevronLeft size={15} />
                            </Button>
                            Page {current} of {pages}
                            <Button
                                size="icon"
                                variant="ghost"
                                disabled={current === pages}
                                onClick={() => setPage(current + 1)}
                                aria-label="Next page"
                            >
                                <ChevronRight size={15} />
                            </Button>
                        </div>
                    </footer>
                </section>
                <p className="text-xs text-muted-foreground">
                    Purchasing records and stock updates are saved in this
                    database.
                </p>
                {selected && (
                    <DetailsDialog
                        open
                        onClose={() => setSelected(null)}
                        title={
                            mode === 'requests'
                                ? 'Purchase request details'
                                : 'approved' in selected.source
                                  ? 'Purchase order details'
                                  : 'Receiving details'
                        }
                        description={selected.id + ' · ' + selected.date + ''}
                        icon={cfg.icon}
                    >
                        {'review' in selected.source ? (
                            <>
                                <PurchaseRequestSummary
                                    request={selected.source}
                                    data={data}
                                />
                                <PurchaseOrderItems
                                    lines={selected.source.lines}
                                />
                                <DetailsSection
                                    title="Review information"
                                    icon={ClipboardList}
                                >
                                    <DetailsGrid
                                        fields={[
                                            [
                                                'Review remarks',
                                                selected.source.review || '—',
                                            ],
                                        ]}
                                    />
                                </DetailsSection>
                            </>
                        ) : 'approved' in selected.source ? (
                            <>
                                <PurchaseOrderSummary
                                    order={selected.source}
                                    data={data}
                                />
                                <PurchaseOrderItems
                                    lines={selected.source.lines}
                                />
                                <DeliveryHistory
                                    data={data}
                                    order={selected.source}
                                />
                            </>
                        ) : (
                            <>
                                <DetailsSection
                                    title="Receipt information"
                                    icon={PackageCheck}
                                >
                                    <DetailsGrid
                                        fields={[
                                            [
                                                'Purchase order',
                                                selected.source.po,
                                            ],
                                            ['Supplier', selected.summary],
                                            ['Warehouse', selected.warehouse],
                                            [
                                                'Delivery reference',
                                                selected.source.reference,
                                            ],
                                            [
                                                'Status',
                                                <DetailsStatus tone="positive">
                                                    Completed
                                                </DetailsStatus>,
                                            ],
                                            [
                                                'Remarks',
                                                selected.source.remarks || '—',
                                            ],
                                        ]}
                                    />
                                </DetailsSection>
                                <DetailsSection
                                    title="Received products"
                                    icon={Boxes}
                                >
                                    {selected.source.lines.map((l) => (
                                        <div
                                            key={l.sku}
                                            className="flex items-center gap-3 border-b py-2 last:border-0"
                                        >
                                            <ProductPhoto
                                                sku={l.sku}
                                                name={
                                                    product(l.sku)?.name ??
                                                    l.sku
                                                }
                                                className="size-10 border"
                                            />
                                            <div className="flex-1 text-sm">
                                                {product(l.sku)?.name ?? l.sku}
                                                <p className="text-xs text-muted-foreground">
                                                    {l.sku}
                                                    {l.batch
                                                        ? ' · Batch ' + l.batch
                                                        : ''}
                                                    {l.expiry
                                                        ? ' · Exp ' + l.expiry
                                                        : ''}
                                                </p>
                                            </div>
                                            <span className="text-right text-xs">
                                                Delivered {l.delivered} ·
                                                Rejected {l.rejected} · Accepted{' '}
                                                {l.delivered - l.rejected}
                                            </span>
                                        </div>
                                    ))}
                                </DetailsSection>
                            </>
                        )}
                    </DetailsDialog>
                )}
                {action && (
                    <Editor
                        key={
                            action.kind +
                            ('id' in action ? (action.id ?? '') : '')
                        }
                        action={action}
                        data={data}
                        onClose={() => setAction(null)}
                        onSave={save}
                    />
                )}
            </main>
        </>
    );
}
function Editor({
    action,
    data,
    onClose,
    onSave,
}: {
    action: Action;
    data: Data;
    onClose: () => void;
    onSave: (d: Data) => Promise<boolean>;
}) {
    const { activeWarehouseNames, product, loadCatalog, loadWarehouseCatalog } =
        usePurchasingWorkspace();
    const warehouses = activeWarehouseNames();
    const existing =
        action.kind === 'request'
            ? data.requests.find((p) => p.id === action.id)
            : undefined;
    const [choice, setChoice] = useState(
        'id' in action ? (action.id ?? '') : '',
    );
    const [warehouse, setWarehouse] = useState(
        existing?.warehouse ??
            (action.kind === 'request' && action.sku
                ? warehouses[0]
                : undefined) ??
            warehouses[0] ??
            '',
    );
    const [lines, setLines] = useState(
        existing?.lines.map((l) => ({ sku: l.sku, qty: String(l.qty) })) ?? [
            {
                sku: action.kind === 'request' ? (action.sku ?? '') : '',
                qty: '',
            },
        ],
    );
    const [reason, setReason] = useState(existing?.reason ?? ''),
        [supplier, setSupplier] = useState(''),
        [date, setDate] = useState(dateNow),
        [reference, setReference] = useState(''),
        [rejectConfirm, setRejectConfirm] = useState(false),
        [costs, setCosts] = useState<Record<string, string>>({}),
        [deliveries, setDeliveries] = useState<
            Record<
                string,
                {
                    delivered: string;
                    rejected: string;
                    batch: string;
                    expiry: string;
                }
            >
        >({}),
        [discard, setDiscard] = useState(false),
        [failure, setFailure] = useState('');
    const [pendingReceipt, setPendingReceipt] = useState<Data | null>(null);
    const reviewHeading = useRef<HTMLHeadingElement>(null);
    const bodyRef = useRef<HTMLDivElement>(null);
    const v = useFieldValidation();
    const pr = data.requests.find((p) => p.id === choice),
        po = data.orders.find((o) => o.id === choice);
    const title = {
        request: 'New purchase request',
        review: 'Review purchase request',
        order: 'Create purchase order',
        approve: 'Review purchase order',
        receive: 'Receive delivery',
    }[action.kind];
    const entry = (sku: string) =>
        deliveries[sku] ?? {
            delivered: '0',
            rejected: '0',
            batch: '',
            expiry: '',
        };
    const updateDelivery = (sku: string, key: string, value: string) =>
        setDeliveries((d) => ({
            ...d,
            [sku]: { ...entry(sku), [key]: value },
        }));
    function submit(
        decision: 'Approved' | 'Returned' | 'Rejected' = 'Approved',
    ) {
        const errors: Record<string, string> = {};
        let next: Data | undefined;
        setFailure('');
        if (action.kind === 'request') {
            if (!reason.trim()) errors.reason = 'Please provide a reason.';
            const seen = new Set<string>();
            const items = lines.map((l, i) => {
                const qty = Number(l.qty);
                if (!product(l.sku) || !warehouses.includes(warehouse))
                    errors['sku' + i] = 'Select a product in this warehouse.';
                else if (
                    seen.has(l.sku) ||
                    covered(data, warehouse, l.sku, existing?.id)
                )
                    errors['sku' + i] =
                        'Product already selected or covered by an open request/order.';
                seen.add(l.sku);
                if (!l.qty.trim() || !Number.isSafeInteger(qty) || qty < 1)
                    errors['qty' + i] = 'Enter a positive whole quantity.';
                return { sku: l.sku, qty };
            });
            const request: Request = {
                id: existing?.id ?? nextId('PR', data.requests),
                warehouse,
                date: dateNow(),
                reason: reason.trim(),
                status: 'Pending approval',
                lines: items,
                review: '',
            };
            next = {
                ...data,
                requests: existing
                    ? data.requests.map((p) =>
                          p.id === existing.id ? request : p,
                      )
                    : [...data.requests, request],
            };
        } else if (action.kind === 'review') {
            if (!pr || pr.status !== 'Pending approval') {
                setFailure('Request is no longer pending.');
                return;
            }
            if (decision !== 'Approved' && !reason.trim())
                errors.reason = 'Provide a review reason.';
            const status = decision;
            next = {
                ...data,
                requests: data.requests.map((p) =>
                    p.id === pr.id
                        ? { ...p, status, review: reason.trim() }
                        : p,
                ),
            };
        } else if (action.kind === 'order') {
            if (
                !pr ||
                pr.status !== 'Approved' ||
                data.orders.some((o) => o.pr === pr.id)
            )
                errors.choice = 'Select an approved purchase request.';
            const chosenSupplier = activeSuppliers(data).find(
                (s) => s.id === supplier,
            );
            if (!chosenSupplier) errors.supplier = 'Select an active supplier.';
            if (pr) {
                const items = pr.lines.map((l) => {
                    const cost = Number(costs[l.sku]);
                    if (
                        !costs[l.sku]?.trim() ||
                        !Number.isFinite(cost) ||
                        cost <= 0 ||
                        Math.abs(cost * 100 - Math.round(cost * 100)) > 0.00001
                    )
                        errors['cost' + l.sku] =
                            'Enter a positive unit cost, up to two decimals.';
                    return { ...l, cost };
                });
                const o: Order = {
                    id: nextId('PO', data.orders),
                    pr: pr.id,
                    supplier: chosenSupplier?.name ?? '',
                    supplierId: chosenSupplier?.id,
                    warehouse: pr.warehouse,
                    date: dateNow(),
                    approved: true,
                    lines: items,
                };
                next = {
                    ...data,
                    orders: [...data.orders, o],
                    requests: data.requests.map((p) =>
                        p.id === pr.id
                            ? { ...p, status: 'Converted to PO' }
                            : p,
                    ),
                };
            }
        } else if (action.kind === 'approve') {
            if (!po || po.approved) {
                setFailure('Order is no longer pending.');
                return;
            }
            next = {
                ...data,
                orders: data.orders.map((o) =>
                    o.id === po.id ? { ...o, approved: true } : o,
                ),
            };
        } else {
            if (!po || !openOrder(data, po))
                errors.choice =
                    'Select an approved order with outstanding quantities.';
            if (!reference.trim())
                errors.reference = 'Please fill out this field.';
            else if (
                data.receipts.some(
                    (r) =>
                        r.reference.toLowerCase() ===
                            reference.trim().toLowerCase() &&
                        data.orders.find((o) => o.id === r.po)?.supplier ===
                            po?.supplier,
                )
            )
                errors.reference =
                    'Delivery reference already recorded for this supplier.';
            if (!date || date > dateNow() || (po && date < po.date))
                errors.date =
                    'Enter a valid receiving date on or after the order date.';
            if (po) {
                const items = po.lines
                    .filter((l) => remaining(data, po, l.sku) > 0)
                    .map((l) => {
                        const e = entry(l.sku),
                            delivered = Number(e.delivered),
                            rejected = Number(e.rejected),
                            p = product(l.sku);
                        if (
                            !e.delivered.trim() ||
                            !Number.isSafeInteger(delivered) ||
                            delivered < 0 ||
                            delivered > remaining(data, po, l.sku)
                        )
                            errors['delivered' + l.sku] =
                                'Enter a whole quantity within the outstanding balance.';
                        if (
                            !e.rejected.trim() ||
                            !Number.isSafeInteger(rejected) ||
                            rejected < 0 ||
                            rejected > delivered
                        )
                            errors['rejected' + l.sku] =
                                'Rejected quantity cannot exceed delivered quantity.';
                        if (
                            delivered > rejected &&
                            p?.batchTracking &&
                            !e.batch.trim()
                        )
                            errors['batch' + l.sku] = 'Enter batch number.';
                        if (
                            delivered > rejected &&
                            p?.expirationTracking &&
                            (!e.expiry || e.expiry < date)
                        )
                            errors['expiry' + l.sku] =
                                'Enter a valid expiration date.';
                        return {
                            sku: l.sku,
                            delivered,
                            rejected,
                            batch: e.batch.trim(),
                            expiry: e.expiry,
                        };
                    })
                    .filter((l) => l.delivered > 0);
                if (!items.length && !Object.keys(errors).length) {
                    setFailure('Enter at least one delivered quantity.');
                    return;
                }
                if (items.some((l) => l.rejected > 0) && !reason.trim())
                    errors.reason = 'Describe rejected items.';
                next = {
                    ...data,
                    receipts: [
                        ...data.receipts,
                        {
                            id: nextId('RCV', data.receipts),
                            po: po.id,
                            date,
                            reference: reference.trim(),
                            remarks: reason.trim(),
                            lines: items,
                        },
                    ],
                };
            }
        }
        if (Object.keys(errors).length) {
            v.fail(errors);
            return;
        }
        if (next) {
            if (decision === 'Rejected') void onSave(next);
            else setPendingReceipt(next);
        }
    }
    return (
        <Dialog
            open
            onOpenChange={(o) => {
                if (!o) {
                    if (action.kind === 'review' && !reason.trim()) onClose();
                    else setDiscard(true);
                }
            }}
        >
            <DialogContent
                className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
                onOpenAutoFocus={(e) => {
                    e.preventDefault();
                    reviewHeading.current?.focus({ preventScroll: true });
                    if (bodyRef.current) bodyRef.current.scrollTop = 0;
                }}
            >
                <DialogHeader className="shrink-0 border-b px-4 py-3 pr-12">
                    <div className="flex items-center gap-3 text-left">
                        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                            {action.kind === 'receive' ? (
                                <PackageCheck size={22} />
                            ) : action.kind === 'approve' ? (
                                <CircleCheck size={22} />
                            ) : action.kind === 'order' ? (
                                <ShoppingBag size={22} />
                            ) : (
                                <ClipboardList size={22} />
                            )}
                        </span>
                        <div>
                            <DialogTitle
                                ref={reviewHeading}
                                tabIndex={-1}
                                className="outline-none"
                            >
                                {title}
                            </DialogTitle>
                            <DialogDescription>
                                {(action.kind === 'review' ||
                                    action.kind === 'order') &&
                                pr
                                    ? pr.id +
                                      ' · ' +
                                      pr.date +
                                      ' · Purchase request'
                                    : action.kind === 'approve' && po
                                      ? po.id +
                                        ' · ' +
                                        po.pr +
                                        ' · Legacy order'
                                      : 'Purchasing records are stored in PostgreSQL.'}
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>
                <div
                    ref={bodyRef}
                    className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4"
                >
                    {action.kind === 'request' && (
                        <>
                            <label className="grid gap-1 text-sm">
                                Warehouse *
                                <select
                                    className={control}
                                    value={warehouse}
                                    onChange={(e) => {
                                        setWarehouse(e.target.value);
                                        setLines([{ sku: '', qty: '' }]);
                                    }}
                                >
                                    {warehouses.map((w) => (
                                        <option key={w}>{w}</option>
                                    ))}
                                </select>
                            </label>
                            <section className="space-y-3 rounded-lg border p-3">
                                <div className="flex justify-between">
                                    <h3 className="text-sm font-semibold">
                                        Requested products
                                    </h3>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            setLines([
                                                ...lines,
                                                { sku: '', qty: '' },
                                            ])
                                        }
                                    >
                                        <Plus size={14} />
                                        Add line
                                    </Button>
                                </div>
                                {lines.map((l, i) => (
                                    <div
                                        key={i}
                                        className="grid gap-2 sm:grid-cols-[1fr_130px_auto]"
                                    >
                                        <label className="grid gap-1 text-xs">
                                            Product *
                                            <select
                                                {...v.props('sku' + i)}
                                                className={control}
                                                value={l.sku}
                                                onChange={(e) =>
                                                    setLines(
                                                        lines.map((x, j) =>
                                                            j === i
                                                                ? {
                                                                      ...x,
                                                                      sku: e
                                                                          .target
                                                                          .value,
                                                                  }
                                                                : x,
                                                        ),
                                                    )
                                                }
                                            >
                                                <option value="">
                                                    Select product
                                                </option>
                                                {loadCatalog()
                                                    .filter(
                                                        (p) =>
                                                            p.active !== false,
                                                    )
                                                    .map((p) => (
                                                        <option
                                                            key={p.sku}
                                                            value={p.sku}
                                                        >
                                                            {p.name} ·{' '}
                                                            {loadWarehouseCatalog().find(
                                                                (row) =>
                                                                    row.sku ===
                                                                        p.sku &&
                                                                    row.warehouse ===
                                                                        warehouse,
                                                            )?.stock ?? 0}{' '}
                                                            available
                                                        </option>
                                                    ))}
                                            </select>
                                            {v.error('sku' + i)}
                                        </label>
                                        <label className="grid gap-1 text-xs">
                                            Quantity *
                                            <Input
                                                {...v.props('qty' + i)}
                                                type="number"
                                                min="1"
                                                value={l.qty}
                                                onChange={(e) =>
                                                    setLines(
                                                        lines.map((x, j) =>
                                                            j === i
                                                                ? {
                                                                      ...x,
                                                                      qty: e
                                                                          .target
                                                                          .value,
                                                                  }
                                                                : x,
                                                        ),
                                                    )
                                                }
                                            />
                                            {v.error('qty' + i)}
                                        </label>
                                        <Button
                                            className="self-end"
                                            variant="ghost"
                                            disabled={lines.length === 1}
                                            onClick={() =>
                                                setLines(
                                                    lines.filter(
                                                        (_, j) => j !== i,
                                                    ),
                                                )
                                            }
                                        >
                                            Remove
                                        </Button>
                                    </div>
                                ))}
                            </section>
                        </>
                    )}
                    {action.kind === 'review' && pr && (
                        <>
                            <DetailsSection
                                title="Request information"
                                icon={ClipboardList}
                            >
                                <DetailsGrid
                                    fields={[
                                        ['Warehouse', pr.warehouse],
                                        [
                                            'Status',
                                            <DetailsStatus tone="warning">
                                                {pr.status}
                                            </DetailsStatus>,
                                        ],
                                        [
                                            'Requesting role',
                                            'Inventory Officer',
                                        ],
                                        ['Reason', pr.reason],
                                    ]}
                                />
                            </DetailsSection>
                            <DetailsSection
                                title={
                                    'Requested products · ' + pr.lines.length
                                }
                                icon={Boxes}
                            >
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[360px] text-left text-sm">
                                        <thead className="text-xs text-muted-foreground">
                                            <tr>
                                                <th
                                                    scope="col"
                                                    className="pb-2 font-medium"
                                                >
                                                    Product
                                                </th>
                                                <th
                                                    scope="col"
                                                    className="pb-2 text-right font-medium"
                                                >
                                                    Available
                                                </th>
                                                <th
                                                    scope="col"
                                                    className="pb-2 text-right font-medium"
                                                >
                                                    Requested
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {pr.lines.map((l) => {
                                                const p = product(l.sku);
                                                const stock =
                                                    loadWarehouseCatalog().find(
                                                        (row) =>
                                                            row.sku === l.sku &&
                                                            row.warehouse ===
                                                                pr.warehouse,
                                                    )?.stock ?? 0;
                                                return (
                                                    <tr
                                                        key={l.sku}
                                                        className="border-t"
                                                    >
                                                        <td className="py-2 pr-3">
                                                            <div className="flex items-center gap-3">
                                                                <ProductPhoto
                                                                    sku={l.sku}
                                                                    name={
                                                                        p?.name ??
                                                                        l.sku
                                                                    }
                                                                    className="size-9 border"
                                                                />
                                                                <div>
                                                                    {p?.name ??
                                                                        l.sku}
                                                                    <p className="text-xs text-muted-foreground">
                                                                        {l.sku}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td
                                                            className={
                                                                'text-right tabular-nums ' +
                                                                (stock === 0
                                                                    ? 'text-red-600 dark:text-red-300'
                                                                    : '')
                                                            }
                                                        >
                                                            {stock ?? '—'}
                                                        </td>
                                                        <td className="text-right font-medium tabular-nums">
                                                            {l.qty}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                                <p className="mt-2 text-xs text-muted-foreground">
                                    Available quantities reflect recorded stock
                                    balances.
                                </p>
                            </DetailsSection>
                        </>
                    )}
                    {action.kind === 'order' && (
                        <>
                            <DetailsSection
                                title="Order information"
                                icon={ClipboardList}
                            >
                                <div className="grid items-start gap-3 sm:grid-cols-2">
                                    {action.id && pr ? (
                                        <div>
                                            <p className="text-xs text-muted-foreground">
                                                Approved request
                                            </p>
                                            <p className="mt-1 text-sm font-medium">
                                                {pr.id}
                                            </p>
                                        </div>
                                    ) : (
                                        <label className="grid gap-1 text-sm">
                                            Approved request *
                                            <select
                                                {...v.props('choice')}
                                                className={control}
                                                value={choice}
                                                onChange={(e) => {
                                                    setChoice(e.target.value);
                                                    setCosts({});
                                                }}
                                            >
                                                <option value="">
                                                    Select request
                                                </option>
                                                {data.requests
                                                    .filter(
                                                        (p) =>
                                                            p.status ===
                                                                'Approved' &&
                                                            !data.orders.some(
                                                                (o) =>
                                                                    o.pr ===
                                                                    p.id,
                                                            ),
                                                    )
                                                    .map((p) => (
                                                        <option
                                                            key={p.id}
                                                            value={p.id}
                                                        >
                                                            {p.id} ·{' '}
                                                            {p.warehouse}
                                                        </option>
                                                    ))}
                                            </select>
                                            {v.error('choice')}
                                        </label>
                                    )}
                                    <label className="grid gap-1 text-sm">
                                        Supplier *
                                        <select
                                            {...v.props('supplier')}
                                            className={control}
                                            value={supplier}
                                            onChange={(e) =>
                                                setSupplier(e.target.value)
                                            }
                                        >
                                            <option value="">
                                                Select supplier
                                            </option>
                                            {activeSuppliers(data).map((s) => (
                                                <option key={s.id} value={s.id}>
                                                    {s.name}
                                                </option>
                                            ))}
                                        </select>
                                        {v.error('supplier')}
                                    </label>
                                </div>
                                {pr && (
                                    <div className="mt-3 border-t pt-3">
                                        <DetailsGrid
                                            fields={[
                                                ['Warehouse', pr.warehouse],
                                                [
                                                    'Status',
                                                    <DetailsStatus
                                                        tone={tone(pr.status)}
                                                    >
                                                        {pr.status}
                                                    </DetailsStatus>,
                                                ],
                                                ['Reason', pr.reason],
                                                [
                                                    'Review remarks',
                                                    pr.review || '—',
                                                ],
                                            ]}
                                        />
                                    </div>
                                )}
                            </DetailsSection>
                            <PurchaseOrderItems
                                lines={pr?.lines ?? []}
                                renderCost={(l) => (
                                    <>
                                        <Input
                                            {...v.props('cost' + l.sku)}
                                            aria-label={
                                                'Unit cost for ' + l.sku
                                            }
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            value={costs[l.sku] ?? ''}
                                            onChange={(e) =>
                                                setCosts((c) => ({
                                                    ...c,
                                                    [l.sku]: e.target.value,
                                                }))
                                            }
                                        />
                                        {v.error('cost' + l.sku)}
                                    </>
                                )}
                                draftCosts={costs}
                            />
                            <p className="text-xs text-muted-foreground">
                                Creating this order makes it available for
                                receiving in PostgreSQL.
                            </p>
                        </>
                    )}
                    {action.kind === 'approve' && po && (
                        <>
                            <PurchaseOrderSummary order={po} data={data} />
                            <PurchaseOrderItems lines={po.lines} />
                            <p className="text-xs text-muted-foreground">
                                This legacy pending order requires one-time
                                authorization before receiving.
                            </p>
                        </>
                    )}
                    {action.kind === 'receive' && (
                        <>
                            {!action.id && (
                                <label className="grid gap-1 text-sm">
                                    Approved purchase order *
                                    <select
                                        {...v.props('choice')}
                                        className={control}
                                        value={choice}
                                        onChange={(e) => {
                                            setChoice(e.target.value);
                                            setDeliveries({});
                                        }}
                                    >
                                        <option value="">Select order</option>
                                        {data.orders
                                            .filter((o) => openOrder(data, o))
                                            .map((o) => (
                                                <option key={o.id} value={o.id}>
                                                    {o.id} · {o.supplier}
                                                </option>
                                            ))}
                                    </select>
                                    {v.error('choice')}
                                </label>
                            )}
                            {po && (
                                <DetailsSection
                                    title="Order information"
                                    icon={ShoppingBag}
                                >
                                    <DetailsGrid
                                        fields={[
                                            ['Supplier', po.supplier],
                                            ['Warehouse', po.warehouse],
                                            ['Purchase order', po.id],
                                            ['Status', orderStatus(data, po)],
                                        ]}
                                    />
                                </DetailsSection>
                            )}
                            <div className="grid gap-3 sm:grid-cols-2">
                                <label className="grid gap-1 text-sm">
                                    Delivery receipt number *
                                    <Input
                                        {...v.props('reference')}
                                        value={reference}
                                        onChange={(e) =>
                                            setReference(e.target.value)
                                        }
                                    />
                                    {v.error('reference')}
                                </label>
                                <label className="grid gap-1 text-sm">
                                    Receiving date *
                                    <Input
                                        {...v.props('date')}
                                        type="date"
                                        value={date}
                                        onChange={(e) =>
                                            setDate(e.target.value)
                                        }
                                    />
                                    {v.error('date')}
                                </label>
                            </div>
                            {po?.lines
                                .filter((l) => remaining(data, po, l.sku) > 0)
                                .map((l) => (
                                    <section
                                        key={l.sku}
                                        className="space-y-3 rounded-lg border p-3"
                                    >
                                        <div className="flex items-center gap-3">
                                            <ProductPhoto
                                                sku={l.sku}
                                                name={
                                                    product(l.sku)?.name ??
                                                    l.sku
                                                }
                                                className="size-10 border"
                                            />
                                            <div>
                                                <p className="text-sm font-semibold">
                                                    {product(l.sku)?.name ??
                                                        l.sku}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {l.sku} ·{' '}
                                                    {remaining(data, po, l.sku)}{' '}
                                                    outstanding
                                                </p>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            {(
                                                [
                                                    'delivered',
                                                    'rejected',
                                                ] as const
                                            ).map((k) => (
                                                <label
                                                    key={k}
                                                    className="grid gap-1 text-xs capitalize"
                                                >
                                                    {k}
                                                    <Input
                                                        {...v.props(k + l.sku)}
                                                        type="number"
                                                        min="0"
                                                        value={entry(l.sku)[k]}
                                                        onChange={(e) =>
                                                            updateDelivery(
                                                                l.sku,
                                                                k,
                                                                e.target.value,
                                                            )
                                                        }
                                                    />
                                                    {v.error(k + l.sku)}
                                                </label>
                                            ))}
                                        </div>
                                        {product(l.sku)?.batchTracking && (
                                            <label className="grid gap-1 text-xs">
                                                Batch number
                                                <Input
                                                    {...v.props(
                                                        'batch' + l.sku,
                                                    )}
                                                    value={entry(l.sku).batch}
                                                    onChange={(e) =>
                                                        updateDelivery(
                                                            l.sku,
                                                            'batch',
                                                            e.target.value,
                                                        )
                                                    }
                                                />
                                                {v.error('batch' + l.sku)}
                                            </label>
                                        )}
                                        {product(l.sku)?.expirationTracking && (
                                            <label className="grid gap-1 text-xs">
                                                Expiration date
                                                <Input
                                                    {...v.props(
                                                        'expiry' + l.sku,
                                                    )}
                                                    type="date"
                                                    value={entry(l.sku).expiry}
                                                    onChange={(e) =>
                                                        updateDelivery(
                                                            l.sku,
                                                            'expiry',
                                                            e.target.value,
                                                        )
                                                    }
                                                />
                                                {v.error('expiry' + l.sku)}
                                            </label>
                                        )}
                                        <p className="text-sm text-primary">
                                            Accepted:{' '}
                                            {Math.max(
                                                0,
                                                Number(entry(l.sku).delivered) -
                                                    Number(
                                                        entry(l.sku).rejected,
                                                    ),
                                            )}{' '}
                                            units
                                        </p>
                                    </section>
                                ))}
                        </>
                    )}
                    {['request', 'review', 'receive'].includes(action.kind) && (
                        <label className="grid gap-1 text-sm">
                            {action.kind === 'request'
                                ? 'Reason *'
                                : action.kind === 'review'
                                  ? 'Review remarks'
                                  : 'Remarks'}
                            <textarea
                                {...v.props('reason')}
                                className={
                                    action.kind === 'review'
                                        ? 'min-h-16 rounded-md border bg-background p-2'
                                        : 'min-h-20 rounded-md border bg-background p-2'
                                }
                                placeholder={
                                    action.kind === 'review'
                                        ? 'Enter remarks or reason for your decision...'
                                        : undefined
                                }
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                            />
                            {v.error('reason')}
                            {action.kind === 'review' && (
                                <span className="text-xs text-muted-foreground">
                                    Remarks are required when returning or
                                    rejecting a request.
                                </span>
                            )}
                        </label>
                    )}
                    {failure && (
                        <p role="alert" className="text-sm text-destructive">
                            {failure}
                        </p>
                    )}
                </div>
                {action.kind === 'order' && (
                    <div className="flex shrink-0 items-center justify-between gap-3 border-t bg-card px-4 py-2.5">
                        <span className="text-sm font-medium">
                            Total order amount
                        </span>
                        <span className="text-lg font-semibold text-primary tabular-nums">
                            {cash(
                                (pr?.lines ?? []).reduce(
                                    (n, l) =>
                                        n +
                                        l.qty *
                                            Math.max(
                                                0,
                                                Number(costs[l.sku]) || 0,
                                            ),
                                    0,
                                ),
                            )}
                        </span>
                    </div>
                )}
                <DialogFooter className="shrink-0 flex-wrap border-t bg-card p-3">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                            if (action.kind === 'review' && !reason.trim())
                                onClose();
                            else setDiscard(true);
                        }}
                    >
                        Cancel
                    </Button>
                    {action.kind === 'review' ? (
                        <>
                            <Button
                                type="button"
                                variant="outline"
                                className="text-destructive hover:text-destructive"
                                onClick={() => {
                                    if (!reason.trim()) {
                                        v.fail({
                                            reason: 'Provide a reason for rejection.',
                                        });
                                        return;
                                    }
                                    setRejectConfirm(true);
                                }}
                            >
                                <XCircle size={16} />
                                Reject
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => submit('Returned')}
                            >
                                <Undo2 size={16} />
                                Return
                            </Button>
                            <Button
                                type="button"
                                onClick={() => submit('Approved')}
                            >
                                <Check size={16} />
                                Approve
                            </Button>
                        </>
                    ) : (
                        <Button type="button" onClick={() => submit()}>
                            {action.kind === 'receive'
                                ? 'Confirm receiving'
                                : action.kind === 'approve'
                                  ? 'Authorize existing PO'
                                  : action.kind === 'order'
                                    ? 'Create & authorize PO'
                                    : 'Submit request'}
                        </Button>
                    )}
                </DialogFooter>
                <ConfirmationDialog
                    tone="positive"
                    open={pendingReceipt !== null}
                    title={
                        action.kind === 'receive'
                            ? 'Confirm delivery receipt?'
                            : 'Confirm purchasing changes?'
                    }
                    description={
                        action.kind !== 'receive'
                            ? 'Save the displayed purchasing decision and document details?'
                            : pendingReceipt
                              ? 'Record ' +
                                (pendingReceipt.receipts.at(-1)
                                    ? accepted(pendingReceipt.receipts.at(-1)!)
                                    : 0) +
                                ' accepted units for ' +
                                (po?.id ?? 'this order') +
                                '. Only accepted quantities increase recorded stock.'
                              : 'Review the delivery before saving.'
                    }
                    cancelLabel="Keep editing"
                    confirmLabel={
                        action.kind === 'receive'
                            ? 'Confirm & receive'
                            : 'Confirm & save'
                    }
                    onCancel={() => setPendingReceipt(null)}
                    onConfirm={() => {
                        if (!pendingReceipt) return;
                        const next = pendingReceipt;
                        setPendingReceipt(null);
                        void onSave(next);
                    }}
                />
                <ConfirmationDialog
                    open={discard}
                    title="Discard changes?"
                    description="Unsaved purchasing information will be lost."
                    onCancel={() => setDiscard(false)}
                    onConfirm={onClose}
                />
                <ConfirmationDialog
                    open={rejectConfirm}
                    title="Reject purchase request?"
                    description="This request will be marked rejected and cannot be converted into a purchase order."
                    cancelLabel="Back to review"
                    confirmLabel="Reject request"
                    onCancel={() => setRejectConfirm(false)}
                    onConfirm={() => {
                        setRejectConfirm(false);
                        submit('Rejected');
                    }}
                />
            </DialogContent>
        </Dialog>
    );
}

function DeliveryHistory({ data, order }: { data: Data; order: Order }) {
    const receipts = data.receipts
        .filter((r) => r.po === order.id)
        .sort((a, b) => b.date.localeCompare(a.date));
    const ordered = order.lines.reduce((sum, l) => sum + l.qty, 0);
    const outstanding = order.lines.reduce(
        (sum, l) => sum + remaining(data, order, l.sku),
        0,
    );
    const received = receipts.reduce((sum, r) => sum + accepted(r), 0);
    const percent =
        ordered > 0
            ? Math.min(100, Math.max(0, Math.round((received / ordered) * 100)))
            : 0;
    return (
        <>
            <DetailsSection title="Delivery progress" icon={PackageCheck}>
                <div className="grid grid-cols-3 gap-2">
                    {[
                        {
                            label: 'Ordered',
                            value: ordered,
                            color: 'text-foreground',
                        },
                        {
                            label: 'Accepted',
                            value: received,
                            color: 'text-primary',
                        },
                        {
                            label: 'Outstanding',
                            value: outstanding,
                            color: 'text-amber-600 dark:text-amber-300',
                        },
                    ].map((item) => (
                        <div key={item.label} className="rounded-md border p-3">
                            <p className="text-xs text-muted-foreground">
                                {item.label}
                            </p>
                            <p
                                className={
                                    'mt-1 text-xl font-semibold tabular-nums ' +
                                    item.color
                                }
                            >
                                {item.value}
                            </p>
                        </div>
                    ))}
                </div>
                <div
                    className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                    aria-label="Accepted delivery progress"
                    aria-valuenow={percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                >
                    <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: percent + '%' }}
                    />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                    {percent}% accepted
                </p>
            </DetailsSection>
            <DetailsSection title="Receiving history" icon={ClipboardList}>
                {receipts.length ? (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[450px] text-left text-sm">
                            <thead className="text-xs text-muted-foreground">
                                <tr>
                                    {[
                                        'Receipt',
                                        'Date',
                                        'Delivered',
                                        'Rejected',
                                        'Accepted',
                                    ].map((h) => (
                                        <th
                                            key={h}
                                            scope="col"
                                            className="px-2 pb-2 font-medium"
                                        >
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {receipts.map((r) => (
                                    <tr key={r.id} className="border-t">
                                        <td className="px-2 py-2 font-medium">
                                            {r.id}
                                            <p className="text-xs font-normal text-muted-foreground">
                                                {r.reference}
                                            </p>
                                        </td>
                                        <td className="px-2 py-2">{r.date}</td>
                                        <td className="px-2 py-2 tabular-nums">
                                            {r.lines.reduce(
                                                (sum, l) => sum + l.delivered,
                                                0,
                                            )}
                                        </td>
                                        <td className="px-2 py-2 tabular-nums">
                                            {r.lines.reduce(
                                                (sum, l) => sum + l.rejected,
                                                0,
                                            )}
                                        </td>
                                        <td className="px-2 py-2 text-primary tabular-nums">
                                            {accepted(r)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <p className="text-sm text-muted-foreground">
                        No deliveries recorded for this order yet.
                    </p>
                )}
            </DetailsSection>
        </>
    );
}

function PurchaseRequestSummary({
    request,
    data,
}: {
    request: Request;
    data: Data;
}) {
    const order = data.orders.find((o) => o.pr === request.id);
    return (
        <DetailsSection title="Request information" icon={ClipboardList}>
            <DetailsGrid
                fields={[
                    ['Warehouse', request.warehouse],
                    [
                        'Status',
                        <DetailsStatus tone={tone(request.status)}>
                            {request.status}
                        </DetailsStatus>,
                    ],
                    ['Requesting role', 'Inventory Officer'],
                    ['Purchase order', order?.id ?? '—'],
                    ['Request reason', request.reason],
                ]}
            />
        </DetailsSection>
    );
}
function PurchaseOrderSummary({ order, data }: { order: Order; data: Data }) {
    const status = orderStatus(data, order);
    return (
        <DetailsSection title="Order information" icon={ShoppingBag}>
            <DetailsGrid
                fields={[
                    ['Purchase request', order.pr],
                    [
                        'Status',
                        <DetailsStatus tone={tone(status)}>
                            {status}
                        </DetailsStatus>,
                    ],
                    ['Supplier', order.supplier],
                    ['Warehouse', order.warehouse],
                    ['Order date', order.date],
                ]}
            />
        </DetailsSection>
    );
}
type SummaryLine = { sku: string; qty: number; cost?: number };
function PurchaseOrderItems({
    lines,
    renderCost,
    draftCosts,
}: {
    lines: SummaryLine[];
    renderCost?: (line: SummaryLine) => import('react').ReactNode;
    draftCosts?: Record<string, string>;
}) {
    const priced = !!renderCost || lines.some((l) => l.cost !== undefined);
    const value = (l: SummaryLine) =>
        renderCost
            ? Math.max(0, Number(draftCosts?.[l.sku]) || 0)
            : (l.cost ?? 0);
    const { product } = usePurchasingWorkspace();
    return (
        <DetailsSection
            title={priced ? 'Order items' : 'Requested products'}
            icon={Boxes}
        >
            {lines.length ? (
                <>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="text-xs text-muted-foreground">
                                <tr>
                                    {[
                                        'Product',
                                        'Qty',
                                        ...(priced
                                            ? ['Unit cost (PHP)', 'Subtotal']
                                            : []),
                                    ].map((h, i) => (
                                        <th
                                            key={h}
                                            scope="col"
                                            className={
                                                'pb-2 font-medium ' +
                                                (i ? 'text-right' : '')
                                            }
                                        >
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {lines.map((l) => (
                                    <tr key={l.sku} className="border-t">
                                        <td className="py-2 pr-3">
                                            <div className="flex items-center gap-2">
                                                <ProductPhoto
                                                    sku={l.sku}
                                                    name={
                                                        product(l.sku)?.name ??
                                                        l.sku
                                                    }
                                                    className="size-9 border"
                                                />
                                                <div>
                                                    {product(l.sku)?.name ??
                                                        l.sku}
                                                    <p className="text-xs text-muted-foreground">
                                                        {l.sku}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-2 text-right tabular-nums">
                                            {l.qty}
                                        </td>
                                        {priced && (
                                            <>
                                                <td className="min-w-24 px-2 py-2 text-right tabular-nums">
                                                    {renderCost
                                                        ? renderCost(l)
                                                        : cash(value(l))}
                                                </td>
                                                <td className="pl-2 text-right tabular-nums">
                                                    {cash(l.qty * value(l))}
                                                </td>
                                            </>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {priced && !renderCost && (
                        <div className="mt-3 flex justify-between gap-3 border-t pt-3 text-sm font-semibold">
                            <span>Total order amount</span>
                            <span className="text-primary tabular-nums">
                                {cash(
                                    lines.reduce(
                                        (n, l) => n + l.qty * value(l),
                                        0,
                                    ),
                                )}
                            </span>
                        </div>
                    )}
                </>
            ) : (
                <div className="flex flex-col items-center gap-2 py-6 text-center">
                    <Boxes size={25} className="text-muted-foreground" />
                    <p className="text-sm font-medium">
                        No purchase request selected
                    </p>
                    <p className="text-xs text-muted-foreground">
                        Select an approved request to populate order items.
                    </p>
                </div>
            )}
        </DetailsSection>
    );
}
