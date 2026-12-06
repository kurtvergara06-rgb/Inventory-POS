import TableRowActions from '@/components/table-row-actions';
import DetailsDialog, {
    DetailsSection,
    DetailsGrid,
    DetailsStatus,
} from '@/components/details-dialog';
import { useFieldValidation } from '@/components/field-validation';
import ConfirmationDialog from '@/components/confirmation-dialog';
import { Head, Link } from '@inertiajs/react';
import { useRef, useState } from 'react';
import {
    ArrowLeft,
    ArrowLeftRight,
    ArrowDownToLine,
    ArrowUpFromLine,
    Clock,
    Plus,
    ChevronLeft,
    ChevronRight,
    Download,
    Eye,
    Trash2,
    SlidersHorizontal,
    ClipboardCheck,
    Check,
    XCircle,
    Undo2,
    Pencil,
    PackageCheck,
} from 'lucide-react';
import InventoryMenuTrigger from '@/components/inventory-menu-trigger';
import ProductPhoto from '@/components/product-photo';
import KpiGrid from '@/components/kpi-grid';
import TableToolbar from '@/components/table-toolbar';
import type { ToolbarField } from '@/components/table-toolbar';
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { useInventoryWorkspace } from '@/hooks/use-inventory-workspace';
import {
    canManageInventory,
    useWorkspacePreview,
} from '@/lib/workspace-preview';

const types = [
    'Stock In',
    'Stock Out',
    'Stock Transfer',
    'Stock Adjustment',
] as const;
type Kind = (typeof types)[number];
type Status =
    | 'Draft'
    | 'Pending approval'
    | 'In transit'
    | 'Completed'
    | 'Cancelled'
    | 'Approved'
    | 'Returned'
    | 'Rejected';
type Line = {
    sku: string;
    quantity: number;
    previous?: number;
    lot?: string;
    expiry?: string;
};
type Purpose =
    | 'Internal use'
    | 'Damaged stock'
    | 'Expired stock'
    | 'Other withdrawal';
type ReviewEvent = { decision: Status; remarks: string; at: string };
export type Movement = {
    id: string;
    connected?: boolean;
    type: Kind;
    date: string;
    warehouse: string;
    destination: string;
    status: Status;
    reason: string;
    reference: string;
    lines: Line[];
    reviewRemarks?: string;
    reviewedAt?: string;
    reviewedBy?: 'Manager';
    purpose?: Purpose;
    reviewHistory?: ReviewEvent[];
    receivedAt?: string;
    receivedBy?: 'Inventory Officer';
    receiptReference?: string;
};
const purposes: Purpose[] = [
    'Internal use',
    'Damaged stock',
    'Expired stock',
    'Other withdrawal',
];
const requiresApproval = (type: Kind, purpose?: Purpose) =>
    type === 'Stock In' ||
    type === 'Stock Adjustment' ||
    (type === 'Stock Out' && purpose !== 'Internal use');
const initialStatus = (type: Kind, purpose?: Purpose): Status =>
    requiresApproval(type, purpose)
        ? 'Pending approval'
        : type === 'Stock Transfer'
          ? 'In transit'
          : 'Completed';
const statuses: Status[] = [
    'Draft',
    'Pending approval',
    'In transit',
    'Completed',
    'Cancelled',
    'Approved',
    'Returned',
    'Rejected',
];
const icons = [
    ArrowDownToLine,
    ArrowUpFromLine,
    ArrowLeftRight,
    SlidersHorizontal,
];
const defaults = {
    type: 'all',
    warehouse: 'all',
    status: 'all',
    from: '',
    to: '',
};
const options = (values: readonly string[], label: string) => [
    { value: 'all', label },
    ...values.map((value) => ({ value, label: value })),
];
const fields: ToolbarField[] = [
    {
        name: 'type',
        label: 'Movement type',
        type: 'select',
        options: options(types, 'All movements'),
    },
    {
        name: 'warehouse',
        label: 'Warehouse',
        type: 'select',
        options: options([], 'All warehouses'),
    },
    {
        name: 'status',
        label: 'Status',
        type: 'select',
        options: options(statuses, 'All statuses'),
    },
    { name: 'from', label: 'Date from', type: 'date' },
    { name: 'to', label: 'Date to', type: 'date' },
];
const sorts = [
    { value: 'newest', label: 'Newest first' },
    { value: 'oldest', label: 'Oldest first' },
    { value: 'az', label: 'Reference (A–Z)' },
    { value: 'za', label: 'Reference (Z–A)' },
    { value: 'type', label: 'Movement type (A–Z)' },
];
const legacy: Record<string, string> = {
    '/stock-movements/in': 'Stock In',
    '/stock-movements/out': 'Stock Out',
    '/stock-movements/transfers': 'Stock Transfer',
    '/stock-movements/adjustments': 'Stock Adjustment',
};
const tone = (status: Status) =>
    status === 'Rejected'
        ? 'bg-red-500/10 text-red-700 dark:text-red-300'
        : status === 'Approved' || status === 'Completed'
          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
          : status === 'Cancelled' || status === 'Draft'
            ? 'bg-muted text-muted-foreground'
            : status === 'In transit'
              ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300'
              : 'bg-amber-500/10 text-amber-700 dark:text-amber-300';
const location = (m: Movement) =>
    m.destination ? m.warehouse + ' → ' + m.destination : m.warehouse;
const quantity = (m: Movement, l: Line) =>
    m.type === 'Stock Adjustment'
        ? l.quantity - (l.previous ?? 0)
        : m.type === 'Stock Out'
          ? -l.quantity
          : l.quantity;
const control = 'h-9 w-full rounded-md border bg-background px-2 text-sm';
const dateNow = () =>
    new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(new Date());

export default function StockMovements({
    path = '/stock-movements',
}: {
    path?: string;
}) {
    const { role, canAccess } = useWorkspacePreview();
    return canAccess('/stock-movements') ? (
        <Ledger
            key={path + role}
            path={path}
            canManage={canManageInventory(role)}
            canReview={role === 'Manager'}
        />
    ) : (
        <main className="p-6">
            <Head title="Stock Movements" />
            <p>Your role does not have access to this inventory page.</p>
            <Link href="/dashboard" className="text-primary">
                Dashboard
            </Link>
        </main>
    );
}
function Ledger({
    path,
    canManage,
    canReview,
}: {
    path: string;
    canManage: boolean;
    canReview: boolean;
}) {
    const { data, mutate, name, activeWarehouseNames } =
        useInventoryWorkspace();
    const [records, setRecords] = useState(data.movements);
    const [search, setSearch] = useState(''),
        [filters, setFilters] = useState<Record<string, string>>({
            ...defaults,
            type: legacy[path] ?? 'all',
        }),
        [sort, setSort] = useState('newest'),
        [page, setPage] = useState(1);
    const [editing, setEditing] = useState<Kind | null>(null),
        [revision, setRevision] = useState<Movement | null>(null),
        [reviewing, setReviewing] = useState<Movement | null>(null),
        [receiving, setReceiving] = useState<Movement | null>(null),
        [selected, setSelected] = useState<Movement | null>(null),
        [notice, setNotice] = useState('');
    const filtered = records
        .filter(
            (m) =>
                (
                    m.id +
                    ' ' +
                    m.reference +
                    ' ' +
                    m.reason +
                    ' ' +
                    m.lines.map((l) => l.sku + ' ' + name(l.sku)).join(' ')
                )
                    .toLowerCase()
                    .includes(search.trim().toLowerCase()) &&
                (filters.type === 'all' || m.type === filters.type) &&
                (filters.warehouse === 'all' ||
                    m.warehouse === filters.warehouse ||
                    m.destination === filters.warehouse) &&
                (filters.status === 'all' || m.status === filters.status) &&
                (!filters.from || m.date >= filters.from) &&
                (!filters.to || m.date <= filters.to),
        )
        .sort((a, b) =>
            sort === 'oldest'
                ? a.date.localeCompare(b.date) || a.id.localeCompare(b.id)
                : sort === 'az'
                  ? a.id.localeCompare(b.id)
                  : sort === 'za'
                    ? b.id.localeCompare(a.id)
                    : sort === 'type'
                      ? a.type.localeCompare(b.type) || b.id.localeCompare(a.id)
                      : b.date.localeCompare(a.date) ||
                        b.id.localeCompare(a.id),
        );
    const pageSize = 10,
        pages = Math.max(1, Math.ceil(filtered.length / pageSize)),
        current = Math.min(page, pages),
        visible = filtered.slice((current - 1) * pageSize, current * pageSize);
    const units = (type: Kind) =>
        filtered
            .filter((m) => m.type === type && m.status === 'Completed')
            .reduce(
                (sum, m) => sum + m.lines.reduce((n, l) => n + l.quantity, 0),
                0,
            );
    async function save(m: Omit<Movement, 'id'>) {
        if (!canManage) return;
        try {
            const saved = await mutate(
                revision ? `movements/${revision.id}` : 'movements',
                { ...m, versions: data.versions },
                revision ? 'PATCH' : 'POST',
            );
            setRecords(saved.movements);
            setEditing(null);
            setRevision(null);
            setNotice('Movement saved to PostgreSQL.');
        } catch (error) {
            setNotice(
                error instanceof Error
                    ? error.message
                    : 'Unable to save movement.',
            );
        }
    }
    async function review(
        id: string,
        decision: 'Approved' | 'Returned' | 'Rejected',
        remarks: string,
    ) {
        if (!canReview) return;
        try {
            const saved = await mutate(`movements/${id}/review`, {
                decision,
                remarks,
            });
            setRecords(saved.movements);
            setReviewing(null);
            setNotice('Movement review saved.');
        } catch (error) {
            setNotice(
                error instanceof Error
                    ? error.message
                    : 'Unable to review movement.',
            );
        }
    }
    async function receive(id: string, reference: string) {
        if (!canManage) return;
        try {
            const saved = await mutate(`transfers/${id}/receive`, {
                reference,
                acknowledged: true,
            });
            setRecords(saved.movements);
            setReceiving(null);
            setNotice('Transfer received at the destination.');
        } catch (error) {
            setNotice(
                error instanceof Error
                    ? error.message
                    : 'Unable to receive transfer.',
            );
        }
    }
    function exportRows() {
        const cell = (v: unknown) =>
            '"' +
            String(v)
                .replace(/^[=+@-]/, "'$&")
                .replace(/"/g, '""') +
            '"';
        const rows = [
            [
                'Reference',
                'Date',
                'Type',
                'Source / warehouse',
                'Destination',
                'Status',
                'External reference',
                'SKU',
                'Product',
                'Quantity',
                'Previous quantity',
                'Reason',
                'Review remarks',
                'Reviewed at',
                'Reviewed by',
                'Withdrawal purpose',
                'Received at',
                'Receipt reference',
            ],
            ...filtered.flatMap((m) =>
                m.lines.map((l) => [
                    m.id,
                    m.date,
                    m.type,
                    m.warehouse,
                    m.destination,
                    m.status,
                    m.reference,
                    l.sku,
                    name(l.sku),
                    quantity(m, l),
                    l.previous ?? '',
                    m.reason,
                    m.reviewRemarks ?? '',
                    m.reviewedAt ?? '',
                    m.reviewedBy ?? '',
                    m.purpose ?? '',
                    m.receivedAt ?? '',
                    m.receiptReference ?? '',
                ]),
            ),
        ];
        const url = URL.createObjectURL(
            new Blob([rows.map((row) => row.map(cell).join(',')).join('\n')], {
                type: 'text/csv;charset=utf-8',
            }),
        );
        const a = document.createElement('a');
        a.href = url;
        a.download = 'stock-movements.csv';
        a.click();
        URL.revokeObjectURL(url);
    }
    return (
        <>
            <Head title="Stock Movements" />
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <div className="mb-1 flex items-center gap-2">
                            <span className="text-xs font-semibold tracking-wide text-primary uppercase">
                                Inventory
                            </span>
                        </div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Stock Movements
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Manage and track inventory transactions.
                        </p>
                    </div>
                    {canManage ? (
                        <DropdownMenu>
                            <InventoryMenuTrigger icon={Plus}>
                                New movement
                            </InventoryMenuTrigger>
                            <DropdownMenuContent
                                align="end"
                                className="min-w-52"
                            >
                                {types.map((type, i) => {
                                    const Icon = icons[i];
                                    return (
                                        <DropdownMenuItem
                                            key={type}
                                            onSelect={() => {
                                                setRevision(null);
                                                setEditing(type);
                                            }}
                                        >
                                            <Icon size={16} />
                                            {type.charAt(0) +
                                                type.slice(1).toLowerCase()}
                                        </DropdownMenuItem>
                                    );
                                })}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    ) : (
                        <Link
                            href="/dashboard"
                            className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm hover:bg-accent"
                        >
                            <ArrowLeft size={16} />
                            Dashboard
                        </Link>
                    )}
                </header>
                <KpiGrid
                    metrics={[
                        {
                            label: 'Total movements',
                            value: filtered.length,
                            detail: 'Matching records',
                            icon: ArrowLeftRight,
                            tone: 'info',
                        },
                        {
                            label: 'Stock In',
                            value: units('Stock In'),
                            detail: 'Completed inbound units',
                            icon: ArrowDownToLine,
                            tone: 'positive',
                        },
                        {
                            label: 'Stock Out',
                            value: units('Stock Out'),
                            detail: 'Completed outbound units',
                            icon: ArrowUpFromLine,
                            tone: 'warning',
                        },
                        {
                            label: 'Pending approval',
                            value: filtered.filter(
                                (m) => m.status === 'Pending approval',
                            ).length,
                            detail: 'Awaiting Manager review',
                            icon: Clock,
                            tone: 'structure',
                        },
                    ]}
                />
                {notice && (
                    <p role="status" className="text-sm text-primary">
                        {notice}
                    </p>
                )}
                <section className="rounded-xl border bg-card">
                    <div className="border-b p-3">
                        <TableToolbar
                            search={search}
                            onSearch={(v) => {
                                setSearch(v);
                                setPage(1);
                            }}
                            searchPlaceholder="Search reference, product or SKU..."
                            fields={fields.map((f) =>
                                f.name === 'warehouse'
                                    ? {
                                          name: 'warehouse',
                                          label: 'Warehouse',
                                          type: 'select' as const,
                                          options: options(
                                              [
                                                  ...new Set([
                                                      ...activeWarehouseNames(),
                                                      ...records
                                                          .flatMap((m) => [
                                                              m.warehouse,
                                                              m.destination,
                                                          ])
                                                          .filter(Boolean),
                                                  ]),
                                              ],
                                              'All warehouses',
                                          ),
                                      }
                                    : f,
                            )}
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
                            sortOptions={sorts}
                            sort={sort}
                            defaultSort="newest"
                            onSort={(v) => {
                                setSort(v);
                                setPage(1);
                            }}
                            actions={
                                <Button
                                    variant="outline"
                                    className="h-9"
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
                            aria-label="Stock movements"
                            className="w-full min-w-[900px] text-left text-sm"
                        >
                            <thead className="bg-muted/40 text-xs text-muted-foreground">
                                <tr>
                                    {[
                                        'Reference',
                                        'Date',
                                        'Movement type',
                                        'Products',
                                        'Warehouse',
                                        'Status',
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
                                {visible.map((m) => (
                                    <tr
                                        key={m.id}
                                        className="border-t transition-colors hover:bg-muted/25"
                                    >
                                        <td className="px-4 py-3 font-medium">
                                            {m.id}
                                            <p className="text-xs text-muted-foreground">
                                                {m.connected
                                                    ? 'Connected'
                                                    : 'Illustrative'}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3 tabular-nums">
                                            {m.date}
                                        </td>
                                        <td className="px-4 py-3">{m.type}</td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <ProductPhoto
                                                    sku={m.lines[0].sku}
                                                    name={name(m.lines[0].sku)}
                                                    className="size-10 border"
                                                />
                                                <div>
                                                    <p className="font-medium">
                                                        {name(m.lines[0].sku)}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {m.lines[0].sku}
                                                        {m.lines.length > 1
                                                            ? ' · +' +
                                                              (m.lines.length -
                                                                  1) +
                                                              ' more'
                                                            : ''}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            {location(m)}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span
                                                className={
                                                    'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs whitespace-nowrap ' +
                                                    tone(m.status)
                                                }
                                            >
                                                <span className="size-1.5 rounded-full bg-current" />
                                                {m.status}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <TableRowActions
                                                actions={[
                                                    canReview &&
                                                    m.status ===
                                                        'Pending approval'
                                                        ? {
                                                              label: 'Review',
                                                              icon: ClipboardCheck,
                                                              description:
                                                                  'Review ' +
                                                                  m.id,
                                                              onClick: () =>
                                                                  setReviewing(
                                                                      m,
                                                                  ),
                                                          }
                                                        : canManage &&
                                                            m.status ===
                                                                'Returned'
                                                          ? {
                                                                label: 'Edit',
                                                                icon: Pencil,
                                                                description:
                                                                    'Revise ' +
                                                                    m.id,
                                                                onClick: () => {
                                                                    setRevision(
                                                                        m,
                                                                    );
                                                                    setEditing(
                                                                        m.type,
                                                                    );
                                                                },
                                                            }
                                                          : canManage &&
                                                              m.type ===
                                                                  'Stock Transfer' &&
                                                              m.status ===
                                                                  'In transit'
                                                            ? {
                                                                  label: 'Receive',
                                                                  icon: PackageCheck,
                                                                  description:
                                                                      'Confirm receipt ' +
                                                                      m.id,
                                                                  onClick: () =>
                                                                      setReceiving(
                                                                          m,
                                                                      ),
                                                              }
                                                            : {
                                                                  label: 'View',
                                                                  icon: Eye,
                                                                  description:
                                                                      'View ' +
                                                                      m.id,
                                                                  onClick: () =>
                                                                      setSelected(
                                                                          m,
                                                                      ),
                                                              },
                                                ]}
                                            />
                                        </td>
                                    </tr>
                                ))}
                                {!visible.length && (
                                    <tr>
                                        <td
                                            colSpan={7}
                                            className="py-16 text-center text-muted-foreground"
                                        >
                                            No matching movements.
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
                            {filtered.length} movements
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
                    New connected movements post to the shared inventory ledger.
                    Historical records do not post stock. Transfers deduct at
                    dispatch and add at receipt.
                </p>
                {canManage && editing && (
                    <MovementForm
                        key={revision?.id ?? editing}
                        type={editing}
                        existing={revision ?? undefined}
                        onCancel={() => {
                            setEditing(null);
                            setRevision(null);
                        }}
                        onSave={save}
                    />
                )}
                {canReview && reviewing && (
                    <MovementReview
                        movement={reviewing}
                        onClose={() => setReviewing(null)}
                        onReview={(decision, remarks) =>
                            review(reviewing.id, decision, remarks)
                        }
                    />
                )}
                {canManage && receiving && (
                    <TransferReceipt
                        movement={receiving}
                        onClose={() => setReceiving(null)}
                        onReceive={(reference) =>
                            receive(receiving.id, reference)
                        }
                    />
                )}
                <DetailsDialog
                    open={selected !== null}
                    onClose={() => setSelected(null)}
                    title="Movement details"
                    description={
                        selected
                            ? selected.id + ' · ' + selected.type
                            : 'Movement details'
                    }
                    icon={ArrowLeftRight}
                >
                    {selected && (
                        <>
                            <DetailsSection
                                title="Transaction information"
                                icon={ArrowLeftRight}
                            >
                                <DetailsGrid
                                    fields={[
                                        ['Reference number', selected.id],
                                        ['Transaction date', selected.date],
                                        ['Movement type', selected.type],
                                        ['Warehouse', location(selected)],
                                        [
                                            'Status',
                                            <DetailsStatus
                                                tone={
                                                    selected.status ===
                                                    'Rejected'
                                                        ? 'danger'
                                                        : selected.status ===
                                                                'Approved' ||
                                                            selected.status ===
                                                                'Completed'
                                                          ? 'positive'
                                                          : selected.status ===
                                                              'In transit'
                                                            ? 'info'
                                                            : selected.status ===
                                                                    'Pending approval' ||
                                                                selected.status ===
                                                                    'Returned'
                                                              ? 'warning'
                                                              : 'neutral'
                                                }
                                            >
                                                {selected.status}
                                            </DetailsStatus>,
                                        ],
                                        [
                                            'Inventory posting',
                                            selected.connected
                                                ? 'Connected ledger'
                                                : 'Historical illustration — not posted',
                                        ],
                                        [
                                            'External reference',
                                            selected.reference || '—',
                                        ],
                                        [
                                            'Withdrawal purpose',
                                            selected.purpose ?? '—',
                                        ],
                                    ]}
                                />
                            </DetailsSection>
                            <DetailsSection
                                title={
                                    'Product details · ' + selected.lines.length
                                }
                                icon={SlidersHorizontal}
                            >
                                <div className="space-y-3">
                                    {selected.lines.map((l) => (
                                        <div
                                            key={l.sku}
                                            className="overflow-hidden rounded-md border"
                                        >
                                            <div className="flex items-center gap-3 p-3">
                                                <ProductPhoto
                                                    sku={l.sku}
                                                    name={name(l.sku)}
                                                    className="size-11 border"
                                                />
                                                <div>
                                                    <p className="text-sm font-medium">
                                                        {name(l.sku)}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {l.sku}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="border-t p-3">
                                                {selected.type ===
                                                'Stock Adjustment' ? (
                                                    <DetailsGrid
                                                        fields={[
                                                            [
                                                                'Previous quantity',
                                                                l.previous ?? 0,
                                                            ],
                                                            [
                                                                'Adjusted quantity',
                                                                l.quantity,
                                                            ],
                                                            [
                                                                'Variance',
                                                                <span
                                                                    className={
                                                                        quantity(
                                                                            selected,
                                                                            l,
                                                                        ) < 0
                                                                            ? 'text-red-600 dark:text-red-300'
                                                                            : 'text-primary'
                                                                    }
                                                                >
                                                                    {quantity(
                                                                        selected,
                                                                        l,
                                                                    ) > 0
                                                                        ? '+'
                                                                        : ''}
                                                                    {quantity(
                                                                        selected,
                                                                        l,
                                                                    )}
                                                                </span>,
                                                            ],
                                                        ]}
                                                    />
                                                ) : (
                                                    <DetailsGrid
                                                        fields={[
                                                            [
                                                                selected.type ===
                                                                'Stock Transfer'
                                                                    ? 'Transfer quantity'
                                                                    : 'Movement quantity',
                                                                quantity(
                                                                    selected,
                                                                    l,
                                                                ),
                                                            ],
                                                        ]}
                                                    />
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </DetailsSection>
                            <DetailsSection title="Reason / remarks">
                                <p className="text-sm break-words whitespace-pre-wrap">
                                    {selected.reason || '—'}
                                </p>
                            </DetailsSection>
                            {selected.receivedAt && (
                                <DetailsSection
                                    title="Transfer receipt"
                                    icon={PackageCheck}
                                >
                                    <DetailsGrid
                                        fields={[
                                            [
                                                'Destination',
                                                selected.destination,
                                            ],
                                            [
                                                'Receipt reference',
                                                selected.receiptReference ??
                                                    '—',
                                            ],
                                            [
                                                'Receiving role',
                                                selected.receivedBy ?? '—',
                                            ],
                                            [
                                                'Received at',
                                                new Date(
                                                    selected.receivedAt,
                                                ).toLocaleString('en-PH'),
                                            ],
                                        ]}
                                    />
                                </DetailsSection>
                            )}
                            {selected.reviewHistory &&
                                selected.reviewHistory.length > 0 && (
                                    <DetailsSection
                                        title="Review history"
                                        icon={ClipboardCheck}
                                    >
                                        {selected.reviewHistory.map(
                                            (event, i) => (
                                                <div
                                                    key={i}
                                                    className="border-b py-2 text-sm last:border-0"
                                                >
                                                    <p className="font-medium">
                                                        {event.decision} ·{' '}
                                                        {new Date(
                                                            event.at,
                                                        ).toLocaleString(
                                                            'en-PH',
                                                        )}
                                                    </p>
                                                    <p className="text-muted-foreground">
                                                        {event.remarks || '—'}
                                                    </p>
                                                </div>
                                            ),
                                        )}
                                    </DetailsSection>
                                )}
                            {selected.reviewedAt && (
                                <DetailsSection
                                    title="Review information"
                                    icon={ClipboardCheck}
                                >
                                    <DetailsGrid
                                        fields={[
                                            [
                                                'Reviewing role',
                                                selected.reviewedBy ?? '—',
                                            ],
                                            [
                                                'Reviewed at',
                                                new Date(
                                                    selected.reviewedAt,
                                                ).toLocaleString('en-PH'),
                                            ],
                                            [
                                                'Review remarks',
                                                selected.reviewRemarks || '—',
                                            ],
                                        ]}
                                    />
                                </DetailsSection>
                            )}
                        </>
                    )}
                </DetailsDialog>
            </main>
        </>
    );
}
function MovementForm({
    type,
    existing,
    onCancel,
    onSave,
}: {
    type: Kind;
    existing?: Movement;
    onCancel: () => void;
    onSave: (m: Omit<Movement, 'id'>) => void;
}) {
    const { loadBaseCatalog, loadWarehouseCatalog, activeWarehouseNames } =
        useInventoryWorkspace();
    const [warehouse, setWarehouse] = useState(
            existing?.warehouse ?? activeWarehouseNames()[0] ?? '',
        ),
        [destination, setDestination] = useState(
            existing?.destination ?? activeWarehouseNames()[1] ?? '',
        ),
        [reference, setReference] = useState(existing?.reference ?? ''),
        [reason, setReason] = useState(existing?.reason ?? ''),
        [date, setDate] = useState(existing?.date ?? dateNow()),
        [lines, setLines] = useState(
            existing?.lines.map((l) => ({
                sku: l.sku,
                quantity: String(l.quantity),
                lot: l.lot ?? '',
                expiry: l.expiry ?? '',
            })) ?? [{ sku: '', quantity: '', lot: '', expiry: '' }],
        ),
        [confirm, setConfirm] = useState(false);
    const validation = useFieldValidation();
    const [purpose, setPurpose] = useState<Purpose>(
        existing?.purpose ?? 'Other withdrawal',
    );
    const transfer = type === 'Stock Transfer',
        adjust = type === 'Stock Adjustment',
        out = type === 'Stock Out' || transfer;
    const catalog =
        type === 'Stock In'
            ? loadBaseCatalog().filter((p) => p.active !== false)
            : loadWarehouseCatalog().filter(
                  (p) => p.warehouse === warehouse && p.active !== false,
              );
    const warehouses = activeWarehouseNames();
    const [pendingSave, setPendingSave] = useState<Omit<Movement, 'id'> | null>(
        null,
    );
    function submit() {
        const errors: Record<string, string> = {};
        if (!date) errors.date = 'Please fill out this field.';
        if (!warehouse) errors.warehouse = 'Please select a warehouse.';
        if (transfer && (!destination || destination === warehouse))
            errors.destination = destination
                ? 'Destination must differ from source.'
                : 'Please select a destination.';
        if (!reason.trim()) errors.reason = 'Please provide a reason.';
        if (!reference.trim())
            errors.reference = 'Provide a documented transaction reference.';
        const result: Line[] = [];
        const seen = new Set<string>();
        lines.forEach((line, i) => {
            const p = catalog.find((p) => p.sku === line.sku),
                n = Number(line.quantity);
            if (!p) errors['sku-' + i] = 'Please select a product.';
            else if (seen.has(line.sku))
                errors['sku-' + i] = 'This product is already selected.';
            seen.add(line.sku);
            if (!line.quantity.trim())
                errors['quantity-' + i] = 'Please enter a quantity.';
            else if (!Number.isSafeInteger(n) || n < (adjust ? 0 : 1))
                errors['quantity-' + i] = 'Enter a valid whole-unit quantity.';
            else if (p && out && n > p.stock)
                errors['quantity-' + i] =
                    'Only ' + p.stock + ' units are available.';
            else if (p && adjust && n === p.stock)
                errors['quantity-' + i] =
                    'Corrected quantity must differ from current stock.';
            if (p)
                result.push({
                    sku: p.sku,
                    quantity: n,
                    lot: line.lot || undefined,
                    expiry: line.expiry || undefined,
                    ...(adjust ? { previous: p.stock } : {}),
                });
        });
        if (Object.keys(errors).length) {
            validation.fail(errors);
            return;
        }
        setPendingSave({
            type,
            date,
            warehouse,
            destination: transfer ? destination : '',
            status: existing
                ? 'Pending approval'
                : initialStatus(type, purpose),
            reason: reason.trim(),
            reference: reference.trim(),
            lines: result,
            ...(type === 'Stock Out' ? { purpose } : {}),
        });
    }
    return (
        <Dialog
            open
            onOpenChange={(v) => {
                if (!v) setConfirm(true);
            }}
        >
            <DialogContent
                onPointerDownOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
                className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-3xl"
            >
                <DialogHeader className="border-b p-5 pr-12">
                    <DialogTitle>
                        {existing ? 'Revise ' + type.toLowerCase() : type}
                    </DialogTitle>
                    <DialogDescription>
                        {existing
                            ? existing.id + ' · Returned movement'
                            : 'New stock movement'}
                    </DialogDescription>
                </DialogHeader>
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
                    {existing && (
                        <DetailsSection
                            title="Manager review remarks"
                            icon={ClipboardCheck}
                        >
                            <p className="text-sm">
                                {existing.reviewRemarks || '—'}
                            </p>
                        </DetailsSection>
                    )}
                    <div className="grid gap-3 sm:grid-cols-2">
                        <label className="grid gap-1 text-sm">
                            Date
                            <Input
                                {...validation.props('date')}
                                required
                                type="date"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                            />
                            {validation.error('date')}
                        </label>
                        <label className="grid gap-1 text-sm">
                            {type === 'Stock In'
                                ? 'Destination warehouse'
                                : 'Source / warehouse'}
                            <select
                                {...validation.props('warehouse')}
                                required
                                className={control}
                                value={warehouse}
                                onChange={(e) => {
                                    setWarehouse(e.target.value);
                                    setLines([
                                        {
                                            sku: '',
                                            quantity: '',
                                            lot: '',
                                            expiry: '',
                                        },
                                    ]);
                                }}
                            >
                                {warehouses.map((w) => (
                                    <option key={w}>{w}</option>
                                ))}
                            </select>
                            {validation.error('warehouse')}
                        </label>
                        {transfer && (
                            <label className="grid gap-1 text-sm">
                                Destination warehouse
                                <select
                                    {...validation.props('destination')}
                                    required
                                    className={control}
                                    value={destination}
                                    onChange={(e) =>
                                        setDestination(e.target.value)
                                    }
                                >
                                    {warehouses.map((w) => (
                                        <option key={w}>{w}</option>
                                    ))}
                                </select>
                                {validation.error('destination')}
                            </label>
                        )}
                        <label className="grid gap-1 text-sm">
                            External reference *
                            <Input
                                {...validation.props('reference')}
                                required
                                value={reference}
                                onChange={(e) => setReference(e.target.value)}
                            />
                            {validation.error('reference')}
                        </label>
                        {type === 'Stock Out' && (
                            <label className="grid gap-1 text-sm">
                                Withdrawal purpose *
                                <select
                                    className={control}
                                    value={purpose}
                                    onChange={(e) =>
                                        setPurpose(e.target.value as Purpose)
                                    }
                                >
                                    {purposes.map((p) => (
                                        <option key={p}>{p}</option>
                                    ))}
                                </select>
                            </label>
                        )}
                    </div>
                    <section className="space-y-2 rounded-lg border p-3">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-semibold">
                                Product lines
                            </h3>
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                    setLines([
                                        ...lines,
                                        {
                                            sku: '',
                                            quantity: '',
                                            lot: '',
                                            expiry: '',
                                        },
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
                                className="grid items-end gap-2 sm:grid-cols-[1fr_130px_36px]"
                            >
                                <label className="grid gap-1 text-xs">
                                    Product
                                    <select
                                        {...validation.props(`sku-${i}`)}
                                        required
                                        className={control}
                                        value={l.sku}
                                        onChange={(e) =>
                                            setLines(
                                                lines.map((row, j) =>
                                                    i === j
                                                        ? {
                                                              ...row,
                                                              sku: e.target
                                                                  .value,
                                                          }
                                                        : row,
                                                ),
                                            )
                                        }
                                    >
                                        <option value="">Select product</option>
                                        {catalog.map((p) => (
                                            <option key={p.sku} value={p.sku}>
                                                {p.name} · {p.sku}
                                                {type !== 'Stock In'
                                                    ? ' · ' +
                                                      p.stock +
                                                      ' available'
                                                    : ''}
                                            </option>
                                        ))}
                                    </select>
                                    {validation.error(`sku-${i}`)}
                                </label>
                                <label className="grid gap-1 text-xs">
                                    {adjust ? 'Corrected quantity' : 'Quantity'}
                                    <Input
                                        {...validation.props(`quantity-${i}`)}
                                        required
                                        type="number"
                                        min={adjust ? 0 : 1}
                                        step={1}
                                        value={l.quantity}
                                        onChange={(e) =>
                                            setLines(
                                                lines.map((row, j) =>
                                                    i === j
                                                        ? {
                                                              ...row,
                                                              quantity:
                                                                  e.target
                                                                      .value,
                                                          }
                                                        : row,
                                                ),
                                            )
                                        }
                                    />
                                    {validation.error(`quantity-${i}`)}
                                </label>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={'Remove line ' + (i + 1)}
                                    disabled={lines.length === 1}
                                    onClick={() =>
                                        setLines(
                                            lines.filter((_, j) => j !== i),
                                        )
                                    }
                                >
                                    <Trash2 size={15} />
                                </Button>
                                {adjust && l.sku && (
                                    <p className="text-xs text-muted-foreground sm:col-span-3">
                                        Current:{' '}
                                        {
                                            catalog.find((p) => p.sku === l.sku)
                                                ?.stock
                                        }{' '}
                                        · variance:{' '}
                                        {l.quantity === ''
                                            ? '—'
                                            : Number(l.quantity) -
                                              (catalog.find(
                                                  (p) => p.sku === l.sku,
                                              )?.stock ?? 0)}
                                    </p>
                                )}
                            </div>
                        ))}
                    </section>
                    <label className="grid gap-1 text-sm">
                        Reason / remarks (required)
                        <textarea
                            {...validation.props('reason')}
                            required
                            className="min-h-20 rounded-md border bg-background p-2 text-sm"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                        />
                        {validation.error('reason')}
                    </label>
                    <p className="text-xs text-muted-foreground">
                        {existing || requiresApproval(type, purpose)
                            ? 'Requires Manager approval before execution.'
                            : transfer
                              ? 'Record dispatch and confirm receipt at the destination when it arrives.'
                              : 'Records a completed routine withdrawal.'}{' '}
                        New connected movements use current ledger quantities.
                    </p>
                </div>
                <DialogFooter className="border-t p-4">
                    <Button variant="outline" onClick={() => setConfirm(true)}>
                        Cancel
                    </Button>
                    <Button onClick={submit}>
                        {existing
                            ? 'Resubmit for review'
                            : requiresApproval(type, purpose)
                              ? 'Submit for approval'
                              : transfer
                                ? 'Record dispatch'
                                : 'Record withdrawal'}
                    </Button>
                </DialogFooter>
                <ConfirmationDialog
                    tone="positive"
                    open={pendingSave !== null}
                    title="Confirm stock movement?"
                    description="Save this movement with the displayed quantities and approval requirements?"
                    cancelLabel="Keep editing"
                    confirmLabel="Confirm & save"
                    onCancel={() => setPendingSave(null)}
                    onConfirm={() => {
                        if (pendingSave) {
                            onSave(pendingSave);
                            setPendingSave(null);
                        }
                    }}
                />
                <ConfirmationDialog
                    open={confirm}
                    title="Discard movement draft?"
                    description="Your unsaved changes will be lost. This action cannot be undone."
                    onCancel={() => setConfirm(false)}
                    onConfirm={onCancel}
                />
            </DialogContent>
        </Dialog>
    );
}

function MovementReview({
    movement: m,
    onClose,
    onReview,
}: {
    movement: Movement;
    onClose: () => void;
    onReview: (
        decision: 'Approved' | 'Returned' | 'Rejected',
        remarks: string,
    ) => void;
}) {
    const { name } = useInventoryWorkspace();
    const [remarks, setRemarks] = useState(''),
        [confirmation, setConfirmation] = useState<
            'reject' | 'discard' | 'approve' | 'return' | null
        >(null);
    const validation = useFieldValidation(),
        heading = useRef<HTMLHeadingElement>(null);
    function decide(decision: 'Approved' | 'Returned' | 'Rejected') {
        if (decision !== 'Approved' && !remarks.trim()) {
            validation.fail({
                remarks:
                    'Provide a reason for ' +
                    (decision === 'Returned' ? 'returning' : 'rejecting') +
                    ' this movement.',
            });
            return;
        }
        if (decision === 'Rejected') {
            setConfirmation('reject');
            return;
        }
        setConfirmation(decision === 'Approved' ? 'approve' : 'return');
    }
    function close() {
        if (remarks.trim()) setConfirmation('discard');
        else onClose();
    }
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) close();
            }}
        >
            <DialogContent
                className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
                onOpenAutoFocus={(e) => {
                    e.preventDefault();
                    heading.current?.focus({ preventScroll: true });
                }}
            >
                <DialogHeader className="shrink-0 border-b px-4 py-3 pr-12">
                    <div className="flex items-center gap-3 text-left">
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                            <ClipboardCheck size={21} />
                        </span>
                        <div>
                            <DialogTitle
                                ref={heading}
                                tabIndex={-1}
                                className="outline-none"
                            >
                                Review stock movement
                            </DialogTitle>
                            <DialogDescription>
                                {m.id} · {m.type}
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
                    <DetailsSection
                        title="Movement information"
                        icon={ArrowLeftRight}
                    >
                        <DetailsGrid
                            fields={[
                                ['Date', m.date],
                                [
                                    'Status',
                                    <DetailsStatus tone="warning">
                                        Pending approval
                                    </DetailsStatus>,
                                ],
                                ['Warehouse', m.warehouse],
                                ...(m.destination
                                    ? [
                                          ['Destination', m.destination] as [
                                              string,
                                              string,
                                          ],
                                      ]
                                    : []),
                                ['External reference', m.reference || '—'],
                                ['Reason', m.reason],
                                ['Withdrawal purpose', m.purpose ?? '—'],
                            ]}
                        />
                    </DetailsSection>
                    <DetailsSection
                        title="Product lines"
                        icon={SlidersHorizontal}
                    >
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="text-xs text-muted-foreground">
                                    <tr>
                                        <th scope="col" className="pb-2">
                                            Product
                                        </th>
                                        {m.type === 'Stock Adjustment' && (
                                            <>
                                                <th
                                                    scope="col"
                                                    className="pb-2 text-right"
                                                >
                                                    Previous
                                                </th>
                                                <th
                                                    scope="col"
                                                    className="pb-2 text-right"
                                                >
                                                    Corrected
                                                </th>
                                            </>
                                        )}
                                        <th
                                            scope="col"
                                            className="pb-2 text-right"
                                        >
                                            {m.type === 'Stock Adjustment'
                                                ? 'Variance'
                                                : 'Quantity'}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {m.lines.map((l) => (
                                        <tr key={l.sku} className="border-t">
                                            <td className="py-2">
                                                <div className="flex items-center gap-2">
                                                    <ProductPhoto
                                                        sku={l.sku}
                                                        name={name(l.sku)}
                                                        className="size-9 border"
                                                    />
                                                    <div>
                                                        {name(l.sku)}
                                                        <p className="text-xs text-muted-foreground">
                                                            {l.sku}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            {m.type === 'Stock Adjustment' && (
                                                <>
                                                    <td className="text-right tabular-nums">
                                                        {l.previous ?? 0}
                                                    </td>
                                                    <td className="text-right tabular-nums">
                                                        {l.quantity}
                                                    </td>
                                                </>
                                            )}
                                            <td className="text-right tabular-nums">
                                                {quantity(m, l)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </DetailsSection>
                    <label className="grid gap-1.5 text-sm">
                        Review remarks
                        <textarea
                            {...validation.props('remarks')}
                            rows={2}
                            maxLength={500}
                            className="rounded-md border bg-background p-2"
                            value={remarks}
                            onChange={(e) => setRemarks(e.target.value)}
                            placeholder="Document your decision..."
                        />
                        {validation.error('remarks')}
                        <span className="text-xs text-muted-foreground">
                            Remarks are required for Return and Reject.
                        </span>
                    </label>
                    <p className="text-xs text-muted-foreground">
                        Approval posts connected movements immediately;
                        historical movements remain read-only for stock.
                    </p>
                </div>
                <DialogFooter className="shrink-0 flex-wrap border-t bg-card p-3">
                    <Button variant="outline" onClick={close}>
                        Cancel
                    </Button>
                    <Button
                        variant="outline"
                        className="text-destructive"
                        onClick={() => decide('Rejected')}
                    >
                        <XCircle size={16} />
                        Reject
                    </Button>
                    <Button
                        variant="outline"
                        onClick={() => decide('Returned')}
                    >
                        <Undo2 size={16} />
                        Return
                    </Button>
                    <Button onClick={() => decide('Approved')}>
                        <Check size={16} />
                        Approve
                    </Button>
                </DialogFooter>
                <ConfirmationDialog
                    open={confirmation !== null}
                    tone={
                        confirmation === 'approve' ? 'positive' : 'destructive'
                    }
                    title={
                        confirmation === 'discard'
                            ? 'Discard review remarks?'
                            : 'Confirm movement review?'
                    }
                    description={
                        confirmation === 'discard'
                            ? 'Unsaved remarks will be lost.'
                            : confirmation === 'approve'
                              ? 'Approve this movement and post its stock effect?'
                              : 'Save this review decision and its remarks?'
                    }
                    confirmLabel={
                        confirmation === 'discard'
                            ? 'Discard changes'
                            : 'Confirm review'
                    }
                    onCancel={() => setConfirmation(null)}
                    onConfirm={() => {
                        const action = confirmation;
                        setConfirmation(null);
                        if (action === 'discard') onClose();
                        else if (action)
                            onReview(
                                action === 'approve'
                                    ? 'Approved'
                                    : action === 'return'
                                      ? 'Returned'
                                      : 'Rejected',
                                remarks,
                            );
                    }}
                />
            </DialogContent>
        </Dialog>
    );
}

function TransferReceipt({
    movement: m,
    onClose,
    onReceive,
}: {
    movement: Movement;
    onClose: () => void;
    onReceive: (reference: string) => void;
}) {
    const { name } = useInventoryWorkspace();
    const [confirmReceipt, setConfirmReceipt] = useState(false);
    const [reference, setReference] = useState(''),
        [checked, setChecked] = useState(false),
        [discard, setDiscard] = useState(false);
    const v = useFieldValidation(),
        heading = useRef<HTMLHeadingElement>(null);
    function close() {
        if (reference.trim() || checked) setDiscard(true);
        else onClose();
    }
    function submit() {
        const errors: Record<string, string> = {};
        if (!reference.trim())
            errors.reference = 'Enter the destination receipt reference.';
        if (!checked)
            errors.checked =
                'Confirm that all listed quantities were received.';
        if (Object.keys(errors).length) {
            v.fail(errors);
            return;
        }
        setConfirmReceipt(true);
    }
    return (
        <Dialog
            open
            onOpenChange={(o) => {
                if (!o) close();
            }}
        >
            <DialogContent
                className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
                onOpenAutoFocus={(e) => {
                    e.preventDefault();
                    heading.current?.focus({ preventScroll: true });
                }}
            >
                <DialogHeader className="shrink-0 border-b px-4 py-3 pr-12">
                    <div className="flex items-center gap-3 text-left">
                        <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                            <PackageCheck size={21} />
                        </span>
                        <div>
                            <DialogTitle
                                ref={heading}
                                tabIndex={-1}
                                className="outline-none"
                            >
                                Confirm transfer receipt
                            </DialogTitle>
                            <DialogDescription>
                                {m.id} · Stock transfer
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                    <DetailsSection
                        title="Transfer information"
                        icon={ArrowLeftRight}
                    >
                        <DetailsGrid
                            fields={[
                                ['Source', m.warehouse],
                                ['Destination', m.destination],
                                ['Dispatch date', m.date],
                                [
                                    'Status',
                                    <DetailsStatus tone="info">
                                        In transit
                                    </DetailsStatus>,
                                ],
                            ]}
                        />
                    </DetailsSection>
                    <DetailsSection
                        title="Dispatched products"
                        icon={PackageCheck}
                    >
                        {m.lines.map((l) => (
                            <div
                                key={l.sku}
                                className="flex items-center gap-3 border-b py-2 last:border-0"
                            >
                                <ProductPhoto
                                    sku={l.sku}
                                    name={name(l.sku)}
                                    className="size-9 border"
                                />
                                <div className="flex-1 text-sm">
                                    {name(l.sku)}
                                    <p className="text-xs text-muted-foreground">
                                        {l.sku}
                                    </p>
                                </div>
                                <span className="text-sm tabular-nums">
                                    {l.quantity} units
                                </span>
                            </div>
                        ))}
                    </DetailsSection>
                    <label className="grid gap-1 text-sm">
                        Destination receipt reference *
                        <Input
                            {...v.props('reference')}
                            required
                            value={reference}
                            onChange={(e) => setReference(e.target.value)}
                        />
                        {v.error('reference')}
                    </label>
                    <label className="flex items-start gap-2 text-sm">
                        <input
                            id={v.props('checked').id}
                            aria-invalid={!!v.errors.checked}
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                                setChecked(e.target.checked);
                                v.clear('checked');
                            }}
                        />
                        I confirm all listed quantities were received at the
                        destination.
                    </label>
                    {v.error('checked')}
                    <p className="text-xs text-muted-foreground">
                        Confirm only after the full quantity is received.
                        Confirmation adds stock to the destination.
                    </p>
                </div>
                <DialogFooter className="shrink-0 border-t bg-card p-3">
                    <Button variant="outline" onClick={close}>
                        Cancel
                    </Button>
                    <Button onClick={submit}>
                        <Check size={16} />
                        Confirm receipt
                    </Button>
                </DialogFooter>
                <ConfirmationDialog
                    tone="positive"
                    open={confirmReceipt}
                    title="Confirm transfer receipt?"
                    description="Confirm that all displayed quantities arrived at the destination. Stock will be credited once."
                    cancelLabel="Keep editing"
                    confirmLabel="Confirm receipt"
                    onCancel={() => setConfirmReceipt(false)}
                    onConfirm={() => {
                        setConfirmReceipt(false);
                        onReceive(reference);
                    }}
                />
                <ConfirmationDialog
                    open={discard}
                    title="Discard receipt draft?"
                    description="Unsaved receipt information will be lost."
                    onCancel={() => setDiscard(false)}
                    onConfirm={onClose}
                />
            </DialogContent>
        </Dialog>
    );
}
