import { usePurchasingWorkspace } from '@/hooks/use-purchasing-workspace';
import { Head, Link } from '@inertiajs/react';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
    Truck,
    Building2,
    Contact,
    Wallet,
    ShoppingBag,
    CircleCheck,
    CircleMinus,
    Plus,
    Eye,
    Pencil,
    Download,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';
import KpiGrid from '@/components/kpi-grid';
import TableToolbar from '@/components/table-toolbar';
import TableRowActions from '@/components/table-row-actions';
import DetailsDialog, {
    DetailsSection,
    DetailsGrid,
    DetailsStatus,
} from '@/components/details-dialog';
import ConfirmationDialog from '@/components/confirmation-dialog';
import { useFieldValidation } from '@/components/field-validation';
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
    nextId,
    paymentTerms,
    supplierOrders,
    openOrder,
    orderStatus,
    total,
} from '@/lib/purchasing-demo';
import type { Data, Supplier } from '@/lib/purchasing-demo';
import { useWorkspacePreview } from '@/lib/workspace-preview';
const defaults = { status: 'all', terms: 'all', orders: 'all' };
const options = (values: string[], label: string) => [
    { value: 'all', label },
    ...values.map((value) => ({ value, label: value })),
];
const cash = (n: number) =>
    new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(n);
const control = 'h-9 w-full rounded-md border bg-background px-3 text-sm';
const status = (s: Supplier) => (
    <DetailsStatus tone={s.status === 'Active' ? 'positive' : 'neutral'}>
        {s.status}
    </DetailsStatus>
);
export default function Suppliers() {
    const { canAccess } = useWorkspacePreview();
    return canAccess('/suppliers') ? (
        <Workspace />
    ) : (
        <main className="p-6">
            <Head title="Suppliers" />
            <p>This workspace is only available in Manager preview.</p>
            <Link href="/dashboard" className="text-primary">
                Dashboard
            </Link>
        </main>
    );
}
function Workspace() {
    const { load, saveSupplier } = usePurchasingWorkspace();
    const [data, setData] = useState(load),
        [search, setSearch] = useState(''),
        [filters, setFilters] = useState<Record<string, string>>(defaults),
        [sort, setSort] = useState('name'),
        [page, setPage] = useState(1),
        [editor, setEditor] = useState<Supplier | null>(null),
        [selected, setSelected] = useState<Supplier | null>(null),
        [notice, setNotice] = useState('');
    const records = data.supplierRecords,
        open = (s: Supplier) =>
            supplierOrders(data, s).filter((o) => openOrder(data, o)).length;
    const filtered = records
        .filter(
            (s) =>
                [s.name, s.code, s.email, s.contact, s.phone]
                    .join(' ')
                    .toLowerCase()
                    .includes(search.trim().toLowerCase()) &&
                (filters.status === 'all' || s.status === filters.status) &&
                (filters.terms === 'all' || s.terms === filters.terms) &&
                (filters.orders === 'all' ||
                    (filters.orders === 'with' ? open(s) > 0 : open(s) === 0)),
        )
        .sort((a, b) =>
            sort === 'reverse'
                ? b.name.localeCompare(a.name)
                : sort === 'newest'
                  ? Number(b.id.split('-')[1]) - Number(a.id.split('-')[1])
                  : sort === 'oldest'
                    ? Number(a.id.split('-')[1]) - Number(b.id.split('-')[1])
                    : sort === 'orders'
                      ? open(b) - open(a)
                      : a.name.localeCompare(b.name),
        );
    const size = 8,
        pages = Math.max(1, Math.ceil(filtered.length / size)),
        current = Math.min(page, pages);
    function add() {
        const id = nextId('SUP', records);
        setEditor({
            id,
            code: id,
            name: '',
            tin: '',
            address: '',
            contact: '',
            phone: '',
            email: '',
            terms: '',
            leadTime: '',
            remarks: '',
            status: 'Active',
        });
    }
    async function save(s: Supplier) {
        try {
            const saved = await saveSupplier(s);
            setData(saved);
            setEditor(null);
            setNotice('Supplier saved to PostgreSQL.');
        } catch (error) {
            setNotice(
                error instanceof Error
                    ? error.message
                    : 'Unable to save supplier.',
            );
        }
    }
    function exportCsv() {
        const rows = [
            [
                'Code',
                'Supplier',
                'Contact',
                'Email',
                'Phone',
                'Payment terms',
                'Open orders',
                'Status',
            ],
            ...filtered.map((s) => [
                s.code,
                s.name,
                s.contact,
                s.email,
                s.phone,
                s.terms,
                String(open(s)),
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
        );
        const link = document.createElement('a');
        link.href = url;
        link.download = 'suppliers.csv';
        link.click();
        URL.revokeObjectURL(url);
    }
    return (
        <main className="space-y-4 p-6">
            <Head title="Suppliers" />
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2 text-xs font-medium text-primary">
                        PURCHASING{' '}
                    </div>
                    <h1 className="mt-2 text-2xl font-semibold tracking-tight">
                        Suppliers
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Manage supplier information and purchasing
                        relationships.
                    </p>
                </div>
                <Button onClick={add}>
                    <Plus size={16} />
                    Add supplier
                </Button>
            </header>
            <KpiGrid
                metrics={[
                    {
                        label: 'Total suppliers',
                        value: records.length,
                        detail: 'Supplier records',
                        icon: Truck,
                        tone: 'info',
                    },
                    {
                        label: 'Active suppliers',
                        value: records.filter((s) => s.status === 'Active')
                            .length,
                        detail: 'Available for new orders',
                        icon: CircleCheck,
                        tone: 'positive',
                    },
                    {
                        label: 'Inactive suppliers',
                        value: records.filter((s) => s.status === 'Inactive')
                            .length,
                        detail: 'Not available for new orders',
                        icon: CircleMinus,
                        tone: 'warning',
                    },
                    {
                        label: 'Open purchase orders',
                        value: data.orders.filter((o) => openOrder(data, o))
                            .length,
                        detail: 'Authorized outstanding orders',
                        icon: ShoppingBag,
                        tone: 'structure',
                    },
                ]}
            />
            {notice && (
                <p role="status" className="text-sm text-primary">
                    {notice}
                </p>
            )}
            <section className="overflow-hidden rounded-xl border bg-card">
                <div className="border-b p-3">
                    <TableToolbar
                        search={search}
                        onSearch={(v) => {
                            setSearch(v);
                            setPage(1);
                        }}
                        searchPlaceholder="Search suppliers..."
                        filters={filters}
                        defaults={defaults}
                        onFilter={(v) => {
                            setFilters(v);
                            setPage(1);
                        }}
                        fields={[
                            {
                                name: 'status',
                                label: 'Status',
                                type: 'select',
                                options: options(
                                    ['Active', 'Inactive'],
                                    'All statuses',
                                ),
                            },
                            {
                                name: 'terms',
                                label: 'Payment terms',
                                type: 'select',
                                options: options(paymentTerms, 'All terms'),
                            },
                            {
                                name: 'orders',
                                label: 'Purchase orders',
                                type: 'select',
                                options: [
                                    { value: 'all', label: 'All suppliers' },
                                    {
                                        value: 'with',
                                        label: 'With open orders',
                                    },
                                    {
                                        value: 'without',
                                        label: 'Without open orders',
                                    },
                                ],
                            },
                        ]}
                        sort={sort}
                        defaultSort="name"
                        onSort={(v) => {
                            setSort(v);
                            setPage(1);
                        }}
                        sortOptions={[
                            { value: 'name', label: 'Supplier name (A–Z)' },
                            { value: 'reverse', label: 'Supplier name (Z–A)' },
                            { value: 'newest', label: 'Newest added' },
                            { value: 'oldest', label: 'Oldest added' },
                            { value: 'orders', label: 'Most open orders' },
                        ]}
                        actions={
                            <Button variant="outline" onClick={exportCsv}>
                                <Download size={15} />
                                Export
                            </Button>
                        }
                    />
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[800px] text-left text-sm">
                        <thead className="bg-muted/40 text-xs text-muted-foreground">
                            <tr>
                                {[
                                    'Supplier',
                                    'Contact',
                                    'Payment terms',
                                    'Open POs',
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
                            {filtered
                                .slice((current - 1) * size, current * size)
                                .map((s) => (
                                    <tr key={s.id} className="border-t">
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <span className="grid size-9 place-items-center rounded-md bg-primary/10 text-primary">
                                                    <Truck size={17} />
                                                </span>
                                                <div className="font-medium">
                                                    {s.name}
                                                    <p className="text-xs font-normal text-muted-foreground">
                                                        {s.code}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            {s.email || s.phone || '—'}
                                            {s.contact && (
                                                <p className="text-xs text-muted-foreground">
                                                    {s.contact}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">{s.terms}</td>
                                        <td className="px-4 py-3 tabular-nums">
                                            {open(s)}
                                        </td>
                                        <td className="px-4 py-3">
                                            {status(s)}
                                        </td>
                                        <td className="px-4 py-3">
                                            <TableRowActions
                                                actions={[
                                                    {
                                                        label: 'View',
                                                        icon: Eye,
                                                        description:
                                                            'View ' + s.name,
                                                        onClick: () =>
                                                            setSelected(s),
                                                    },
                                                    {
                                                        label: 'Edit',
                                                        icon: Pencil,
                                                        description:
                                                            'Edit ' + s.name,
                                                        onClick: () =>
                                                            setEditor(s),
                                                    },
                                                ]}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            {!filtered.length && (
                                <tr>
                                    <td
                                        colSpan={6}
                                        className="py-12 text-center text-muted-foreground"
                                    >
                                        No suppliers match these filters.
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
            {editor && (
                <SupplierForm
                    key={editor.id}
                    supplier={editor}
                    data={data}
                    onSave={save}
                    onClose={() => setEditor(null)}
                />
            )}
            {selected && (
                <DetailsDialog
                    open
                    onClose={() => setSelected(null)}
                    title="Supplier details"
                    description={selected.code + ''}
                    icon={Truck}
                >
                    <DetailsSection
                        title="Supplier information"
                        icon={Building2}
                    >
                        <DetailsGrid
                            fields={[
                                ['Name', selected.name],
                                ['Status', status(selected)],
                                ['TIN', selected.tin || '—'],
                                ['Address', selected.address || '—'],
                            ]}
                        />
                    </DetailsSection>
                    <DetailsSection title="Contact information" icon={Contact}>
                        <DetailsGrid
                            fields={[
                                ['Contact person', selected.contact || '—'],
                                ['Email', selected.email || '—'],
                                ['Phone', selected.phone || '—'],
                            ]}
                        />
                    </DetailsSection>
                    <DetailsSection
                        title="Purchasing information"
                        icon={Wallet}
                    >
                        <DetailsGrid
                            fields={[
                                ['Payment terms', selected.terms],
                                [
                                    'Lead time',
                                    selected.leadTime
                                        ? selected.leadTime + ' days'
                                        : '—',
                                ],
                                ['Remarks', selected.remarks || '—'],
                            ]}
                        />
                    </DetailsSection>
                    <DetailsSection
                        title="Purchase order history"
                        icon={ShoppingBag}
                    >
                        {supplierOrders(data, selected).length ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="text-xs text-muted-foreground">
                                        <tr>
                                            {[
                                                'Order',
                                                'Date',
                                                'Value',
                                                'Status',
                                            ].map((h) => (
                                                <th key={h} className="pb-2">
                                                    {h}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {supplierOrders(data, selected).map(
                                            (o) => (
                                                <tr
                                                    key={o.id}
                                                    className="border-t"
                                                >
                                                    <td className="py-2">
                                                        {o.id}
                                                    </td>
                                                    <td>{o.date}</td>
                                                    <td>{cash(total(o))}</td>
                                                    <td>
                                                        <DetailsStatus
                                                            tone={
                                                                orderStatus(
                                                                    data,
                                                                    o,
                                                                ) ===
                                                                'Completed'
                                                                    ? 'positive'
                                                                    : orderStatus(
                                                                            data,
                                                                            o,
                                                                        ) ===
                                                                        'Awaiting delivery'
                                                                      ? 'info'
                                                                      : 'warning'
                                                            }
                                                        >
                                                            {orderStatus(
                                                                data,
                                                                o,
                                                            )}
                                                        </DetailsStatus>
                                                    </td>
                                                </tr>
                                            ),
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                No purchase orders recorded.
                            </p>
                        )}
                    </DetailsSection>
                </DetailsDialog>
            )}
            <p className="text-xs text-muted-foreground">
                Supplier records are stored in PostgreSQL.
            </p>
        </main>
    );
}
function SupplierForm({
    supplier,
    data,
    onSave,
    onClose,
}: {
    supplier: Supplier;
    data: Data;
    onSave: (s: Supplier) => void;
    onClose: () => void;
}) {
    const [pendingSave, setPendingSave] = useState<Supplier | null>(null);
    const [draft, setDraft] = useState(supplier),
        [discard, setDiscard] = useState(false);
    const v = useFieldValidation(),
        heading = useRef<HTMLHeadingElement>(null),
        body = useRef<HTMLDivElement>(null);
    const editing = data.supplierRecords.some((s) => s.id === supplier.id);
    const update = (key: keyof Supplier, value: string) =>
        setDraft((s) => ({ ...s, [key]: value }));
    const field = (
        key: keyof Supplier,
        label: string,
        type = 'text',
        required = false,
    ) => (
        <label className="grid content-start gap-1.5 text-sm">
            {label}
            {required ? ' *' : ''}
            <Input
                {...v.props(key)}
                type={type}
                required={required}
                maxLength={key === 'name' ? 120 : 100}
                value={draft[key]}
                onChange={(e) => update(key, e.target.value)}
            />
            {v.error(key)}
        </label>
    );
    function submit(e: FormEvent) {
        e.preventDefault();
        const s = {
            ...draft,
            name: draft.name.trim(),
            code: draft.code.trim().toUpperCase(),
            email: draft.email.trim(),
        };
        const errors: Record<string, string> = {};
        if (!s.name) errors.name = 'Enter supplier name.';
        if (!s.code) errors.code = 'Enter supplier code.';
        if (
            data.supplierRecords.some(
                (x) => x.id !== s.id && x.code.toUpperCase() === s.code,
            )
        )
            errors.code = 'Supplier code already exists.';
        if (
            data.supplierRecords.some(
                (x) =>
                    x.id !== s.id &&
                    x.name.trim().toLowerCase() === s.name.toLowerCase(),
            )
        )
            errors.name = 'Supplier name already exists.';
        if (!paymentTerms.includes(s.terms))
            errors.terms = 'Select payment terms.';
        if (
            s.leadTime &&
            (!Number.isInteger(Number(s.leadTime)) ||
                Number(s.leadTime) < 0 ||
                Number(s.leadTime) > 3650)
        )
            errors.leadTime = 'Enter a whole number from 0 to 3650.';
        if (
            s.status === 'Inactive' &&
            supplierOrders(data, s).some((o) => openOrder(data, o))
        )
            errors.status =
                'Complete outstanding authorized orders before deactivation.';
        if (Object.keys(errors).length) {
            v.fail(errors);
            return;
        }
        setPendingSave(s);
    }
    return (
        <Dialog
            open
            onOpenChange={(o) => {
                if (!o) setDiscard(true);
            }}
        >
            <DialogContent
                className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
                onOpenAutoFocus={(e) => {
                    e.preventDefault();
                    heading.current?.focus({ preventScroll: true });
                    if (body.current) body.current.scrollTop = 0;
                }}
            >
                <DialogHeader className="shrink-0 border-b px-4 py-3 pr-12">
                    <div className="flex items-center gap-3 text-left">
                        <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                            <Truck size={21} />
                        </span>
                        <div>
                            <DialogTitle
                                ref={heading}
                                tabIndex={-1}
                                className="outline-none"
                            >
                                {editing ? 'Edit supplier' : 'Add supplier'}
                            </DialogTitle>
                            <DialogDescription>
                                {supplier.code} · Supplier details
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>
                <form
                    onSubmit={submit}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    <div
                        ref={body}
                        className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4"
                    >
                        <DetailsSection
                            title="Supplier information"
                            icon={Building2}
                        >
                            <div className="grid gap-3 sm:grid-cols-2">
                                {field('name', 'Supplier name', 'text', true)}
                                {field('code', 'Supplier code', 'text', true)}
                                {field('tin', 'Business TIN')}
                                <label className="grid gap-1 text-sm">
                                    Status
                                    <select
                                        {...v.props('status')}
                                        className={control}
                                        value={draft.status}
                                        onChange={(e) =>
                                            update('status', e.target.value)
                                        }
                                    >
                                        <option>Active</option>
                                        <option>Inactive</option>
                                    </select>
                                    {v.error('status')}
                                </label>
                                <label className="grid gap-1 text-sm sm:col-span-2">
                                    Business address
                                    <textarea
                                        rows={2}
                                        maxLength={500}
                                        className="rounded-md border bg-background p-2"
                                        value={draft.address}
                                        onChange={(e) =>
                                            update('address', e.target.value)
                                        }
                                    />
                                </label>
                            </div>
                        </DetailsSection>
                        <DetailsSection
                            title="Contact information"
                            icon={Contact}
                        >
                            <div className="grid gap-3 sm:grid-cols-2">
                                {field('contact', 'Contact person')}
                                {field('phone', 'Phone number', 'tel')}
                                <div className="sm:col-span-2">
                                    {field('email', 'Email address', 'email')}
                                </div>
                            </div>
                        </DetailsSection>
                        <DetailsSection
                            title="Purchasing information"
                            icon={Wallet}
                        >
                            <div className="grid gap-3 sm:grid-cols-2">
                                <label className="grid gap-1 text-sm">
                                    Payment terms *
                                    <select
                                        {...v.props('terms')}
                                        required
                                        className={control}
                                        value={draft.terms}
                                        onChange={(e) =>
                                            update('terms', e.target.value)
                                        }
                                    >
                                        <option value="">Select terms</option>
                                        {paymentTerms.map((t) => (
                                            <option key={t}>{t}</option>
                                        ))}
                                    </select>
                                    {v.error('terms')}
                                </label>
                                <label className="grid gap-1 text-sm">
                                    Lead time (days)
                                    <Input
                                        {...v.props('leadTime')}
                                        type="number"
                                        min={0}
                                        max={3650}
                                        step={1}
                                        value={draft.leadTime}
                                        onChange={(e) =>
                                            update('leadTime', e.target.value)
                                        }
                                    />
                                    {v.error('leadTime')}
                                </label>
                                <label className="grid gap-1 text-sm sm:col-span-2">
                                    Remarks
                                    <textarea
                                        rows={2}
                                        maxLength={500}
                                        className="rounded-md border bg-background p-2"
                                        value={draft.remarks}
                                        onChange={(e) =>
                                            update('remarks', e.target.value)
                                        }
                                    />
                                </label>
                            </div>
                        </DetailsSection>
                    </div>
                    <DialogFooter className="shrink-0 border-t bg-card p-3">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDiscard(true)}
                        >
                            Cancel
                        </Button>
                        <Button type="submit">
                            {editing ? 'Save changes' : 'Create supplier'}
                        </Button>
                    </DialogFooter>
                </form>
                <ConfirmationDialog
                    tone="positive"
                    open={pendingSave !== null}
                    title="Save supplier details?"
                    description="Commit these supplier changes to PostgreSQL?"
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
                    open={discard}
                    title="Discard supplier changes?"
                    description="Unsaved supplier information will be lost."
                    onCancel={() => setDiscard(false)}
                    onConfirm={onClose}
                />
            </DialogContent>
        </Dialog>
    );
}
