import { toast } from 'sonner';
import TableRowActions from '@/components/table-row-actions';
import ConfirmationDialog from '@/components/confirmation-dialog';
import TableToolbar from '@/components/table-toolbar';
import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import {
    ArrowLeft,
    Eye,
    Clock,
    LayoutGrid,
    SlidersHorizontal,
    LockKeyhole,
    BriefcaseBusiness,
    Boxes,
    ShoppingCart,
    Pencil,
    ShieldCheck,
    UserCheck,
    UserPlus,
    Users,
} from 'lucide-react';
import KpiGrid from '@/components/kpi-grid';
import { Button } from '@/components/ui/button';
import {
    loadAccounts,
    activeBranchNames,
    loadBranches,
} from '@/lib/branch-demo';
import AccountForm from '@/components/account-form';
import { employeeId } from '@/lib/team-account';
import type { Account, Status } from '@/lib/team-account';
import { roles, useWorkspacePreview } from '@/lib/workspace-preview';
import type { PreviewRole } from '@/lib/workspace-preview';

const descriptions: Record<PreviewRole, string> = {
    Administrator: 'Business governance and access control',
    Manager: 'Business operations and approvals',
    'Inventory Officer': 'Catalog, stock and receiving',
    Cashier: 'Checkout and assigned sales',
};
const roleIcons = {
    Administrator: ShieldCheck,
    Manager: BriefcaseBusiness,
    'Inventory Officer': Boxes,
    Cashier: ShoppingCart,
};
const roleColors: Record<PreviewRole, string> = {
    Administrator: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    Manager: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
    'Inventory Officer':
        'bg-violet-500/10 text-violet-700 dark:text-violet-300',
    Cashier: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
};
const moduleDescriptions: Record<string, string> = {
    Dashboard: 'Business overview and key metrics',
    'Point of Sale': 'Checkout and payment workflows',
    Sales: 'Transactions, returns and customers',
    Inventory: 'Products, stock and storage locations',
    Purchasing: 'Orders, receiving and suppliers',
    Reports: 'Sales, inventory and profit analytics',
    Approvals: 'Review operational requests',
    'User Management': 'Accounts, registration and role assignment',
    Settings: 'Business configuration',
    'Audit Logs': 'Account activity and record changes',
};
const modules = [
    'Dashboard',
    'Point of Sale',
    'Sales',
    'Inventory',
    'Purchasing',
    'Reports',
    'Approvals',
    'User Management',
    'Settings',
    'Audit Logs',
];
const defaults: Record<PreviewRole, string[]> = {
    Administrator: modules,
    Manager: modules.slice(0, 7),
    'Inventory Officer': ['Dashboard', 'Inventory', 'Purchasing', 'Reports'],
    Cashier: ['Dashboard', 'Point of Sale', 'Sales'],
};
type Demo = { accounts: Account[]; permissions: Record<PreviewRole, string[]> };
const key = 'commerce-workspace-team-v2';
function load(): Demo {
    try {
        const raw = sessionStorage.getItem(key);
        if (raw) return JSON.parse(raw) as Demo;
    } catch {
        /* use sample data */
    }
    return { accounts: loadAccounts(), permissions: defaults };
}
const tones: Record<Status, string> = {
    Active: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    Pending: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
    Inactive: 'bg-muted text-muted-foreground',
    Suspended: 'bg-red-500/10 text-red-700 dark:text-red-300',
    Rejected: 'bg-red-500/10 text-red-700 dark:text-red-300',
};
export default function Team({ path = '/team' }: { path?: string }) {
    const { role } = useWorkspacePreview();
    const [demo, setDemo] = useState(load);
    const [query, setQuery] = useState(''),
        [filter, setFilter] = useState('All roles'),
        [statusFilter, setStatusFilter] = useState('All statuses');

    const [sort, setSort] = useState('default');
    const [editor, setEditor] = useState<Account | null>(null),
        [reject, setReject] = useState<Account | null>(null),
        [notice, setNotice] = useState('');
    const [permissionRole, setPermissionRole] =
        useState<PreviewRole>('Manager');
    const accounts = demo.accounts;
    const customized = roles.filter((r) =>
        modules.some(
            (m) => demo.permissions[r].includes(m) !== defaults[r].includes(m),
        ),
    ).length;
    function save(next: Demo) {
        try {
            sessionStorage.setItem(key, JSON.stringify(next));
            setDemo(next);
            toast.success('Account or access changes saved successfully.', {
                description: 'Saved in this browser session.',
            });
            return true;
        } catch {
            toast.error('Unable to save changes.');
            setNotice('Unable to save changes. Existing records retained.');
            return false;
        }
    }
    const pending = path === '/team/pending',
        isRoles = path === '/team/roles' || path === '/team/permissions';
    const filtered = accounts
        .filter(
            (a) =>
                (pending
                    ? a.status === 'Pending'
                    : a.status !== 'Pending' && a.status !== 'Rejected') &&
                (a.name + ' ' + a.email + ' ' + employeeId(a.id))
                    .toLowerCase()
                    .includes(query.toLowerCase()) &&
                (filter === 'All roles' || a.role === filter) &&
                (statusFilter === 'All statuses' || a.status === statusFilter),
        )
        .sort((a, b) =>
            sort === 'name'
                ? a.name.localeCompare(b.name)
                : sort === 'reverse'
                  ? b.name.localeCompare(a.name)
                  : 0,
        );
    function edit(a: Account) {
        setEditor({ ...a });
    }
    function create() {
        edit({
            id: Math.max(0, ...accounts.map((a) => a.id)) + 1,
            name: '',
            email: '',
            role: 'Cashier',
            branch: activeBranchNames()[0] ?? '',
            status: 'Active',
        });
    }
    function saveAccount(a: Account) {
        const current = accounts.find((x) => x.id === a.id);
        if (
            current &&
            loadBranches().sessions.some(
                (s) => s.cashierId === a.id && !s.closedAt,
            ) &&
            (a.role !== 'Cashier' ||
                a.status !== 'Active' ||
                a.branch !== current.branch ||
                a.name !== current.name)
        ) {
            setNotice(
                'Close the cashier’s open shift before changing their role, status, branch or name.',
            );
            return;
        }
        const existing = accounts.some((x) => x.id === a.id);
        if (
            !save({
                ...demo,
                accounts: existing
                    ? accounts.map((x) => (x.id === a.id ? a : x))
                    : [...accounts, a],
            })
        )
            return;
        setEditor(null);
        setNotice(
            existing
                ? accounts.find((x) => x.id === a.id)?.status === 'Pending'
                    ? 'Registration entry approved in this browser session.'
                    : 'Account entry updated in this browser session.'
                : a.setupMethod === 'invite'
                  ? 'Account entry saved. Invitation delivery is unavailable.'
                  : 'Account entry saved. Password provisioning is unavailable.',
        );
    }
    if (role !== 'Administrator')
        return (
            <main className="p-6">
                <Head title="User Management" />
                <p className="text-sm text-muted-foreground">
                    An Administrator account is required to view Users.
                </p>
                <Link
                    href="/dashboard"
                    className="mt-3 inline-block text-primary"
                >
                    Back to dashboard
                </Link>
            </main>
        );
    return (
        <>
            <Head
                title={
                    isRoles
                        ? 'Roles & Permissions'
                        : pending
                          ? 'Pending Requests'
                          : 'Users'
                }
            />
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="mb-1 text-xs font-semibold tracking-wide text-primary uppercase">
                            Administration
                        </p>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {isRoles
                                ? 'Roles & Permissions'
                                : pending
                                  ? 'Pending Requests'
                                  : 'Users'}
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {isRoles
                                ? 'Configure module access for each business role.'
                                : pending
                                  ? 'Review registration entries.'
                                  : 'Manage employee entries in this workspace.'}
                        </p>
                    </div>
                    {!pending && !isRoles ? (
                        <Button onClick={create}>
                            <UserPlus size={16} />
                            Add user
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
                    metrics={
                        isRoles
                            ? [
                                  {
                                      label: 'Default roles',
                                      value: roles.length,
                                      detail: 'Core business role templates',
                                      icon: ShieldCheck,
                                      tone: 'positive',
                                      accent: true,
                                  },
                                  {
                                      label: 'Assigned users',
                                      value: accounts.filter(
                                          (a) =>
                                              a.role &&
                                              !['Pending', 'Rejected'].includes(
                                                  a.status,
                                              ),
                                      ).length,
                                      detail: 'Accounts with an assigned role',
                                      icon: Users,
                                      tone: 'info',
                                      accent: true,
                                  },
                                  {
                                      label: 'Available modules',
                                      value: modules.length,
                                      detail: 'Configurable module access',
                                      icon: LayoutGrid,
                                      tone: 'structure',
                                      accent: true,
                                  },
                                  {
                                      label: 'Customized roles',
                                      value: customized,
                                      detail: customized
                                          ? 'Changed from default access'
                                          : 'No role overrides yet',
                                      icon: SlidersHorizontal,
                                      tone: customized ? 'warning' : 'neutral',
                                      accent: true,
                                  },
                              ]
                            : [
                                  {
                                      label: 'Total users',
                                      value: accounts.filter(
                                          (a) =>
                                              !['Pending', 'Rejected'].includes(
                                                  a.status,
                                              ),
                                      ).length,
                                      detail: 'Registered entries',
                                      icon: Users,
                                      tone: 'info',
                                      accent: true,
                                  },
                                  {
                                      label: 'Active users',
                                      value: accounts.filter(
                                          (a) => a.status === 'Active',
                                      ).length,
                                      detail: 'Enabled accounts',
                                      icon: UserCheck,
                                      tone: 'positive',
                                      accent: true,
                                  },
                                  {
                                      label: 'Pending requests',
                                      value: accounts.filter(
                                          (a) => a.status === 'Pending',
                                      ).length,
                                      detail: 'Awaiting approval',
                                      icon: Clock,
                                      tone: 'warning',
                                      accent: true,
                                  },
                                  {
                                      label: 'Default roles',
                                      value: roles.length,
                                      detail: 'Business role templates',
                                      icon: ShieldCheck,
                                      tone: 'structure',
                                      accent: true,
                                  },
                              ]
                    }
                />
                {notice && (
                    <p role="status" className="text-xs text-primary">
                        {notice}
                    </p>
                )}
                {isRoles ? (
                    <section className="grid items-start gap-3 lg:grid-cols-[280px_minmax(0,1fr)]">
                        <aside className="space-y-2 rounded-xl border bg-card p-3">
                            <div className="px-2 pt-1 pb-2">
                                <h2 className="text-sm font-semibold">
                                    Business roles
                                </h2>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Select a role to manage access.
                                </p>
                            </div>
                            {roles.map((r) => {
                                const Icon = roleIcons[r];
                                const selected = permissionRole === r;
                                return (
                                    <button
                                        type="button"
                                        key={r}
                                        aria-pressed={selected}
                                        onClick={() => setPermissionRole(r)}
                                        className={
                                            'w-full rounded-lg border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary ' +
                                            (selected
                                                ? 'border-primary/70 bg-primary/5'
                                                : 'border-border/60 hover:bg-accent')
                                        }
                                    >
                                        <span className="flex items-center gap-2.5">
                                            <span
                                                className={
                                                    'grid size-8 shrink-0 place-items-center rounded-md ' +
                                                    roleColors[r]
                                                }
                                            >
                                                <Icon size={17} />
                                            </span>
                                            <span className="min-w-0 flex-1 text-sm font-semibold">
                                                {r}
                                            </span>
                                            {selected && (
                                                <span
                                                    className="size-2 shrink-0 rounded-full bg-primary"
                                                    aria-hidden="true"
                                                />
                                            )}
                                        </span>
                                        <span className="mt-2 block text-xs leading-relaxed text-muted-foreground">
                                            {descriptions[r]}
                                        </span>
                                        <span className="mt-2 block text-[11px] text-muted-foreground">
                                            {
                                                accounts.filter(
                                                    (a) => a.role === r,
                                                ).length
                                            }{' '}
                                            assigned ·{' '}
                                            {demo.permissions[r].length} modules
                                        </span>
                                    </button>
                                );
                            })}
                        </aside>
                        <article className="min-w-0 space-y-4 rounded-xl border bg-card p-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="flex items-start gap-3">
                                    <span
                                        className={
                                            'grid size-10 shrink-0 place-items-center rounded-lg ' +
                                            roleColors[permissionRole]
                                        }
                                    >
                                        <ShieldCheck size={20} />
                                    </span>
                                    <div>
                                        <h2 className="font-semibold">
                                            {permissionRole} access
                                        </h2>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            {descriptions[permissionRole]}
                                        </p>
                                    </div>
                                </div>
                                <span className="rounded-md border bg-background px-2.5 py-1.5 text-xs font-medium tabular-nums">
                                    {demo.permissions[permissionRole].length} of{' '}
                                    {modules.length} enabled
                                </span>
                            </div>
                            <div
                                className="h-1.5 overflow-hidden rounded-full bg-muted"
                                role="progressbar"
                                aria-label="Enabled modules"
                                aria-valuemin={0}
                                aria-valuemax={modules.length}
                                aria-valuenow={
                                    demo.permissions[permissionRole].length
                                }
                            >
                                <div
                                    className="h-full rounded-full bg-emerald-500 transition-[width] motion-reduce:transition-none"
                                    style={{
                                        width:
                                            (demo.permissions[permissionRole]
                                                .length /
                                                modules.length) *
                                                100 +
                                            '%',
                                    }}
                                />
                            </div>
                            <p className="flex items-center gap-2 text-xs text-muted-foreground">
                                {permissionRole === 'Administrator' && (
                                    <LockKeyhole
                                        size={14}
                                        className="shrink-0"
                                    />
                                )}
                                {permissionRole === 'Administrator'
                                    ? 'Administrator access is locked.'
                                    : 'Changes save automatically in this browser tab.'}{' '}
                                Preview only; actual access is not enforced.
                            </p>
                            <div className="grid gap-2 sm:grid-cols-2">
                                {modules.map((m) => {
                                    const checked =
                                        demo.permissions[
                                            permissionRole
                                        ].includes(m);
                                    return (
                                        <label
                                            key={m}
                                            className={
                                                'flex min-w-0 items-center justify-between gap-3 rounded-lg border p-3 transition-colors ' +
                                                (checked
                                                    ? 'border-emerald-500/20 bg-emerald-500/[0.035]'
                                                    : 'border-border bg-background/30') +
                                                (permissionRole ===
                                                'Administrator'
                                                    ? ''
                                                    : ' cursor-pointer hover:border-primary/40')
                                            }
                                        >
                                            <span className="min-w-0">
                                                <span className="block text-sm font-medium">
                                                    {m}
                                                </span>
                                                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                                                    {moduleDescriptions[m]}
                                                </span>
                                            </span>
                                            <input
                                                type="checkbox"
                                                aria-label={m}
                                                className="size-4 shrink-0 accent-emerald-600 focus-visible:outline-2 focus-visible:outline-primary"
                                                disabled={
                                                    permissionRole ===
                                                    'Administrator'
                                                }
                                                checked={checked}
                                                onChange={(e) =>
                                                    save({
                                                        ...demo,
                                                        permissions: {
                                                            ...demo.permissions,
                                                            [permissionRole]: e
                                                                .target.checked
                                                                ? [
                                                                      ...demo
                                                                          .permissions[
                                                                          permissionRole
                                                                      ],
                                                                      m,
                                                                  ]
                                                                : demo.permissions[
                                                                      permissionRole
                                                                  ].filter(
                                                                      (v) =>
                                                                          v !==
                                                                          m,
                                                                  ),
                                                        },
                                                    })
                                                }
                                            />
                                        </label>
                                    );
                                })}
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                                <span className="text-xs text-muted-foreground">
                                    Permission entries are saved in this browser
                                    session.
                                </span>
                                <Button
                                    variant="outline"
                                    disabled={
                                        permissionRole === 'Administrator'
                                    }
                                    onClick={() =>
                                        save({
                                            ...demo,
                                            permissions: {
                                                ...demo.permissions,
                                                [permissionRole]:
                                                    defaults[permissionRole],
                                            },
                                        })
                                    }
                                >
                                    Restore defaults
                                </Button>
                            </div>
                        </article>
                    </section>
                ) : (
                    <section className="rounded-lg border bg-card">
                        <div className="border-b p-3">
                            <TableToolbar
                                search={query}
                                onSearch={setQuery}
                                searchPlaceholder="Search name, email or employee ID..."
                                fields={
                                    pending
                                        ? []
                                        : [
                                              {
                                                  name: 'role',
                                                  label: 'Role',
                                                  type: 'select',
                                                  options: [
                                                      'All roles',
                                                      ...roles,
                                                  ].map((v) => ({
                                                      value: v,
                                                      label: v,
                                                  })),
                                              },
                                              {
                                                  name: 'status',
                                                  label: 'Status',
                                                  type: 'select',
                                                  options: [
                                                      'All statuses',
                                                      'Active',
                                                      'Inactive',
                                                      'Suspended',
                                                  ].map((v) => ({
                                                      value: v,
                                                      label: v,
                                                  })),
                                              },
                                          ]
                                }
                                filters={{ role: filter, status: statusFilter }}
                                defaults={{
                                    role: 'All roles',
                                    status: 'All statuses',
                                }}
                                onFilter={(v) => {
                                    setFilter(v.role);
                                    setStatusFilter(v.status);
                                }}
                                sort={sort}
                                defaultSort="default"
                                onSort={setSort}
                                sortOptions={[
                                    {
                                        value: 'default',
                                        label: 'Default order',
                                    },
                                    { value: 'name', label: 'Name (A–Z)' },
                                    { value: 'reverse', label: 'Name (Z–A)' },
                                ]}
                            />
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[700px] text-left text-sm">
                                <thead className="bg-muted/40 text-xs text-muted-foreground">
                                    <tr>
                                        {[
                                            'User',
                                            'Role',
                                            'Branch',
                                            'Status',
                                            'Actions',
                                        ].map((s) => (
                                            <th
                                                key={s}
                                                scope="col"
                                                className="px-4 py-3 font-medium"
                                            >
                                                {s}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {filtered.map((a) => (
                                        <tr key={a.id} className="border-t">
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-3">
                                                    <span className="grid size-9 place-items-center rounded-full bg-muted text-xs font-semibold">
                                                        {a.name
                                                            .split(' ')
                                                            .map((n) => n[0])
                                                            .slice(0, 2)
                                                            .join('')}
                                                    </span>
                                                    <div>
                                                        <p className="font-medium">
                                                            {a.name}
                                                        </p>
                                                        <p className="text-xs text-muted-foreground">
                                                            {a.email} ·{' '}
                                                            {employeeId(a.id)}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                {a.role || 'Unassigned'}
                                            </td>
                                            <td className="px-4 py-3">
                                                {a.branch || 'Unassigned'}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={
                                                        'rounded-md px-2 py-1 text-xs ' +
                                                        tones[a.status]
                                                    }
                                                >
                                                    {a.status}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <TableRowActions
                                                    actions={[
                                                        {
                                                            label: pending
                                                                ? 'Review'
                                                                : 'Edit',
                                                            icon: pending
                                                                ? Eye
                                                                : Pencil,
                                                            description:
                                                                (pending
                                                                    ? 'Review '
                                                                    : 'Edit ') +
                                                                a.name,
                                                            onClick: () =>
                                                                edit(a),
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
                                                className="py-16 text-center text-muted-foreground"
                                            >
                                                No matching accounts.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <footer className="border-t px-4 py-3 text-xs text-muted-foreground">
                            {filtered.length} records
                        </footer>
                    </section>
                )}
                <p className="text-xs text-muted-foreground">
                    Entries on this page are stored in this browser tab.
                </p>
            </main>
            {editor && (
                <AccountForm
                    key={editor.id}
                    account={editor}
                    accounts={accounts}
                    permissions={demo.permissions}
                    onCancel={() => setEditor(null)}
                    onSave={saveAccount}
                    onReject={
                        editor.status === 'Pending'
                            ? () => {
                                  setReject(editor);
                                  setEditor(null);
                              }
                            : undefined
                    }
                />
            )}
            <ConfirmationDialog
                open={reject !== null}
                title="Reject registration?"
                description={
                    'Reject ' +
                    (reject?.name ?? 'this applicant') +
                    '\u0027s fictional registration request.'
                }
                cancelLabel="Back to review"
                confirmLabel="Reject request"
                onCancel={() => {
                    setEditor(reject);
                    setReject(null);
                }}
                onConfirm={() => {
                    if (
                        reject &&
                        !save({
                            ...demo,
                            accounts: accounts.map((a) =>
                                a.id === reject.id
                                    ? { ...a, status: 'Rejected' }
                                    : a,
                            ),
                        })
                    )
                        return;
                    setReject(null);
                    setNotice('Registration entry rejected.');
                }}
            />
        </>
    );
}
