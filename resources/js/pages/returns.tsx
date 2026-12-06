import { useCommerceWorkspace } from '@/hooks/use-commerce-workspace';
import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import {
    ArrowLeft,
    RotateCcw,
    Clock,
    CircleCheck,
    Wallet,
    Eye,
    ClipboardCheck,
    Plus,
    ChevronLeft,
    ChevronRight,
    Download,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import KpiGrid from '@/components/kpi-grid';
import TableToolbar from '@/components/table-toolbar';
import TableRowActions from '@/components/table-row-actions';
import DetailsDialog, {
    DetailsGrid,
    DetailsSection,
    DetailsStatus,
} from '@/components/details-dialog';
import ConfirmationDialog from '@/components/confirmation-dialog';
import {
    useCheckoutCashier,
    useWorkspacePreview,
} from '@/lib/workspace-preview';
import { saleMoney } from '@/lib/sales-demo';
import {
    eligibleSale,
    reservedQuantity,
    refundForQuantity,
} from '@/lib/returns-demo';
import type { ReturnRequest } from '@/lib/returns-demo';
const defaults = { status: 'all' };
const statuses = ['Pending approval', 'Approved', 'Rejected', 'Completed'];
const status = (s: string) => (
    <DetailsStatus
        tone={
            s === 'Completed'
                ? 'positive'
                : s === 'Rejected'
                  ? 'danger'
                  : s === 'Approved'
                    ? 'info'
                    : 'warning'
        }
    >
        {s}
    </DetailsStatus>
);
export default function Returns() {
    const { role, canAccess } = useWorkspacePreview();
    return canAccess('/returns') ? (
        <Workspace key={role} manager={role === 'Manager'} />
    ) : (
        <main className="p-6">
            <Link href="/dashboard">Dashboard</Link>
        </main>
    );
}
function Workspace({ manager }: { manager: boolean }) {
    const {
        loadSales,
        loadReturns,
        returnBranchId,
        createReturn,
        reviewReturn,
        completeReturn,
    } = useCommerceWorkspace();
    const [rows, setRows] = useState(loadReturns),
        [sales] = useState(loadSales),
        [query, setQuery] = useState(''),
        [filters, setFilters] = useState(defaults as Record<string, string>),
        [sort, setSort] = useState('newest'),
        [page, setPage] = useState(1);
    const [saleSearch, setSaleSearch] = useState('');
    const [creating, setCreating] = useState(false),
        [saleId, setSaleId] = useState(''),
        [qty, setQty] = useState<Record<string, string>>({}),
        [restock, setRestock] = useState<Record<string, boolean>>({}),
        [reason, setReason] = useState(''),
        [selected, setSelected] = useState<ReturnRequest | null>(null),
        [remarks, setRemarks] = useState(''),
        [reference, setReference] = useState(''),
        [error, setError] = useState(''),
        [confirm, setConfirm] = useState<
            'approve' | 'reject' | 'complete' | 'discard' | null
        >(null);
    const cashier = useCheckoutCashier();
    const branchId = returnBranchId(cashier),
        visible = rows.filter(
            (r) => manager || (branchId !== null && r.branchId === branchId),
        ),
        eligible = sales.filter(
            (s) =>
                eligibleSale(s, branchId) &&
                !rows.some(
                    (r) =>
                        r.saleId === s.id &&
                        (r.status === 'Pending approval' ||
                            r.status === 'Approved'),
                ) &&
                s.lines?.some(
                    (l) => reservedQuantity(rows, s.id, l.sku) < l.quantity,
                ),
        ),
        sale = eligible.find((s) => s.id === saleId);
    const filtered = visible
        .filter(
            (r) =>
                (filters.status === 'all' || r.status === filters.status) &&
                [r.id, r.saleId, r.cashierName, r.branchName, r.reason]
                    .join(' ')
                    .toLowerCase()
                    .includes(query.trim().toLowerCase()),
        )
        .sort((a, b) =>
            sort === 'highest'
                ? b.totalCents - a.totalCents
                : sort === 'oldest'
                  ? a.createdAt.localeCompare(b.createdAt)
                  : b.createdAt.localeCompare(a.createdAt),
        );
    const pages = Math.max(1, Math.ceil(filtered.length / 10)),
        current = Math.min(page, pages);
    const remaining = (sku: string, original: number) =>
        Math.max(0, original - reservedQuantity(rows, saleId, sku));
    const items = (sale?.lines ?? [])
        .filter((l) => Number(qty[l.sku]) > 0)
        .map((l) => ({
            sku: l.sku,
            quantity: Number(qty[l.sku]),
            restock: restock[l.sku] === true,
        }));
    const estimate = (sale?.lines ?? []).reduce(
        (n, l) =>
            n +
            refundForQuantity(
                l.netCents,
                l.quantity,
                reservedQuantity(rows, saleId, l.sku),
                Math.min(
                    remaining(l.sku, l.quantity),
                    Math.max(0, Number(qty[l.sku]) || 0),
                ),
            ),
        0,
    );
    async function run(fn: () => Promise<unknown>) {
        try {
            await fn();
            setRows(loadReturns());
            setCreating(false);
            setSelected(null);
            setError('');
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Unable to save return.');
        }
    }
    function exportCsv() {
        const lines = [
            [
                'Reference',
                'Original sale',
                'Requesting cashier',
                'Refunding cashier',
                'Branch',
                'Method',
                'Refund PHP',
                'Status',
                'Date',
            ],
            ...filtered.map((r) => [
                r.id,
                r.saleId,
                r.cashierName,
                r.refundCashierName ?? '',
                r.branchName,
                r.method,
                (r.totalCents / 100).toFixed(2),
                r.status,
                r.createdAt,
            ]),
        ];
        const csv = lines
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
        );
        const a = document.createElement('a');
        a.href = url;
        a.download = 'returns.csv';
        a.click();
        URL.revokeObjectURL(url);
    }
    function closeCreate() {
        if (saleId || reason || items.length) setConfirm('discard');
        else setCreating(false);
    }
    return (
        <main className="space-y-4 p-4 md:p-6">
            <Head title="Returns & Refunds" />
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="text-xs font-semibold text-primary uppercase">
                        Commerce / Sales
                    </p>
                    <h1 className="mt-1 text-2xl font-semibold">
                        Returns & Refunds
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        {manager
                            ? 'Review return requests and monitor completed refunds.'
                            : 'Find original receipts at your branch and complete approved refunds.'}
                    </p>
                </div>
                {manager ? (
                    <Button variant="outline" asChild>
                        <Link href="/dashboard">
                            <ArrowLeft size={16} />
                            Dashboard
                        </Link>
                    </Button>
                ) : (
                    <Button
                        disabled={branchId === null}
                        onClick={() => {
                            setSaleId('');
                            setSaleSearch('');
                            setQty({});
                            setRestock({});
                            setReason('');
                            setError('');
                            setCreating(true);
                        }}
                    >
                        <Plus size={16} />
                        New return
                    </Button>
                )}
            </header>
            {!manager && branchId === null && (
                <p className="rounded-md border p-3 text-sm text-muted-foreground">
                    Open or resume your shift in{' '}
                    <Link href="/pos" className="text-primary underline">
                        POS
                    </Link>{' '}
                    to access same-branch returns.
                </p>
            )}
            <KpiGrid
                metrics={[
                    {
                        label: 'Return requests',
                        value: filtered.length,
                        detail: 'Matching records',
                        icon: RotateCcw,
                        tone: 'info',
                    },
                    {
                        label: 'Pending approval',
                        value: filtered.filter(
                            (r) => r.status === 'Pending approval',
                        ).length,
                        detail: 'Manager review',
                        icon: Clock,
                        tone: 'warning',
                    },
                    {
                        label: 'Approved returns',
                        value: filtered.filter((r) => r.status === 'Approved')
                            .length,
                        detail: 'Awaiting refund',
                        icon: CircleCheck,
                        tone: 'positive',
                    },
                    {
                        label: 'Refunded amount',
                        value: saleMoney(
                            filtered
                                .filter((r) => r.status === 'Completed')
                                .reduce((n, r) => n + r.totalCents, 0),
                        ),
                        detail: 'Recorded refunds',
                        icon: Wallet,
                        tone: 'positive',
                    },
                ]}
            />
            <section className="rounded-xl border bg-card">
                <div className="border-b p-3">
                    <TableToolbar
                        search={query}
                        onSearch={(v) => {
                            setQuery(v);
                            setPage(1);
                        }}
                        searchPlaceholder="Search return, sale or cashier..."
                        fields={[
                            {
                                name: 'status',
                                label: 'Status',
                                type: 'select',
                                options: [
                                    { value: 'all', label: 'All statuses' },
                                    ...statuses.map((value) => ({
                                        value,
                                        label: value,
                                    })),
                                ],
                            },
                        ]}
                        filters={filters}
                        defaults={defaults}
                        onFilter={(v) => {
                            setFilters(v);
                            setPage(1);
                        }}
                        sort={sort}
                        defaultSort="newest"
                        onSort={(v) => {
                            setSort(v);
                            setPage(1);
                        }}
                        sortOptions={[
                            { value: 'newest', label: 'Newest first' },
                            { value: 'oldest', label: 'Oldest first' },
                            { value: 'highest', label: 'Highest refund' },
                        ]}
                        actions={
                            manager ? (
                                <Button variant="outline" onClick={exportCsv}>
                                    <Download size={16} />
                                    Export
                                </Button>
                            ) : undefined
                        }
                    />
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px] text-left text-sm">
                        <thead className="bg-muted/40 text-xs text-muted-foreground">
                            <tr>
                                {[
                                    'Return reference',
                                    'Original sale',
                                    'Requested by',
                                    'Payment',
                                    'Amount',
                                    'Status',
                                    'Action',
                                ].map((h) => (
                                    <th key={h} className="p-3">
                                        {h}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {filtered
                                .slice((current - 1) * 10, current * 10)
                                .map((r) => (
                                    <tr key={r.id} className="border-t">
                                        <td className="max-w-48 p-3 break-all">
                                            {r.id}
                                        </td>
                                        <td className="max-w-48 p-3 break-all">
                                            {r.saleId}
                                        </td>
                                        <td className="p-3">{r.cashierName}</td>
                                        <td className="p-3">{r.method}</td>
                                        <td className="p-3 tabular-nums">
                                            {saleMoney(r.totalCents)}
                                        </td>
                                        <td className="p-3">
                                            {status(r.status)}
                                        </td>
                                        <td className="p-3">
                                            <TableRowActions
                                                actions={[
                                                    {
                                                        label:
                                                            manager &&
                                                            r.status ===
                                                                'Pending approval'
                                                                ? 'Review'
                                                                : !manager &&
                                                                    r.status ===
                                                                        'Approved'
                                                                  ? 'Refund'
                                                                  : 'View',
                                                        icon:
                                                            manager &&
                                                            r.status ===
                                                                'Pending approval'
                                                                ? ClipboardCheck
                                                                : Eye,
                                                        onClick: () => {
                                                            setSelected(r);
                                                            setRemarks('');
                                                            setReference('');
                                                            setError('');
                                                        },
                                                    },
                                                ]}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            {!filtered.length && (
                                <tr>
                                    <td
                                        colSpan={7}
                                        className="py-12 text-center text-muted-foreground"
                                    >
                                        No matching return requests.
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
                            variant="outline"
                            size="icon"
                            disabled={current === 1}
                            onClick={() => setPage(current - 1)}
                            aria-label="Previous page"
                        >
                            <ChevronLeft size={16} />
                        </Button>
                        Page {current} of {pages}
                        <Button
                            variant="outline"
                            size="icon"
                            disabled={current === pages}
                            onClick={() => setPage(current + 1)}
                            aria-label="Next page"
                        >
                            <ChevronRight size={16} />
                        </Button>
                    </div>
                </footer>
            </section>
            {creating && (
                <DetailsDialog
                    open
                    onClose={closeCreate}
                    title="New return request"
                    description="Use the original recorded sale and confirm the condition of each item."
                    icon={RotateCcw}
                    actions={
                        <Button
                            disabled={!sale || !items.length || !reason.trim()}
                            onClick={() =>
                                run(() =>
                                    createReturn(
                                        cashier,
                                        saleId,
                                        items,
                                        reason,
                                    ),
                                )
                            }
                        >
                            Submit request
                        </Button>
                    }
                >
                    <DetailsSection title="Original transaction">
                        <label className="grid gap-2 text-sm">
                            Find receipt
                            <input
                                className="h-9 rounded-md border bg-background px-2"
                                placeholder="Enter sale reference"
                                value={saleSearch}
                                onChange={(e) => setSaleSearch(e.target.value)}
                            />
                        </label>
                        <label className="mt-2 grid gap-2 text-sm">
                            Select sale
                            <select
                                className="h-10 rounded-md border bg-background px-2"
                                value={saleId}
                                onChange={(e) => {
                                    setSaleId(e.target.value);
                                    setQty({});
                                    setRestock({});
                                }}
                            >
                                <option value="">Select original sale</option>
                                {eligible
                                    .filter(
                                        (s) =>
                                            s.id === saleId ||
                                            s.id
                                                .toLowerCase()
                                                .includes(
                                                    saleSearch
                                                        .trim()
                                                        .toLowerCase(),
                                                ),
                                    )
                                    .map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.id} · {saleMoney(s.totalCents)}
                                        </option>
                                    ))}
                            </select>
                        </label>
                        {!eligible.length && (
                            <p className="mt-2 text-xs text-muted-foreground">
                                No eligible remaining sales at this branch.
                                Check the receipt and existing return requests.
                            </p>
                        )}
                    </DetailsSection>
                    {sale && (
                        <DetailsSection title="Returned products">
                            {sale.lines?.map((l) => (
                                <div
                                    key={l.sku}
                                    className="grid gap-2 border-b py-3 last:border-0 sm:grid-cols-2"
                                >
                                    <div>
                                        <p className="text-sm font-medium">
                                            {l.name}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {l.sku} ·{' '}
                                            {remaining(l.sku, l.quantity)}{' '}
                                            returnable · Original paid{' '}
                                            {saleMoney(l.netCents)}
                                        </p>
                                    </div>
                                    <label className="grid gap-1 text-xs">
                                        Quantity
                                        <input
                                            type="number"
                                            min="0"
                                            max={remaining(l.sku, l.quantity)}
                                            step="1"
                                            className="h-9 rounded border bg-background px-2"
                                            value={qty[l.sku] ?? ''}
                                            onChange={(e) =>
                                                setQty((v) => ({
                                                    ...v,
                                                    [l.sku]: e.target.value,
                                                }))
                                            }
                                        />
                                    </label>
                                    <label className="flex items-center gap-2 text-xs">
                                        <input
                                            type="checkbox"
                                            checked={restock[l.sku] === true}
                                            onChange={(e) =>
                                                setRestock((v) => ({
                                                    ...v,
                                                    [l.sku]: e.target.checked,
                                                }))
                                            }
                                        />
                                        Inspected and sellable (restore stock)
                                    </label>
                                </div>
                            ))}
                            <p className="mt-3 font-semibold">
                                Estimated refund: {saleMoney(estimate)}
                            </p>
                        </DetailsSection>
                    )}
                    <label className="grid gap-2 text-sm">
                        Return reason
                        <textarea
                            className="rounded-md border bg-background p-2"
                            maxLength={300}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                        />
                    </label>
                    {error && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}
                </DetailsDialog>
            )}
            {selected && (
                <DetailsDialog
                    open
                    onClose={() => setSelected(null)}
                    title="Return details"
                    description={selected.id}
                    icon={RotateCcw}
                    actions={
                        manager && selected.status === 'Pending approval' ? (
                            <>
                                <Button
                                    variant="destructive"
                                    onClick={() => setConfirm('reject')}
                                >
                                    Reject
                                </Button>
                                <Button onClick={() => setConfirm('approve')}>
                                    Approve
                                </Button>
                            </>
                        ) : !manager && selected.status === 'Approved' ? (
                            <Button onClick={() => setConfirm('complete')}>
                                Complete refund
                            </Button>
                        ) : undefined
                    }
                >
                    <DetailsSection title="Request information">
                        <DetailsGrid
                            fields={[
                                ['Original sale', selected.saleId],
                                [
                                    'Original sale cashier',
                                    sales.find((s) => s.id === selected.saleId)
                                        ?.cashier ?? '—',
                                ],
                                ['Requesting cashier', selected.cashierName],
                                [
                                    'Refunding cashier',
                                    selected.refundCashierName ?? '—',
                                ],
                                ['Reviewed by', selected.reviewedBy ?? '—'],
                                ['Branch', selected.branchName],
                                ['Status', status(selected.status)],
                                ['Original payment', selected.method],
                                ['Reason', selected.reason],
                                [
                                    'Refund total',
                                    saleMoney(selected.totalCents),
                                ],
                                [
                                    'Review remarks',
                                    selected.reviewRemarks || '—',
                                ],
                                [
                                    'Completed at',
                                    selected.completedAt
                                        ? new Date(
                                              selected.completedAt,
                                          ).toLocaleString('en-PH')
                                        : '—',
                                ],
                                [
                                    'Refund reference',
                                    selected.refundReference ?? '—',
                                ],
                            ]}
                        />
                    </DetailsSection>
                    <DetailsSection title="Returned products">
                        {selected.lines.map((l) => (
                            <div
                                key={l.sku}
                                className="flex justify-between gap-3 border-b py-2 text-sm last:border-0"
                            >
                                <div>
                                    {l.name}
                                    <p className="text-xs text-muted-foreground">
                                        {l.quantity} units ·{' '}
                                        {l.restock
                                            ? 'Restore sellable stock'
                                            : 'Do not restore stock'}
                                    </p>
                                </div>
                                <strong>{saleMoney(l.refundCents)}</strong>
                            </div>
                        ))}
                    </DetailsSection>
                    {manager && selected.status === 'Pending approval' && (
                        <label className="grid gap-2 text-sm">
                            Review remarks (required for rejection)
                            <textarea
                                className="rounded-md border bg-background p-2"
                                maxLength={300}
                                value={remarks}
                                onChange={(e) => setRemarks(e.target.value)}
                            />
                        </label>
                    )}
                    {!manager && selected.status === 'Approved' && (
                        <>
                            {selected.method !== 'Cash' ? (
                                <label className="grid gap-2 text-sm">
                                    External refund reference
                                    <input
                                        className="h-9 rounded-md border bg-background px-2"
                                        maxLength={100}
                                        value={reference}
                                        onChange={(e) =>
                                            setReference(e.target.value)
                                        }
                                    />
                                </label>
                            ) : (
                                <p className="text-sm">
                                    The refund will decrease the expected cash
                                    of your current open shift.
                                </p>
                            )}
                            <p className="text-xs text-muted-foreground">
                                No real refund is processed by this application.
                            </p>
                        </>
                    )}
                    {error && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}
                </DetailsDialog>
            )}
            <ConfirmationDialog
                open={confirm !== null}
                tone={
                    confirm === 'approve' || confirm === 'complete'
                        ? 'positive'
                        : 'destructive'
                }
                title={
                    confirm === 'discard'
                        ? 'Discard draft?'
                        : confirm === 'approve'
                          ? 'Approve return?'
                          : confirm === 'reject'
                            ? 'Reject return?'
                            : 'Confirm simulated refund?'
                }
                description={
                    confirm === 'discard'
                        ? 'Unsaved return details will be lost.'
                        : confirm === 'approve'
                          ? 'Authorize an eligible cashier at the original branch to complete this return.'
                          : confirm === 'reject'
                            ? 'Reject this request without posting stock or cash effects.'
                            : 'Record the approved refund and eligible stock effects together. No real money is transferred.'
                }
                cancelLabel="Cancel"
                confirmLabel="Confirm"
                onCancel={() => setConfirm(null)}
                onConfirm={() => {
                    const action = confirm;
                    setConfirm(null);
                    if (action === 'discard') {
                        setCreating(false);
                        return;
                    }
                    if (!selected) return;
                    void run(async () => {
                        if (action === 'complete')
                            await completeReturn(
                                cashier,
                                selected.id,
                                reference,
                            );
                        else if (action === 'approve' || action === 'reject')
                            await reviewReturn(
                                selected.id,
                                action === 'approve',
                                remarks,
                            );
                    });
                }}
            />
            <p className="text-xs text-muted-foreground">
                Returns are stored in PostgreSQL. Damaged goods do not increase
                sellable stock.
            </p>
        </main>
    );
}
Returns.layout = {
    breadcrumbs: [{ title: 'Returns & Refunds', href: '/returns' }],
};
