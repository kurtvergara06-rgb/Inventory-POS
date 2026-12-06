function exportCsv(name: string, headers: string[], rows: string[][]) {
    const csv = [headers, ...rows]
        .map((r) =>
            r
                .map((v) => `"${String(v ?? '').replaceAll('"', '""')}"`)
                .join(','),
        )
        .join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
        new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
    );
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
}
import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import {
    History,
    ShieldCheck,
    CircleAlert,
    Clock,
    Eye,
    UserCog,
    Package,
    FileText,
} from 'lucide-react';
import KpiGrid from '@/components/kpi-grid';
import { Button } from '@/components/ui/button';
import TableToolbar from '@/components/table-toolbar';
import DetailsDialog, {
    DetailsGrid,
    DetailsSection,
} from '@/components/details-dialog';
import TableRowActions from '@/components/table-row-actions';
import type { LucideIcon } from 'lucide-react';
type Event = {
    id: string;
    time: string;
    user: string;
    role: string;
    kind: 'Account' | 'Record';
    module: string;
    action: string;
    status: 'Successful' | 'Failed';
    reference: string;
    changes?: { field: string; before: string; after: string }[];
    note: string;
};
type Scope = {
    title: string;
    description: string;
    search: string;
    icon: LucideIcon;
    module?: string;
};
const scopes: Record<string, Scope> = {
    '/audit-logs': {
        title: 'Audit Logs',
        description:
            'Read-only system and business activity recorded for review.',
        search: 'Search user, action or module...',
        icon: History,
    },
    '/audit-logs/accounts': {
        title: 'Account Activity',
        description:
            'Read-only review of user access, role and account-related actions.',
        search: 'Search user, role or action...',
        icon: UserCog,
        module: 'Account',
    },
    '/audit-logs/records': {
        title: 'Record Changes',
        description:
            'Read-only review of business record updates and captured before/after values.',
        search: 'Search user, reference or record type...',
        icon: FileText,
        module: 'Record',
    },
};
const today = (value?: string) => {
    const d = value ? new Date(value) : new Date();
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(
        d,
    );
};
export default function AuditLogs({
    path = '/audit-logs',
    events = [],
}: {
    path?: string;
    events?: Event[];
}) {
    const scope = scopes[path] ?? scopes['/audit-logs'],
        Icon = scope.icon,
        account = path === '/audit-logs/accounts',
        record = path === '/audit-logs/records';
    const auditSnapshot = today();
    const source = events.filter((e) =>
        scope.module ? e.kind === scope.module : true,
    );
    const [q, setQ] = useState(''),
        [filters, setFilters] = useState({
            role: 'All roles',
            status: 'All statuses',
            module: 'All modules',
            from: '',
            to: '',
        }),
        [sort, setSort] = useState('Newest'),
        [detail, setDetail] = useState<Event | null>(null),
        [page, setPage] = useState(1);
    const modules = ['All modules', ...new Set(source.map((e) => e.module))];
    const rows = source
        .filter((e) => {
            const hay = [
                e.user,
                e.role,
                e.module,
                e.action,
                e.reference,
                e.note,
            ]
                .join(' ')
                .toLowerCase();
            const date = e.time.slice(0, 10);
            return (
                (!q || hay.includes(q.toLowerCase())) &&
                (filters.role === 'All roles' || e.role === filters.role) &&
                (filters.status === 'All statuses' ||
                    e.status === filters.status) &&
                (filters.module === 'All modules' ||
                    e.module === filters.module) &&
                (!filters.from || date >= filters.from) &&
                (!filters.to || date <= filters.to)
            );
        })
        .sort((a, b) =>
            sort === 'Oldest'
                ? a.time.localeCompare(b.time)
                : b.time.localeCompare(a.time),
        );
    const count = (fn: (e: Event) => boolean) => source.filter(fn).length;
    const cards = record
        ? [
              {
                  label: 'Record events',
                  value: source.length,
                  detail: 'Captured record changes',
                  icon: Package,
                  tone: 'info',
                  accent: true,
              },
              {
                  label: 'Updates recorded',
                  value: count(
                      (e) =>
                          e.action.toLowerCase().includes('update') ||
                          e.action.toLowerCase().includes('edited'),
                  ),
                  detail: 'Changes with audit entries',
                  icon: FileText,
                  tone: 'positive',
                  accent: true,
              },
              {
                  label: 'Created records',
                  value: count(
                      (e) =>
                          e.action.toLowerCase().includes('create') ||
                          e.action.toLowerCase().includes('added'),
                  ),
                  detail: 'New business records',
                  icon: Clock,
                  tone: 'info',
                  accent: true,
              },
              {
                  label: 'Review required',
                  value: count((e) => e.status === 'Failed'),
                  detail: 'Needs follow-up',
                  icon: CircleAlert,
                  tone:
                      count((e) => e.status === 'Failed') > 0
                          ? 'danger'
                          : 'neutral',
                  accent: true,
              },
          ]
        : [
              {
                  label: account ? 'Account events' : "Today's events",
                  value: account
                      ? source.length
                      : count((e) => e.time.startsWith(auditSnapshot)),
                  detail: account
                      ? 'Visible account actions'
                      : 'Philippine time',
                  icon: Clock,
                  tone: 'positive',
                  accent: true,
              },
              {
                  label: account ? 'Successful actions' : 'Account actions',
                  value: count((e) =>
                      account
                          ? e.status === 'Successful'
                          : e.kind === 'Account',
                  ),
                  detail: account
                      ? 'Completed account events'
                      : 'User and access activity',
                  icon: account ? ShieldCheck : UserCog,
                  tone: 'info',
                  accent: true,
              },
              {
                  label: account ? 'Security actions' : 'Record changes',
                  value: count((e) =>
                      account
                          ? [
                                'Password',
                                'Suspension',
                                'Role assignment',
                                'Branch assignment',
                            ].includes(e.module)
                          : e.kind === 'Record',
                  ),
                  detail: account
                      ? 'Password, suspension, role, branch'
                      : 'Business record updates',
                  icon: account ? ShieldCheck : Package,
                  tone: 'structure',
                  accent: true,
              },
              {
                  label: account ? 'Needs review' : 'Needs review',
                  value: count((e) => e.status === 'Failed'),
                  detail: 'Failed or sensitive actions',
                  icon: CircleAlert,
                  tone:
                      count((e) => e.status === 'Failed') > 0
                          ? 'danger'
                          : 'neutral',
                  accent: true,
              },
          ];
    const pages = Math.max(1, Math.ceil(rows.length / 10)),
        visible = rows.slice((page - 1) * 10, page * 10);
    return (
        <>
            <Head title={scope.title} />
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="mb-1 text-xs font-semibold tracking-wide text-primary uppercase">
                            Administration
                        </p>
                        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                            <Icon size={22} /> {scope.title}
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {scope.description} Latest 250 recorded events in
                            this view.
                        </p>
                    </div>
                    <Link href="/dashboard">
                        <Button variant="outline">Dashboard</Button>
                    </Link>
                </header>
                <KpiGrid metrics={cards as any} />
                <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
                    <div className="border-b p-3">
                        <TableToolbar
                            search={q}
                            onSearch={(v) => {
                                setQ(v);
                                setPage(1);
                            }}
                            searchPlaceholder={scope.search}
                            filters={filters}
                            onFilter={(v) => {
                                setFilters(v as typeof filters);
                                setPage(1);
                            }}
                            defaults={{
                                role: 'All roles',
                                status: 'All statuses',
                                module: 'All modules',
                                from: '',
                                to: '',
                            }}
                            sort={sort}
                            defaultSort="Newest"
                            onSort={(v) => {
                                setSort(v);
                                setPage(1);
                            }}
                            sortOptions={['Newest', 'Oldest'].map((v) => ({
                                value: v,
                                label: v,
                            }))}
                            fields={[
                                {
                                    name: 'module',
                                    label: 'Module',
                                    type: 'select',
                                    options: modules.map((v) => ({
                                        value: v,
                                        label: v,
                                    })),
                                },
                                {
                                    name: 'role',
                                    label: 'Role',
                                    type: 'select',
                                    options: [
                                        'All roles',
                                        'Administrator',
                                        'Manager',
                                        'Inventory Officer',
                                        'Cashier',
                                    ].map((v) => ({ value: v, label: v })),
                                },
                                {
                                    name: 'status',
                                    label: 'Status',
                                    type: 'select',
                                    options: [
                                        'All statuses',
                                        'Successful',
                                        'Failed',
                                    ].map((v) => ({ value: v, label: v })),
                                },
                                {
                                    name: 'from',
                                    label: 'Date from',
                                    type: 'date',
                                },
                                { name: 'to', label: 'Date to', type: 'date' },
                            ]}
                        />
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[920px] text-sm">
                            <thead className="bg-muted/40 text-left text-muted-foreground">
                                <tr>
                                    {[
                                        'Date and time',
                                        'User',
                                        'Role',
                                        'Module / Action',
                                        'Status',
                                        'Reference',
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
                                {visible.map((e) => (
                                    <tr
                                        key={e.id}
                                        className="border-t align-top"
                                    >
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            {new Date(e.time).toLocaleString()}
                                        </td>
                                        <td className="px-4 py-3">{e.user}</td>
                                        <td className="px-4 py-3">{e.role}</td>
                                        <td className="px-4 py-3">
                                            <p className="font-medium text-foreground">
                                                {e.module}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {e.action}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span
                                                className={
                                                    'inline-flex rounded-md px-2 py-1 text-xs font-medium ' +
                                                    (e.status === 'Successful'
                                                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                                        : 'bg-red-500/10 text-red-700 dark:text-red-300')
                                                }
                                            >
                                                {e.status}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 font-mono text-xs">
                                            {e.reference}
                                        </td>
                                        <td className="px-4 py-3">
                                            <TableRowActions
                                                actions={[
                                                    {
                                                        label: 'View details',
                                                        icon: Eye,
                                                        onClick: () =>
                                                            setDetail(e),
                                                    },
                                                ]}
                                            />
                                        </td>
                                    </tr>
                                ))}
                                {visible.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={7}
                                            className="px-4 py-10 text-center text-muted-foreground"
                                        >
                                            No audit events match the selected
                                            filters.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    <footer className="flex items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground">
                        <div className="flex items-center gap-2">
                            <p>
                                Showing {visible.length} of {rows.length} events
                            </p>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    exportCsv(
                                        'audit-logs.csv',
                                        [
                                            'Date and time',
                                            'User',
                                            'Role',
                                            'Module',
                                            'Action',
                                            'Status',
                                            'Reference',
                                        ],
                                        rows.map((e) => [
                                            new Date(e.time).toLocaleString(),
                                            e.user,
                                            e.role,
                                            e.module,
                                            e.action,
                                            e.status,
                                            e.reference,
                                        ]),
                                    )
                                }
                            >
                                Export CSV
                            </Button>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={page <= 1}
                                onClick={() => setPage((p) => p - 1)}
                            >
                                Previous
                            </Button>
                            <span>
                                Page {page} of {pages}
                            </span>
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={page >= pages}
                                onClick={() => setPage((p) => p + 1)}
                            >
                                Next
                            </Button>
                        </div>
                    </footer>
                </section>
            </main>
            <DetailsDialog
                open={!!detail}
                onClose={() => setDetail(null)}
                title="Audit event details"
                description="Read-only audit record."
                icon={History}
            >
                {detail && (
                    <>
                        <DetailsSection
                            title="Event information"
                            icon={History}
                        >
                            <DetailsGrid
                                fields={[
                                    [
                                        'Date and time',
                                        new Date(detail.time).toLocaleString(),
                                    ],
                                    ['User', detail.user],
                                    ['Role', detail.role],
                                    ['Module', detail.module],
                                    ['Action', detail.action],
                                    ['Status', detail.status],
                                    ['Reference', detail.reference],
                                ]}
                            />
                        </DetailsSection>
                        {detail.changes && detail.changes.length > 0 && (
                            <DetailsSection
                                title="Before and after"
                                icon={FileText}
                            >
                                <div className="overflow-x-auto rounded-md border">
                                    <table className="w-full min-w-[420px] text-sm">
                                        <thead className="bg-muted/40 text-left text-muted-foreground">
                                            <tr>
                                                <th className="px-3 py-2 font-medium">
                                                    Field
                                                </th>
                                                <th className="px-3 py-2 font-medium">
                                                    Before
                                                </th>
                                                <th className="px-3 py-2 font-medium">
                                                    After
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {detail.changes.map((c) => (
                                                <tr
                                                    key={c.field}
                                                    className="border-t"
                                                >
                                                    <td className="px-3 py-2 font-medium">
                                                        {c.field}
                                                    </td>
                                                    <td className="px-3 py-2 text-muted-foreground">
                                                        {c.before}
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        {c.after}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </DetailsSection>
                        )}
                        <DetailsSection title="Notes" icon={ShieldCheck}>
                            <p className="text-sm text-muted-foreground">
                                {detail.note ||
                                    'No additional notes were recorded for this event.'}
                            </p>
                        </DetailsSection>
                    </>
                )}
            </DetailsDialog>
        </>
    );
}
