import { useCommerceWorkspace } from '@/hooks/use-commerce-workspace';
import { toast } from 'sonner';
import TableRowActions from '@/components/table-row-actions';
import TableToolbar from '@/components/table-toolbar';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import {
    Building2,
    CircleCheck,
    ClipboardCheck,
    TriangleAlert,
    Monitor,
    Pencil,
    Plus,
    Users,
} from 'lucide-react';
import KpiGrid from '@/components/kpi-grid';
import { Button } from '@/components/ui/button';
import BranchForm from '@/components/branch-form';
import RegisterSessions from '@/components/register-sessions';
import RegisterForm from '@/components/register-form';
import { expectedCash } from '@/lib/branch-demo';
import type {
    Branch,
    BranchDemo,
    Register,
    RegisterSession,
} from '@/lib/branch-demo';
import { useWorkspacePreview } from '@/lib/workspace-preview';

type ServerBranch = {
    id: number;
    code: string;
    name: string;
    address: string;
    phone: string;
    email: string;
    managerId: number | null;
    status: 'Active' | 'Inactive';
    opening: string;
    closing: string;
    main: boolean;
    registersCount: number;
};
type ServerRegister = {
    id: number;
    code: string;
    name: string;
    branchId: number;
    sellingWarehouseId: number | null;
    cashierId: number | null;
    status: 'Active' | 'Inactive';
    description: string;
    allowCashMovements: boolean;
    hasOpenShift: boolean;
};
type ManagerOption = { id: number; name: string; branches: string[] };
type WarehouseOption = { id: number; branchId: number; name: string };

export default function Branches({ path = '/branches' }: { path?: string }) {
    const { role } = useWorkspacePreview();
    const { data: commerce } = useCommerceWorkspace();
    const page = usePage<{
        branches: ServerBranch[];
        registers: ServerRegister[];
        managers: ManagerOption[];
        activeWarehouseOptions: WarehouseOption[];
        sessions: RegisterSession[];
    }>().props;
    const [query, setQuery] = useState(''),
        [filter, setFilter] = useState('All statuses'),
        [notice, setNotice] = useState('');
    const [sort, setSort] = useState('default');
    const [branch, setBranch] = useState<ServerBranch | null>(null),
        [register, setRegister] = useState<ServerRegister | null>(null);
    const isRegisters = path === '/branches/registers';
    const isSessions = path === '/branches/sessions';
    const title = isSessions
        ? 'Cash Reconciliation'
        : isRegisters
          ? 'POS Registers'
          : 'Branches';
    const data = useMemo<BranchDemo>(
        () => ({
            branches: page.branches.map((b) => ({
                ...b,
                managerId: b.managerId,
            })),
            registers: page.registers.map((r) => ({
                ...r,
                sellingWarehouseId: r.sellingWarehouseId ?? undefined,
                cashierId: null,
                description: r.description ?? '',
                allowCashMovements: r.allowCashMovements,
            })),
            sessions: (
                (isSessions ? commerce?.branches.sessions : page.sessions) ?? []
            ).map((session) => ({
                ...session,
                closedAt: session.closedAt ?? undefined,
                counted: session.counted ?? undefined,
                reviewedAt: session.reviewedAt ?? undefined,
            })),
        }),
        [page.branches, page.registers, page.sessions, commerce, isSessions],
    );
    const accounts = useMemo(
        () =>
            page.managers.map((m) => ({
                id: m.id,
                name: m.name,
                email: '',
                role: 'Manager' as const,
                branches: m.branches,
                branch: m.branches[0] ?? '',
                status: 'Active' as const,
            })),
        [page.managers],
    );
    const active = data.branches.filter((b) => b.status === 'Active');
    const assigned = page.managers.filter((m) => m.branches.length > 0).length;
    const branchName = (id: number) =>
        data.branches.find((b) => b.id === id)?.name ?? 'Unassigned';
    const userName = (id: number | null) =>
        page.managers.find((a) => a.id === id)?.name ?? 'Unassigned';
    const matches = (text: string, status: string) =>
        text.toLowerCase().includes(query.trim().toLowerCase()) &&
        (filter === 'All statuses' || filter === status);
    const visibleBranches = page.branches
        .filter((b) =>
            matches(b.name + ' ' + b.code + ' ' + b.address, b.status),
        )
        .sort((a, b) =>
            sort === 'name'
                ? a.name.localeCompare(b.name)
                : sort === 'reverse'
                  ? b.name.localeCompare(a.name)
                  : 0,
        );
    const visibleRegisters = page.registers
        .filter((r) =>
            matches(
                r.name + ' ' + r.code + ' ' + branchName(r.branchId),
                r.status,
            ),
        )
        .sort((a, b) =>
            sort === 'name'
                ? a.name.localeCompare(b.name)
                : sort === 'reverse'
                  ? b.name.localeCompare(a.name)
                  : 0,
        );
    const warehousesByBranch = page.activeWarehouseOptions;
    const warehouseName = (branchId: number, warehouseId?: number | null) =>
        warehousesByBranch.find(
            (w) => w.branchId === branchId && w.id === warehouseId,
        )?.name ?? 'Not configured';

    function add() {
        if (isRegisters) {
            setRegister({
                id: 0,
                code: '',
                name: '',
                branchId: active[0]?.id ?? 0,
                sellingWarehouseId: null,
                cashierId: null,
                status: 'Active',
                description: '',
                allowCashMovements: true,
                hasOpenShift: false,
            });
        } else {
            setBranch({
                id: 0,
                code: '',
                name: '',
                address: '',
                email: '',
                phone: '',
                managerId: null,
                status: 'Active',
                opening: '08:00',
                closing: '20:00',
                main: false,
                registersCount: 0,
            });
        }
    }
    const badge = (status: string) => (
        <span
            className={
                'rounded-md px-2 py-1 text-xs ' +
                (status === 'Active'
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'bg-muted text-muted-foreground')
            }
        >
            {status}
        </span>
    );

    function saveBranch(b: Branch) {
        const payload = {
            name: b.name,
            code: b.code,
            address: b.address,
            phone: b.phone,
            email: b.email,
            managerId: b.managerId,
            status: b.status,
            opening: b.opening,
            closing: b.closing,
            main: b.main,
        };
        const isNew = !page.branches.some((x) => x.id === b.id);
        router[isNew ? 'post' : 'patch'](
            isNew ? '/branches' : `/branches/${b.id}`,
            payload,
            {
                preserveScroll: true,
                onSuccess: () => {
                    setBranch(null);
                    setNotice('');
                    toast.success(
                        isNew
                            ? 'Branch added successfully.'
                            : 'Branch updated successfully.',
                        { description: 'Saved to the database.' },
                    );
                },
                onError: (errors) => {
                    const message =
                        Object.values(errors)[0] ?? 'Unable to save branch.';
                    setNotice(String(message));
                    toast.error('Unable to save branch.', {
                        description: String(message),
                    });
                },
            },
        );
    }
    function saveRegister(r: Register) {
        const payload = {
            name: r.name,
            code: r.code,
            branchId: r.branchId,
            sellingWarehouseId: r.sellingWarehouseId ?? null,
            status: r.status,
            description: r.description ?? '',
            allowCashMovements: r.allowCashMovements ?? true,
        };
        const isNew = !page.registers.some((x) => x.id === r.id);
        router[isNew ? 'post' : 'patch'](
            isNew ? '/branches/registers' : `/branches/registers/${r.id}`,
            payload,
            {
                preserveScroll: true,
                onSuccess: () => {
                    setRegister(null);
                    setNotice('');
                    toast.success(
                        isNew
                            ? 'Register added successfully.'
                            : 'Register updated successfully.',
                        { description: 'Saved to the database.' },
                    );
                },
                onError: (errors) => {
                    const message =
                        Object.values(errors)[0] ?? 'Unable to save register.';
                    setNotice(String(message));
                    toast.error('Unable to save register.', {
                        description: String(message),
                    });
                },
            },
        );
    }

    if (isSessions ? role !== 'Manager' : role !== 'Administrator')
        return (
            <main className="p-6">
                <Head title="Branches" />
                <p>
                    Select {isSessions ? 'Manager' : 'Administrator'} to access
                    this page.
                </p>
                <Link href="/dashboard" className="text-primary">
                    Dashboard
                </Link>
            </main>
        );
    return (
        <>
            <Head title={title} />
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="mb-1 text-xs font-semibold tracking-wide text-primary uppercase">
                            {isSessions ? 'Commerce / Sales' : 'Administration'}
                        </p>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {title}
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {isSessions
                                ? 'View recorded shifts and closed-shift cash balances.'
                                : isRegisters
                                  ? 'Configure individual checkout counters and terminals.'
                                  : 'Manage business locations and checkout registers.'}
                        </p>
                    </div>
                    {isSessions ? (
                        <Link
                            href="/dashboard"
                            className="rounded-md border bg-card px-3 py-2 text-sm hover:bg-accent"
                        >
                            Dashboard
                        </Link>
                    ) : (
                        <Button onClick={add}>
                            <Plus size={16} />
                            {isRegisters ? 'Add POS register' : 'Add branch'}
                        </Button>
                    )}
                </header>
                <KpiGrid
                    metrics={
                        isSessions
                            ? [
                                  {
                                      label: 'Open shifts',
                                      value: data.sessions.filter(
                                          (s) => !s.closedAt,
                                      ).length,
                                      detail: 'Recorded cashier sessions',
                                      icon: Monitor,
                                      tone: 'neutral',
                                      accent: true,
                                  },
                                  {
                                      label: 'Closed shifts',
                                      value: data.sessions.filter(
                                          (s) => !!s.closedAt,
                                      ).length,
                                      detail: 'Recorded closed sessions',
                                      icon: CircleCheck,
                                      tone: 'neutral',
                                      accent: true,
                                  },
                                  {
                                      label: 'Pending review',
                                      value: data.sessions.filter(
                                          (s) => s.closedAt && !s.reviewedAt,
                                      ).length,
                                      detail: 'Awaiting reconciliation review',
                                      icon: ClipboardCheck,
                                      tone: 'neutral',
                                      accent: true,
                                  },
                                  {
                                      label: 'Cash discrepancies',
                                      value: data.sessions.filter(
                                          (s) =>
                                              s.closedAt &&
                                              s.counted !== undefined &&
                                              s.counted !== expectedCash(s),
                                      ).length,
                                      detail: 'Recorded cash variances',
                                      icon: TriangleAlert,
                                      tone: 'neutral',
                                      accent: true,
                                  },
                              ]
                            : isRegisters
                              ? [
                                    {
                                        label: 'Total registers',
                                        value: data.registers.length,
                                        detail: 'Configured checkout terminals',
                                        icon: Monitor,
                                        tone: 'info',
                                        accent: true,
                                    },
                                    {
                                        label: 'Active registers',
                                        value: data.registers.filter(
                                            (r) => r.status === 'Active',
                                        ).length,
                                        detail: 'Enabled terminals',
                                        icon: CircleCheck,
                                        tone: 'positive',
                                        accent: true,
                                    },
                                    {
                                        label: 'Open shifts',
                                        value: page.registers.filter(
                                            (r) => r.hasOpenShift,
                                        ).length,
                                        detail: 'Current cashier sessions',
                                        icon: Users,
                                        tone: 'info',
                                        accent: true,
                                    },
                                    {
                                        label: 'Inactive registers',
                                        value: data.registers.filter(
                                            (r) => r.status === 'Inactive',
                                        ).length,
                                        detail: 'Disabled terminals',
                                        icon: Monitor,
                                        tone: 'structure',
                                        accent: true,
                                    },
                                ]
                              : [
                                    {
                                        label: 'Total branches',
                                        value: data.branches.length,
                                        detail: 'Configured business locations',
                                        icon: Building2,
                                        tone: 'info',
                                        accent: true,
                                    },
                                    {
                                        label: 'Active branches',
                                        value: active.length,
                                        detail: 'Enabled locations',
                                        icon: CircleCheck,
                                        tone: 'positive',
                                        accent: true,
                                    },
                                    {
                                        label: 'Registers',
                                        value: data.registers.length,
                                        detail: 'Across configured branches',
                                        icon: Monitor,
                                        tone: 'structure',
                                        accent: true,
                                    },
                                    {
                                        label: 'Assigned managers',
                                        value: assigned,
                                        detail: 'Managers with branch assignments',
                                        icon: Users,
                                        tone: 'info',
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
                {!isSessions && (
                    <section className="rounded-lg border bg-card">
                        <div className="border-b p-3">
                            <TableToolbar
                                search={query}
                                onSearch={setQuery}
                                searchPlaceholder={
                                    isRegisters
                                        ? 'Search registers...'
                                        : 'Search branches...'
                                }
                                fields={[
                                    {
                                        name: 'status',
                                        label: 'Status',
                                        type: 'select',
                                        options: [
                                            'All statuses',
                                            'Active',
                                            'Inactive',
                                        ].map((v) => ({ value: v, label: v })),
                                    },
                                ]}
                                filters={{ status: filter }}
                                defaults={{ status: 'All statuses' }}
                                onFilter={(v) => setFilter(v.status)}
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
                                        {(isRegisters
                                            ? [
                                                  'Register',
                                                  'Branch',
                                                  'Selling warehouse',
                                                  'Current cashier',
                                                  'Status',
                                                  'Action',
                                              ]
                                            : [
                                                  'Branch',
                                                  'Location',
                                                  'Manager',
                                                  'Registers',
                                                  'Status',
                                                  'Action',
                                              ]
                                        ).map((h) => (
                                            <th
                                                scope="col"
                                                key={h}
                                                className="px-4 py-3 font-medium"
                                            >
                                                {h}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {isRegisters
                                        ? visibleRegisters.map((r) => (
                                              <tr
                                                  key={r.id}
                                                  className="border-t"
                                              >
                                                  <td className="px-4 py-3">
                                                      <p className="font-medium">
                                                          {r.name}
                                                      </p>
                                                      <p className="text-xs text-muted-foreground">
                                                          {r.code}
                                                      </p>
                                                  </td>
                                                  <td className="px-4 py-3">
                                                      {branchName(r.branchId)}
                                                  </td>
                                                  <td className="px-4 py-3">
                                                      {warehouseName(
                                                          r.branchId,
                                                          r.sellingWarehouseId,
                                                      )}
                                                  </td>
                                                  <td className="px-4 py-3">
                                                      {page.registers.find(
                                                          (x) => x.id === r.id,
                                                      )?.hasOpenShift
                                                          ? 'Shift open'
                                                          : 'Unassigned'}
                                                  </td>
                                                  <td className="px-4 py-3">
                                                      {badge(r.status)}
                                                  </td>
                                                  <td className="px-4 py-3">
                                                      <TableRowActions
                                                          actions={[
                                                              {
                                                                  label: 'Edit',
                                                                  icon: Pencil,
                                                                  description:
                                                                      'Edit ' +
                                                                      r.code,
                                                                  onClick: () =>
                                                                      setRegister(
                                                                          r,
                                                                      ),
                                                              },
                                                          ]}
                                                      />
                                                  </td>
                                              </tr>
                                          ))
                                        : visibleBranches.map((b) => (
                                              <tr
                                                  key={b.id}
                                                  className="border-t"
                                              >
                                                  <td className="px-4 py-3">
                                                      <p className="font-medium">
                                                          {b.name}
                                                      </p>
                                                      <p className="text-xs text-muted-foreground">
                                                          {b.code}
                                                          {b.main
                                                              ? ' • Main location'
                                                              : ''}
                                                      </p>
                                                  </td>
                                                  <td className="px-4 py-3">
                                                      {b.address}
                                                  </td>
                                                  <td className="px-4 py-3">
                                                      {userName(b.managerId)}
                                                  </td>
                                                  <td className="px-4 py-3">
                                                      {b.registersCount}
                                                  </td>
                                                  <td className="px-4 py-3">
                                                      {badge(b.status)}
                                                  </td>
                                                  <td className="px-4 py-3">
                                                      <TableRowActions
                                                          actions={[
                                                              {
                                                                  label: 'Edit',
                                                                  icon: Pencil,
                                                                  description:
                                                                      'Edit ' +
                                                                      b.name,
                                                                  onClick: () =>
                                                                      setBranch(
                                                                          b,
                                                                      ),
                                                              },
                                                          ]}
                                                      />
                                                  </td>
                                              </tr>
                                          ))}
                                    {(isRegisters
                                        ? visibleRegisters.length
                                        : visibleBranches.length) === 0 && (
                                        <tr>
                                            <td
                                                colSpan={6}
                                                className="py-16 text-center text-muted-foreground"
                                            >
                                                No matching records.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <footer className="border-t px-4 py-3 text-xs text-muted-foreground">
                            {isRegisters
                                ? visibleRegisters.length
                                : visibleBranches.length}{' '}
                            records
                        </footer>
                    </section>
                )}
                {isSessions && (
                    <RegisterSessions
                        data={data}
                        onSave={() => {
                            toast.error(
                                'Shift operations are not connected yet.',
                            );
                        }}
                    />
                )}
                <p className="text-xs text-muted-foreground">
                    {isSessions
                        ? 'Latest 200 recorded sessions at your active assigned branches. Shift operations and reconciliation writes are not connected yet.'
                        : 'Branch and register changes are saved to PostgreSQL.'}
                </p>
            </main>
            {branch && (
                <BranchForm
                    key={branch.id || 'new-branch'}
                    branch={branch}
                    data={data}
                    accounts={accounts}
                    onCancel={() => setBranch(null)}
                    onSave={saveBranch}
                />
            )}
            {register && (
                <RegisterForm
                    key={register.id || 'new-register'}
                    register={{
                        ...register,
                        sellingWarehouseId:
                            register.sellingWarehouseId ?? undefined,
                    }}
                    data={data}
                    onCancel={() => setRegister(null)}
                    onSave={saveRegister}
                    warehouseOptions={page.activeWarehouseOptions}
                />
            )}
        </>
    );
}
