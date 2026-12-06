import TableRowActions from '@/components/table-row-actions';
import DetailsDialog, {
    DetailsSection,
    DetailsGrid,
} from '@/components/details-dialog';
import { useFieldValidation } from '@/components/field-validation';
import ConfirmationDialog from '@/components/confirmation-dialog';
import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import {
    ArrowLeft,
    Warehouse as WarehouseIcon,
    CircleCheck,
    Package,
    Boxes,
    Plus,
    Eye,
    Pencil,
    Download,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';
import KpiGrid from '@/components/kpi-grid';
import TableToolbar from '@/components/table-toolbar';
import type { ToolbarField } from '@/components/table-toolbar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';
import { useInventoryWorkspace } from '@/hooks/use-inventory-workspace';
import type { Branch } from '@/lib/branch-demo';
import { warehouseCode, warehouseTypes } from '@/lib/warehouse-demo';
import type { Warehouse } from '@/lib/warehouse-demo';
import {
    canManageInventory,
    useWorkspacePreview,
} from '@/lib/workspace-preview';

const defaults = { branch: 'all', type: 'all', status: 'all' };
const options = (values: readonly string[], label: string) => [
    { value: 'all', label },
    ...values.map((value) => ({ value, label: value })),
];
const sorts = [
    { value: 'name', label: 'Warehouse name (A–Z)' },
    { value: 'reverse', label: 'Warehouse name (Z–A)' },
    { value: 'products', label: 'Most stored products' },
    { value: 'high', label: 'Highest stock quantity' },
    { value: 'low', label: 'Lowest stock quantity' },
    { value: 'newest', label: 'Newest first' },
];
const control = 'h-9 w-full rounded-md border bg-background px-2 text-sm';
function Status({ value }: { value: Warehouse['status'] }) {
    return (
        <span
            className={
                'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs whitespace-nowrap ' +
                (value === 'Active'
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'bg-muted text-muted-foreground')
            }
        >
            <span className="size-1.5 rounded-full bg-current" />
            {value}
        </span>
    );
}

export default function Warehouses() {
    const { role, canAccess } = useWorkspacePreview();
    return canAccess('/warehouses') ? (
        <Workspace key={role} canManage={canManageInventory(role)} />
    ) : (
        <main className="p-6">
            <Head title="Warehouses" />
            <p>Your role does not have access to this inventory page.</p>
            <Link href="/dashboard" className="text-primary">
                Dashboard
            </Link>
        </main>
    );
}
function Workspace({ canManage }: { canManage: boolean }) {
    const {
        loadWarehouses,
        loadBranches,
        warehouseProducts,
        warehouseUnits,
        mutate,
    } = useInventoryWorkspace();
    const [records, setRecords] = useState(loadWarehouses),
        [branches] = useState(() => loadBranches().branches);
    const [search, setSearch] = useState(''),
        [filters, setFilters] = useState<Record<string, string>>(defaults),
        [sort, setSort] = useState('name'),
        [page, setPage] = useState(1);
    const [editor, setEditor] = useState<Warehouse | null>(null),
        [selected, setSelected] = useState<Warehouse | null>(null),
        [notice, setNotice] = useState('');
    const branchName = (id: number) =>
        branches.find((b) => b.id === id)?.name ?? 'Unassigned';
    const fields: ToolbarField[] = [
        {
            name: 'branch',
            label: 'Branch',
            type: 'select',
            options: [
                { value: 'all', label: 'All branches' },
                ...branches.map((b) => ({
                    value: String(b.id),
                    label: b.name,
                })),
                { value: 'unassigned', label: 'Unassigned' },
            ],
        },
        {
            name: 'type',
            label: 'Warehouse type',
            type: 'select',
            options: options(warehouseTypes, 'All types'),
        },
        {
            name: 'status',
            label: 'Status',
            type: 'select',
            options: options(['Active', 'Inactive'], 'All statuses'),
        },
    ];
    const filtered = records
        .filter(
            (w) =>
                (
                    w.name +
                    ' ' +
                    warehouseCode(w.id) +
                    ' ' +
                    branchName(w.branchId) +
                    ' ' +
                    w.address
                )
                    .toLowerCase()
                    .includes(search.trim().toLowerCase()) &&
                (filters.branch === 'all' ||
                    filters.branch === String(w.branchId) ||
                    (filters.branch === 'unassigned' &&
                        !branches.some((b) => b.id === w.branchId))) &&
                (filters.type === 'all' || w.type === filters.type) &&
                (filters.status === 'all' || w.status === filters.status),
        )
        .sort((a, b) =>
            sort === 'reverse'
                ? b.name.localeCompare(a.name)
                : sort === 'products'
                  ? warehouseProducts(b.name).length -
                    warehouseProducts(a.name).length
                  : sort === 'high'
                    ? warehouseUnits(b.name) - warehouseUnits(a.name)
                    : sort === 'low'
                      ? warehouseUnits(a.name) - warehouseUnits(b.name)
                      : sort === 'newest'
                        ? b.id - a.id
                        : a.name.localeCompare(b.name),
        );
    const pageSize = 8,
        pages = Math.max(1, Math.ceil(filtered.length / pageSize)),
        current = Math.min(page, pages),
        visible = filtered.slice((current - 1) * pageSize, current * pageSize);
    const products = filtered.flatMap((w) => warehouseProducts(w.name));
    function add() {
        if (!canManage) return;
        setEditor({
            id: Math.max(0, ...records.map((w) => w.id)) + 1,
            name: '',
            branchId: branches.find((b) => b.status === 'Active')?.id ?? 0,
            type: 'Stockroom',
            address: '',
            status: 'Active',
            remarks: '',
        });
    }
    async function save(w: Warehouse) {
        if (!canManage) return;
        const existing = records.some((r) => r.id === w.id);
        try {
            const saved = await mutate(
                existing ? `warehouses/${w.id}` : 'warehouses',
                w,
                existing ? 'PATCH' : 'POST',
            );
            setRecords(saved.warehouses);
            setEditor(null);
            setNotice('Warehouse saved to PostgreSQL.');
        } catch (error) {
            setNotice(
                error instanceof Error
                    ? error.message
                    : 'Unable to save warehouse.',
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
                'Code',
                'Warehouse',
                'Branch',
                'Type',
                'Address',
                'Products',
                'Units',
                'Status',
            ],
            ...filtered.map((w) => [
                warehouseCode(w.id),
                w.name,
                branchName(w.branchId),
                w.type,
                w.address,
                warehouseProducts(w.name).length,
                warehouseUnits(w.name),
                w.status,
            ]),
        ];
        const url = URL.createObjectURL(
            new Blob([rows.map((r) => r.map(cell).join(',')).join('\n')], {
                type: 'text/csv;charset=utf-8',
            }),
        );
        const a = document.createElement('a');
        a.href = url;
        a.download = 'warehouses.csv';
        a.click();
        URL.revokeObjectURL(url);
    }
    return (
        <>
            <Head title="Warehouses" />
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <div className="mb-1 flex items-center gap-2">
                            <span className="text-xs font-semibold tracking-wide text-primary uppercase">
                                Inventory
                            </span>
                        </div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Warehouses
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Manage storage locations and inventory distribution.
                        </p>
                    </div>
                    {canManage ? (
                        <Button onClick={add}>
                            <Plus size={16} />
                            Add warehouse
                        </Button>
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
                            label: 'Total warehouses',
                            value: filtered.length,
                            detail: 'Matching storage locations',
                            icon: WarehouseIcon,
                            tone: 'info',
                        },
                        {
                            label: 'Active warehouses',
                            value: filtered.filter((w) => w.status === 'Active')
                                .length,
                            detail: 'Active locations',
                            icon: CircleCheck,
                            tone: 'positive',
                        },
                        {
                            label: 'Stored products',
                            value: new Set(products.map((p) => p.sku)).size,
                            detail: 'Distinct warehouse SKUs',
                            icon: Package,
                            tone: 'structure',
                        },
                        {
                            label: 'Units on hand',
                            value: products.reduce((n, p) => n + p.stock, 0),
                            detail: 'Browser stock ledger',
                            icon: Boxes,
                            tone: 'positive',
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
                            searchPlaceholder="Search warehouse, code or branch..."
                            fields={fields}
                            filters={filters}
                            defaults={defaults}
                            onFilter={(v) => {
                                setFilters(v);
                                setPage(1);
                            }}
                            sortOptions={sorts}
                            sort={sort}
                            defaultSort="name"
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
                            aria-label="Warehouses"
                            className="w-full min-w-[800px] text-left text-sm"
                        >
                            <thead className="bg-muted/40 text-xs text-muted-foreground">
                                <tr>
                                    {[
                                        'Warehouse',
                                        'Branch',
                                        'Products',
                                        'Units on hand',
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
                                {visible.map((w) => (
                                    <tr
                                        key={w.id}
                                        className="border-t transition-colors hover:bg-muted/25"
                                    >
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <span className="grid size-10 shrink-0 place-items-center rounded-md border bg-primary/10 text-primary">
                                                    <WarehouseIcon size={20} />
                                                </span>
                                                <div>
                                                    <p className="font-medium">
                                                        {w.name}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {warehouseCode(w.id)} ·{' '}
                                                        {w.type}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            {branchName(w.branchId)}
                                        </td>
                                        <td className="px-4 py-3 tabular-nums">
                                            {warehouseProducts(w.name).length}
                                        </td>
                                        <td className="px-4 py-3 font-medium tabular-nums">
                                            {warehouseUnits(w.name)}
                                        </td>
                                        <td className="px-4 py-3">
                                            <Status value={w.status} />
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <TableRowActions
                                                actions={[
                                                    {
                                                        label: 'View',
                                                        icon: Eye,
                                                        description:
                                                            'View ' + w.name,
                                                        onClick: () =>
                                                            setSelected(w),
                                                    },
                                                    ...(canManage
                                                        ? [
                                                              {
                                                                  label: 'Edit',
                                                                  icon: Pencil,
                                                                  description:
                                                                      'Edit ' +
                                                                      w.name,
                                                                  onClick: () =>
                                                                      setEditor(
                                                                          w,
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
                                            colSpan={6}
                                            className="py-16 text-center text-muted-foreground"
                                        >
                                            No matching warehouses.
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
                            {filtered.length} warehouses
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
                    Warehouse and stock totals use records from this browser
                    session.
                </p>
                {canManage && editor && (
                    <WarehouseForm
                        key={editor.id}
                        original={editor}
                        records={records}
                        branches={branches}
                        onSave={save}
                        onCancel={() => setEditor(null)}
                    />
                )}
                <DetailsDialog
                    open={selected !== null}
                    onClose={() => setSelected(null)}
                    title="Warehouse details"
                    description={
                        selected
                            ? selected.name + ' · ' + warehouseCode(selected.id)
                            : 'Warehouse details'
                    }
                    icon={WarehouseIcon}
                    actions={
                        selected && (
                            <Button asChild variant="outline">
                                <Link
                                    href={
                                        '/inventory?warehouse=' +
                                        encodeURIComponent(selected.name)
                                    }
                                >
                                    <Boxes size={16} />
                                    View stock
                                </Link>
                            </Button>
                        )
                    }
                >
                    {selected && (
                        <>
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    [
                                        'Stored products',
                                        warehouseProducts(selected.name).length,
                                    ],
                                    [
                                        'Units on hand',
                                        warehouseUnits(selected.name),
                                    ],
                                    [
                                        'Out of stock',
                                        warehouseProducts(selected.name).filter(
                                            (p) => p.stock === 0,
                                        ).length,
                                    ],
                                ].map(([label, value]) => (
                                    <div
                                        key={label}
                                        className="rounded-md border p-3"
                                    >
                                        <p className="text-xs text-muted-foreground">
                                            {label}
                                        </p>
                                        <p className="mt-1 text-xl font-semibold tabular-nums">
                                            {value}
                                        </p>
                                    </div>
                                ))}
                            </div>
                            <DetailsSection
                                title="Warehouse information"
                                icon={WarehouseIcon}
                            >
                                <DetailsGrid
                                    fields={[
                                        ['Code', warehouseCode(selected.id)],
                                        [
                                            'Branch',
                                            branchName(selected.branchId),
                                        ],
                                        ['Type', selected.type],
                                        ['Location', selected.address || '—'],
                                        [
                                            'Status',
                                            <Status value={selected.status} />,
                                        ],
                                    ]}
                                />
                            </DetailsSection>
                            <DetailsSection title="Remarks">
                                <p className="text-sm break-words whitespace-pre-wrap">
                                    {selected.remarks || '—'}
                                </p>
                            </DetailsSection>
                        </>
                    )}
                </DetailsDialog>
            </main>
        </>
    );
}
function WarehouseForm({
    original,
    records,
    branches,
    onSave,
    onCancel,
}: {
    original: Warehouse;
    records: Warehouse[];
    branches: Branch[];
    onSave: (w: Warehouse) => void;
    onCancel: () => void;
}) {
    const { warehouseProducts, warehouseUnits } = useInventoryWorkspace();
    const [pendingSave, setPendingSave] = useState<Warehouse | null>(null);
    const [draft, setDraft] = useState(original),
        [confirm, setConfirm] = useState(false);
    const validation = useFieldValidation();
    const existing = records.some((w) => w.id === original.id),
        locked = existing && warehouseProducts(original.name).length > 0;
    function update<K extends keyof Warehouse>(key: K, value: Warehouse[K]) {
        setDraft((d) => ({ ...d, [key]: value }));
    }
    function submit() {
        const name = draft.name.trim(),
            errors: Record<string, string> = {};
        if (!name) errors.name = 'Please fill out this field.';
        else if (
            records.some(
                (w) =>
                    w.id !== draft.id &&
                    w.name.trim().toLowerCase() === name.toLowerCase(),
            ) ||
            name.toLowerCase() === 'all warehouses'
        )
            errors.name = 'Choose a unique warehouse name.';
        if (!draft.address.trim())
            errors.address = 'Please fill out this field.';
        if (
            !branches.some(
                (b) =>
                    b.id === draft.branchId &&
                    (b.status === 'Active' ||
                        (existing && b.id === original.branchId)),
            )
        )
            errors.branchId = 'Please select a valid branch.';
        if (draft.status === 'Inactive' && warehouseUnits(original.name) > 0)
            errors.status =
                'Resolve remaining stock before deactivating this warehouse.';
        if (Object.keys(errors).length) {
            validation.fail(errors);
            return;
        }
        setPendingSave({
            ...draft,
            name,
            address: draft.address.trim(),
            remarks: draft.remarks.trim(),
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
                className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-2xl"
            >
                <DialogHeader className="border-b p-5 pr-12">
                    <DialogTitle className="flex items-center gap-2">
                        <WarehouseIcon size={20} className="text-primary" />
                        {existing ? 'Edit warehouse' : 'Add warehouse'}
                    </DialogTitle>
                    <DialogDescription>
                        Configure a storage location.
                    </DialogDescription>
                </DialogHeader>
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
                    <h3 className="text-sm font-semibold">
                        Warehouse information
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <label className="grid gap-1 text-sm">
                            Warehouse code
                            <Input
                                value={warehouseCode(draft.id)}
                                readOnly
                                className="bg-muted"
                            />
                        </label>
                        <label className="grid gap-1 text-sm">
                            Warehouse name
                            <Input
                                {...validation.props('name')}
                                required
                                value={draft.name}
                                readOnly={locked}
                                onChange={(e) => update('name', e.target.value)}
                            />
                            {validation.error('name')}
                            {locked && (
                                <span className="text-xs text-muted-foreground">
                                    Linked to inventory history; name is locked.
                                </span>
                            )}
                        </label>
                        <label className="grid gap-1 text-sm">
                            Assigned branch
                            <select
                                {...validation.props('branchId')}
                                required
                                className={control}
                                value={draft.branchId}
                                onChange={(e) =>
                                    update('branchId', Number(e.target.value))
                                }
                            >
                                <option value={0}>Select branch</option>
                                {branches
                                    .filter(
                                        (b) =>
                                            b.status === 'Active' ||
                                            (existing &&
                                                b.id === original.branchId),
                                    )
                                    .map((b) => (
                                        <option key={b.id} value={b.id}>
                                            {b.name}
                                        </option>
                                    ))}
                            </select>
                            {validation.error('branchId')}
                        </label>
                        <label className="grid gap-1 text-sm">
                            Warehouse type
                            <select
                                className={control}
                                value={draft.type}
                                onChange={(e) =>
                                    update(
                                        'type',
                                        e.target.value as Warehouse['type'],
                                    )
                                }
                            >
                                {warehouseTypes.map((t) => (
                                    <option key={t}>{t}</option>
                                ))}
                            </select>
                        </label>
                    </div>
                    <label className="grid gap-1 text-sm">
                        Location / address
                        <Input
                            {...validation.props('address')}
                            required
                            value={draft.address}
                            onChange={(e) => update('address', e.target.value)}
                        />
                        {validation.error('address')}
                    </label>
                    <div className="border-t pt-4">
                        <h3 className="mb-3 text-sm font-semibold">
                            Additional information
                        </h3>
                        <label className="grid gap-1 text-sm">
                            Status
                            <select
                                {...validation.props('status')}
                                className={control}
                                value={draft.status}
                                onChange={(e) =>
                                    update(
                                        'status',
                                        e.target.value as Warehouse['status'],
                                    )
                                }
                            >
                                <option>Active</option>
                                <option>Inactive</option>
                            </select>
                            {validation.error('status')}
                        </label>
                        <label className="mt-3 grid gap-1 text-sm">
                            Remarks (optional)
                            <textarea
                                className="min-h-20 rounded-md border bg-background p-2"
                                value={draft.remarks}
                                onChange={(e) =>
                                    update('remarks', e.target.value)
                                }
                            />
                        </label>
                    </div>
                </div>
                <DialogFooter className="border-t p-4">
                    <Button variant="outline" onClick={() => setConfirm(true)}>
                        Cancel
                    </Button>
                    <Button onClick={submit}>Save warehouse</Button>
                </DialogFooter>
                <ConfirmationDialog
                    tone="positive"
                    open={pendingSave !== null}
                    title="Save warehouse configuration?"
                    description="Apply these changes to this warehouse?"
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
                    title="Discard warehouse changes?"
                    description="Your unsaved changes will be lost. This action cannot be undone."
                    onCancel={() => setConfirm(false)}
                    onConfirm={onCancel}
                />
            </DialogContent>
        </Dialog>
    );
}
