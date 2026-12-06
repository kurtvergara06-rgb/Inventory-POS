import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import {
    ClipboardCheck,
    Clock,
    CircleCheck,
    TriangleAlert,
    Plus,
    Eye,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import KpiGrid from '@/components/kpi-grid';
import TableToolbar from '@/components/table-toolbar';
import TableRowActions from '@/components/table-row-actions';
import DetailsDialog, {
    DetailsSection,
    DetailsGrid,
    DetailsStatus,
} from '@/components/details-dialog';
import ConfirmationDialog from '@/components/confirmation-dialog';
import StockTools from '@/components/stock-tools';
import { useWorkspacePreview } from '@/lib/workspace-preview';
import { useInventoryWorkspace } from '@/hooks/use-inventory-workspace';
import type { StockCount, CountLine } from '@/lib/stock-count-demo';
const defaults = { status: 'all' };
const status = (s: StockCount['status']) => (
    <DetailsStatus
        tone={
            s === 'Completed'
                ? 'positive'
                : s === 'Rejected'
                  ? 'danger'
                  : 'warning'
        }
    >
        {s}
    </DetailsStatus>
);
export default function Count() {
    const { role, canAccess } = useWorkspacePreview();
    return canAccess('/stock-count') ? (
        <Workspace key={role} manager={role === 'Manager'} />
    ) : (
        <main className="p-6">
            <Link href="/dashboard">Dashboard</Link>
        </main>
    );
}
function Workspace({ manager }: { manager: boolean }) {
    const {
        loadCounts,
        submitCount,
        reviewCount,
        loadBaseCatalog,
        activeWarehouseNames,
        quantityAt,
    } = useInventoryWorkspace();
    const [confirmSubmit, setConfirmSubmit] = useState(false);
    const [rows, setRows] = useState(loadCounts),
        [search, setSearch] = useState(''),
        [filters, setFilters] = useState<Record<string, string>>(defaults),
        [sort, setSort] = useState('newest'),
        [page, setPage] = useState(1);
    const [editing, setEditing] = useState(false),
        [warehouse, setWarehouse] = useState(''),
        [snapshot, setSnapshot] = useState<Omit<CountLine, 'counted'>[]>([]),
        [quantities, setQuantities] = useState<Record<string, string>>({}),
        [reason, setReason] = useState(''),
        [selected, setSelected] = useState<StockCount | null>(null),
        [remarks, setRemarks] = useState(''),
        [error, setError] = useState(''),
        [confirm, setConfirm] = useState<
            'approve' | 'reject' | 'discard' | null
        >(null);
    const filtered = rows
        .filter(
            (r) =>
                (filters.status === 'all' || r.status === filters.status) &&
                [
                    r.id,
                    r.warehouse,
                    r.reason,
                    ...r.lines.map((l) => l.sku + ' ' + l.name),
                ]
                    .join(' ')
                    .toLowerCase()
                    .includes(search.trim().toLowerCase()),
        )
        .sort((a, b) =>
            sort === 'oldest'
                ? a.createdAt.localeCompare(b.createdAt)
                : b.createdAt.localeCompare(a.createdAt),
        );
    const pages = Math.max(1, Math.ceil(filtered.length / 10)),
        current = Math.min(page, pages),
        discrepancy = (r: StockCount) =>
            r.lines.filter((l) => l.counted !== l.expected).length;
    function choose(w: string) {
        setWarehouse(w);
        setQuantities({});
        setSnapshot(
            w
                ? loadBaseCatalog()
                      .filter((p) => p.active !== false)
                      .map((p) => ({
                          sku: p.sku,
                          name: p.name,
                          expected: quantityAt(p.sku, w),
                      }))
                : [],
        );
    }
    async function run(fn: () => Promise<unknown>) {
        try {
            await fn();
            setRows(loadCounts());
            setEditing(false);
            setSelected(null);
            setError('');
        } catch (e) {
            setError(
                e instanceof Error ? e.message : 'Unable to save stock count.',
            );
        }
    }
    const entered = snapshot
        .filter((l) => (quantities[l.sku] ?? '').trim() !== '')
        .map((l) => ({ ...l, counted: Number(quantities[l.sku]) }));
    return (
        <main className="space-y-4 p-4 md:p-6">
            <Head title="Stock Count" />
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="text-xs font-semibold text-primary uppercase">
                        Inventory
                    </p>
                    <h1 className="mt-1 text-2xl font-semibold tracking-tight">
                        Stock Count
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Compare physical counts with recorded warehouse stock.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button variant="outline" asChild>
                        <Link href="/inventory">Stock overview</Link>
                    </Button>
                    <StockTools path="/stock-count" />
                    {!manager && (
                        <Button
                            onClick={() => {
                                choose('');
                                setReason('');
                                setError('');
                                setEditing(true);
                            }}
                        >
                            <Plus size={16} />
                            New count
                        </Button>
                    )}
                </div>
            </header>
            <KpiGrid
                metrics={[
                    {
                        label: 'Total counts',
                        value: filtered.length,
                        detail: 'Matching records',
                        icon: ClipboardCheck,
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
                        label: 'Completed',
                        value: filtered.filter((r) => r.status === 'Completed')
                            .length,
                        detail: 'Posted or balanced',
                        icon: CircleCheck,
                        tone: 'positive',
                    },
                    {
                        label: 'Discrepancies',
                        value: filtered
                            .filter((r) => r.status === 'Pending approval')
                            .reduce((n, r) => n + discrepancy(r), 0),
                        detail: 'Pending item variances',
                        icon: TriangleAlert,
                        tone: 'warning',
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
                        searchPlaceholder="Search count, warehouse or SKU..."
                        fields={[
                            {
                                name: 'status',
                                label: 'Status',
                                type: 'select',
                                options: [
                                    'all',
                                    'Pending approval',
                                    'Completed',
                                    'Rejected',
                                ].map((value) => ({
                                    value,
                                    label: value === 'all' ? 'All' : value,
                                })),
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
                        ]}
                    />
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px] text-left text-sm">
                        <thead className="bg-muted/40 text-xs text-muted-foreground">
                            <tr>
                                {[
                                    'Reference',
                                    'Warehouse',
                                    'Date',
                                    'Counted SKUs',
                                    'Discrepancies',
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
                                        <td className="p-3">{r.warehouse}</td>
                                        <td className="p-3">
                                            {new Date(
                                                r.createdAt,
                                            ).toLocaleDateString('en-PH')}
                                        </td>
                                        <td className="p-3">
                                            {r.lines.length}
                                        </td>
                                        <td className="p-3">
                                            {discrepancy(r)}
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
                                        No stock counts recorded.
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
            {editing && (
                <DetailsDialog
                    open
                    onClose={() => setConfirm('discard')}
                    title="New stock count"
                    description="Enter only physically counted items. Blank quantities are not counted."
                    icon={ClipboardCheck}
                    actions={
                        <Button
                            disabled={
                                !warehouse || !entered.length || !reason.trim()
                            }
                            onClick={() => setConfirmSubmit(true)}
                        >
                            Submit count
                        </Button>
                    }
                >
                    <label className="grid gap-2 text-sm">
                        Warehouse
                        <select
                            className="h-9 rounded-md border bg-background px-2"
                            value={warehouse}
                            onChange={(e) => choose(e.target.value)}
                        >
                            <option value="">Select warehouse</option>
                            {activeWarehouseNames().map((w) => (
                                <option key={w}>{w}</option>
                            ))}
                        </select>
                    </label>
                    {warehouse && (
                        <DetailsSection title="Physical quantities">
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[440px] text-sm">
                                    <thead className="text-left text-xs text-muted-foreground">
                                        <tr>
                                            <th>Product</th>
                                            <th>Recorded</th>
                                            <th>Counted</th>
                                            <th>Variance</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {snapshot.map((l) => (
                                            <tr
                                                key={l.sku}
                                                className="border-t"
                                            >
                                                <td className="py-2">
                                                    {l.name}
                                                    <p className="text-xs text-muted-foreground">
                                                        {l.sku}
                                                    </p>
                                                </td>
                                                <td>{l.expected}</td>
                                                <td>
                                                    <input
                                                        aria-label={
                                                            'Counted ' + l.sku
                                                        }
                                                        type="number"
                                                        min="0"
                                                        step="1"
                                                        className="w-24 rounded border bg-background p-1"
                                                        value={
                                                            quantities[l.sku] ??
                                                            ''
                                                        }
                                                        onChange={(e) =>
                                                            setQuantities(
                                                                (q) => ({
                                                                    ...q,
                                                                    [l.sku]:
                                                                        e.target
                                                                            .value,
                                                                }),
                                                            )
                                                        }
                                                    />
                                                </td>
                                                <td>
                                                    {(
                                                        quantities[l.sku] ?? ''
                                                    ).trim()
                                                        ? Number(
                                                              quantities[l.sku],
                                                          ) - l.expected
                                                        : '—'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </DetailsSection>
                    )}
                    <label className="grid gap-2 text-sm">
                        Count reason
                        <textarea
                            maxLength={500}
                            className="rounded-md border bg-background p-2"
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
                    title="Stock count details"
                    description={selected.id}
                    icon={ClipboardCheck}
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
                                    Approve & post
                                </Button>
                            </>
                        ) : undefined
                    }
                >
                    <DetailsSection title="Count information">
                        <DetailsGrid
                            fields={[
                                ['Warehouse', selected.warehouse],
                                ['Status', status(selected.status)],
                                ['Reason', selected.reason],
                                ['Reviewed by', selected.reviewedBy ?? '—'],
                                [
                                    'Review remarks',
                                    selected.reviewRemarks || '—',
                                ],
                            ]}
                        />
                    </DetailsSection>
                    <DetailsSection title="Counted products">
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[420px] text-left text-sm">
                                <thead>
                                    <tr>
                                        <th>Product</th>
                                        <th>Recorded</th>
                                        <th>Counted</th>
                                        <th>Variance</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {selected.lines.map((l) => (
                                        <tr key={l.sku} className="border-t">
                                            <td className="py-2">
                                                {l.name}
                                                <p className="text-xs text-muted-foreground">
                                                    {l.sku}
                                                </p>
                                            </td>
                                            <td>{l.expected}</td>
                                            <td>{l.counted}</td>
                                            <td>{l.counted - l.expected}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </DetailsSection>
                    {manager && selected.status === 'Pending approval' && (
                        <label className="grid gap-2 text-sm">
                            Review remarks (required for rejection)
                            <textarea
                                maxLength={500}
                                className="rounded-md border bg-background p-2"
                                value={remarks}
                                onChange={(e) => setRemarks(e.target.value)}
                            />
                        </label>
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
                tone={confirm === 'approve' ? 'positive' : 'destructive'}
                title={
                    confirm === 'approve'
                        ? 'Approve stock count?'
                        : confirm === 'reject'
                          ? 'Reject stock count?'
                          : 'Discard count draft?'
                }
                description={
                    confirm === 'approve'
                        ? 'Post only the differences to the shared stock ledger. Changed inventory requires a fresh count.'
                        : confirm === 'reject'
                          ? 'Reject without changing inventory.'
                          : 'Unsaved quantities will be lost.'
                }
                cancelLabel="Cancel"
                confirmLabel="Confirm"
                onCancel={() => setConfirm(null)}
                onConfirm={() => {
                    const action = confirm;
                    setConfirm(null);
                    if (action === 'discard') {
                        setEditing(false);
                        return;
                    }
                    if (selected)
                        void run(() =>
                            reviewCount(
                                selected.id,
                                action === 'approve',
                                remarks,
                            ),
                        );
                }}
            />
            <ConfirmationDialog
                tone="positive"
                open={confirmSubmit}
                title="Submit physical count?"
                description="Submit the entered quantities for Manager review?"
                cancelLabel="Keep editing"
                confirmLabel="Submit count"
                onCancel={() => setConfirmSubmit(false)}
                onConfirm={() => {
                    setConfirmSubmit(false);
                    void run(() => submitCount(warehouse, entered, reason));
                }}
            />
            <p className="text-xs text-muted-foreground">
                Enter zero to record an empty stock count. Blank quantities are
                skipped.
            </p>
        </main>
    );
}
Count.layout = {
    breadcrumbs: [{ title: 'Stock Count', href: '/stock-count' }],
};
