import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import {
    Users,
    UserRound,
    Building2,
    CircleCheck,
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
    DetailsGrid,
    DetailsSection,
    DetailsStatus,
} from '@/components/details-dialog';
import ConfirmationDialog from '@/components/confirmation-dialog';
import { Button } from '@/components/ui/button';
import {
    useCheckoutCashier,
    useWorkspacePreview,
} from '@/lib/workspace-preview';
import { useCommerceWorkspace } from '@/hooks/use-commerce-workspace';
import type { Customer } from '@/lib/customers-demo';
import { saleMoney } from '@/lib/sales-demo';
const defaults = { type: 'all', status: 'all' };
const options = (values: string[]) => [
    { value: 'all', label: 'All' },
    ...values.map((value) => ({ value, label: value })),
];
const control = 'h-9 w-full rounded-md border bg-background px-3 text-sm';
const status = (c: Customer) => (
    <DetailsStatus tone={c.status === 'Active' ? 'positive' : 'neutral'}>
        {c.status}
    </DetailsStatus>
);
export default function Customers() {
    const { role, canAccess } = useWorkspacePreview();
    return canAccess('/customers') ? (
        <Workspace key={role} manager={role === 'Manager'} />
    ) : (
        <main className="p-6">
            <Link href="/dashboard">Dashboard</Link>
        </main>
    );
}
function Workspace({ manager }: { manager: boolean }) {
    const { loadCustomers, loadSales, loadReturns, saveCustomer } =
        useCommerceWorkspace();
    const [records, setRecords] = useState(loadCustomers),
        [sales] = useState(loadSales),
        [returns] = useState(loadReturns);
    const [search, setSearch] = useState(''),
        [filters, setFilters] = useState<Record<string, string>>(defaults),
        [sort, setSort] = useState('name'),
        [page, setPage] = useState(1),
        [editor, setEditor] = useState<Customer | null>(null),
        [original, setOriginal] = useState<Customer | null>(null),
        [selected, setSelected] = useState<Customer | null>(null),
        [error, setError] = useState(''),
        [notice, setNotice] = useState(''),
        [discard, setDiscard] = useState(false);
    const cashierId = useCheckoutCashier()?.id ?? null;
    const history = (c: Customer) =>
        sales
            .filter(
                (s) =>
                    s.customerId === c.id &&
                    (manager ||
                        (cashierId !== null && s.cashierId === cashierId)),
            )
            .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
    const filtered = records
        .filter(
            (c) =>
                (manager || c.status === 'Active') &&
                [c.id, c.name, c.email, c.phone]
                    .join(' ')
                    .toLowerCase()
                    .includes(search.trim().toLowerCase()) &&
                (filters.type === 'all' || filters.type === c.type) &&
                (filters.status === 'all' || filters.status === c.status),
        )
        .sort((a, b) =>
            sort === 'reverse'
                ? b.name.localeCompare(a.name)
                : sort === 'newest'
                  ? b.id.localeCompare(a.id)
                  : a.name.localeCompare(b.name),
        );
    const visible = records.filter((c) => manager || c.status === 'Active'),
        pages = Math.max(1, Math.ceil(filtered.length / 10)),
        current = Math.min(page, pages);
    function start(c: Customer) {
        setOriginal({ ...c });
        setEditor({ ...c });
        setError('');
    }
    function update<K extends keyof Customer>(k: K, v: Customer[K]) {
        setEditor((c) => (c ? { ...c, [k]: v } : c));
        setError('');
    }
    async function save() {
        if (!editor) return;
        try {
            await saveCustomer(editor, manager ? 'Manager' : 'Cashier');
            setRecords(loadCustomers());
            setEditor(null);
            setNotice('Customer saved to PostgreSQL.');
        } catch (e) {
            setError(
                e instanceof Error ? e.message : 'Unable to save customer.',
            );
        }
    }
    function close() {
        if (JSON.stringify(editor) !== JSON.stringify(original))
            setDiscard(true);
        else setEditor(null);
    }
    function exportCsv() {
        const rows = [
            [
                'Customer ID',
                'Name',
                'Type',
                'Email',
                'Phone',
                'Address',
                'Status',
            ],
            ...filtered.map((c) => [
                c.id,
                c.name,
                c.type,
                c.email,
                c.phone,
                c.address,
                c.status,
            ]),
        ];
        const csv = rows
            .map((r) =>
                r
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
        a.download = 'customers.csv';
        a.click();
        URL.revokeObjectURL(url);
    }
    const selectedHistory = selected ? history(selected) : [],
        completed = selectedHistory.filter((s) => s.status === 'Completed'),
        gross = completed.reduce((n, s) => n + s.totalCents, 0),
        refunded = returns
            .filter(
                (r) =>
                    r.status === 'Completed' &&
                    completed.some((s) => s.id === r.saleId),
            )
            .reduce((n, r) => n + r.totalCents, 0);
    return (
        <main className="space-y-4 p-4 md:p-6">
            <Head title="Customers" />
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="text-xs font-semibold text-primary uppercase">
                        Commerce / Sales
                    </p>
                    <h1 className="mt-1 text-2xl font-semibold tracking-tight">
                        Customers
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Manage customer entries and view purchase history.
                    </p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" asChild>
                        <Link href={manager ? '/dashboard' : '/pos'}>
                            {manager ? 'Dashboard' : 'POS'}
                        </Link>
                    </Button>
                    <Button
                        onClick={() =>
                            start({
                                id: '',
                                name: '',
                                type: 'Retail',
                                email: '',
                                phone: '',
                                address: '',
                                status: 'Active',
                            })
                        }
                    >
                        <Plus size={16} />
                        Add customer
                    </Button>
                </div>
            </header>
            <KpiGrid
                metrics={[
                    {
                        label: 'Total customers',
                        value: visible.length,
                        detail: 'Visible directory',
                        icon: Users,
                        tone: 'info',
                    },
                    {
                        label: 'Retail customers',
                        value: visible.filter((c) => c.type === 'Retail')
                            .length,
                        detail: 'Retail classification',
                        icon: UserRound,
                        tone: 'structure',
                    },
                    {
                        label: 'Wholesale accounts',
                        value: visible.filter((c) => c.type === 'Wholesale')
                            .length,
                        detail: 'Wholesale classification',
                        icon: Building2,
                        tone: 'info',
                    },
                    {
                        label: 'Active customers',
                        value: visible.filter((c) => c.status === 'Active')
                            .length,
                        detail: 'Available for checkout',
                        icon: CircleCheck,
                        tone: 'positive',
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
                        searchPlaceholder="Search customer ID, name or contact..."
                        fields={[
                            {
                                name: 'type',
                                label: 'Customer type',
                                type: 'select',
                                options: options(['Retail', 'Wholesale']),
                            },
                            ...(manager
                                ? [
                                      {
                                          name: 'status',
                                          label: 'Status',
                                          type: 'select' as const,
                                          options: options([
                                              'Active',
                                              'Inactive',
                                          ]),
                                      },
                                  ]
                                : []),
                        ]}
                        filters={filters}
                        defaults={defaults}
                        onFilter={(v) => {
                            setFilters(v);
                            setPage(1);
                        }}
                        sort={sort}
                        defaultSort="name"
                        onSort={(v) => {
                            setSort(v);
                            setPage(1);
                        }}
                        sortOptions={[
                            { value: 'name', label: 'Name (A–Z)' },
                            { value: 'reverse', label: 'Name (Z–A)' },
                            { value: 'newest', label: 'Newest added' },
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
                    <table className="w-full min-w-[760px] text-left text-sm">
                        <thead className="bg-muted/40 text-xs text-muted-foreground">
                            <tr>
                                {[
                                    'Customer',
                                    'Type',
                                    'Contact',
                                    'Status',
                                    'Action',
                                ].map((h) => (
                                    <th
                                        scope="col"
                                        key={h}
                                        className="p-3 font-medium"
                                    >
                                        {h}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {filtered
                                .slice((current - 1) * 10, current * 10)
                                .map((c) => (
                                    <tr key={c.id} className="border-t">
                                        <td className="p-3">
                                            <p className="font-medium">
                                                {c.name}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {c.id}
                                            </p>
                                        </td>
                                        <td className="p-3">{c.type}</td>
                                        <td className="p-3">
                                            <p>{c.email || '—'}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {c.phone}
                                            </p>
                                        </td>
                                        <td className="p-3">{status(c)}</td>
                                        <td className="p-3">
                                            <TableRowActions
                                                actions={[
                                                    {
                                                        label: 'View',
                                                        icon: Eye,
                                                        onClick: () =>
                                                            setSelected(c),
                                                    },
                                                    {
                                                        label: 'Edit',
                                                        icon: Pencil,
                                                        onClick: () => start(c),
                                                    },
                                                ]}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            {!filtered.length && (
                                <tr>
                                    <td
                                        colSpan={5}
                                        className="py-12 text-center text-muted-foreground"
                                    >
                                        No matching customers.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <footer className="flex items-center justify-between border-t p-3 text-xs text-muted-foreground">
                    <span>{filtered.length} customers</span>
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
            {editor && (
                <DetailsDialog
                    open
                    onClose={close}
                    title={editor.id ? 'Edit customer' : 'Add customer'}
                    description="Enter customer details for this browser session."
                    icon={UserRound}
                    actions={
                        <Button disabled={!editor.name.trim()} onClick={save}>
                            Save customer
                        </Button>
                    }
                >
                    <DetailsSection
                        title="Customer information"
                        icon={UserRound}
                    >
                        <div className="grid gap-3 sm:grid-cols-2">
                            <label className="grid gap-1 text-sm sm:col-span-2">
                                Customer name *
                                <input
                                    className={control}
                                    maxLength={120}
                                    value={editor.name}
                                    onChange={(e) =>
                                        update('name', e.target.value)
                                    }
                                />
                            </label>
                            <label className="grid gap-1 text-sm">
                                Email
                                <input
                                    type="email"
                                    className={control}
                                    maxLength={150}
                                    value={editor.email}
                                    onChange={(e) =>
                                        update('email', e.target.value)
                                    }
                                />
                            </label>
                            <label className="grid gap-1 text-sm">
                                Phone
                                <input
                                    className={control}
                                    maxLength={40}
                                    value={editor.phone}
                                    onChange={(e) =>
                                        update('phone', e.target.value)
                                    }
                                />
                            </label>
                            <label className="grid gap-1 text-sm sm:col-span-2">
                                Address
                                <textarea
                                    className="rounded-md border bg-background p-2"
                                    maxLength={300}
                                    value={editor.address}
                                    onChange={(e) =>
                                        update('address', e.target.value)
                                    }
                                />
                            </label>
                        </div>
                    </DetailsSection>
                    <DetailsSection title="Classification">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <label className="grid gap-1 text-sm">
                                Customer type
                                <select
                                    className={control}
                                    disabled={!manager}
                                    value={editor.type}
                                    onChange={(e) =>
                                        update(
                                            'type',
                                            e.target.value as Customer['type'],
                                        )
                                    }
                                >
                                    <option>Retail</option>
                                    <option>Wholesale</option>
                                </select>
                            </label>
                            <label className="grid gap-1 text-sm">
                                Status
                                <select
                                    className={control}
                                    disabled={!manager}
                                    value={editor.status}
                                    onChange={(e) =>
                                        update(
                                            'status',
                                            e.target
                                                .value as Customer['status'],
                                        )
                                    }
                                >
                                    <option>Active</option>
                                    <option>Inactive</option>
                                </select>
                            </label>
                        </div>
                        <p className="mt-2 text-xs text-muted-foreground">
                            Classification is descriptive. Wholesale prices are
                            independent of customer registration and require
                            product quantity minimums.
                        </p>
                    </DetailsSection>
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
                    title="Customer details"
                    description={selected.id}
                    icon={Users}
                >
                    <DetailsSection title="Profile">
                        <DetailsGrid
                            fields={[
                                ['Name', selected.name],
                                ['Type', selected.type],
                                ['Status', status(selected)],
                                ['Email', selected.email || '—'],
                                ['Phone', selected.phone || '—'],
                                ['Address', selected.address || '—'],
                            ]}
                        />
                    </DetailsSection>
                    <DetailsSection
                        title={
                            manager
                                ? 'Purchase history'
                                : 'Purchase history · your sales only'
                        }
                    >
                        <DetailsGrid
                            fields={[
                                ['Completed purchases', completed.length],
                                ['Gross sales', saleMoney(gross)],
                                ['Completed refunds', saleMoney(refunded)],
                                ['Net sales', saleMoney(gross - refunded)],
                            ]}
                        />
                        <div className="mt-3 space-y-2">
                            {selectedHistory.map((s) => (
                                <div
                                    key={s.id}
                                    className="flex flex-wrap justify-between gap-2 border-t py-2 text-sm"
                                >
                                    <div className="min-w-0">
                                        <p className="font-medium break-all">
                                            {s.id}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {s.date
                                                ? new Date(
                                                      s.date,
                                                  ).toLocaleString('en-PH')
                                                : '—'}{' '}
                                            · {s.customer} · {s.status}
                                        </p>
                                    </div>
                                    <span>{saleMoney(s.totalCents)}</span>
                                </div>
                            ))}
                            {!selectedHistory.length && (
                                <p className="text-sm text-muted-foreground">
                                    No linked purchase records yet.
                                </p>
                            )}
                        </div>
                        <p className="mt-2 text-xs text-muted-foreground">
                            Historical sales without customer IDs are not
                            automatically linked by name.
                        </p>
                    </DetailsSection>
                </DetailsDialog>
            )}
            <ConfirmationDialog
                open={discard}
                title="Discard customer changes?"
                description="Unsaved profile changes will be lost."
                onCancel={() => setDiscard(false)}
                onConfirm={() => {
                    setDiscard(false);
                    setEditor(null);
                }}
            />
            <p className="text-xs text-muted-foreground">
                Customer entries are stored to PostgreSQL. Walk-in sales do not
                require registration.
            </p>
        </main>
    );
}
Customers.layout = {
    breadcrumbs: [{ title: 'Customers', href: '/customers' }],
};
