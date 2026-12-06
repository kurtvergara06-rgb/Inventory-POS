import { useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
    ShieldCheck,
    BriefcaseBusiness,
    Boxes,
    ScanBarcode,
    UsersRound,
    Building2,
    Package,
    ArrowLeftRight,
    ShoppingBag,
    Receipt,
    ChartNoAxesCombined,
    Settings2,
    History,
    Layers3,
    LockKeyhole,
    Search,
    RotateCcw,
    Save,
    Shield,
    ChevronDown,
} from 'lucide-react';
import { toast } from 'sonner';
import ConfirmationDialog from '@/components/confirmation-dialog';
import { Head, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { permissionGroups, samePermissions } from '@/lib/permission-groups';

type Permissions = Record<string, string[]>;
const roles: Record<string, { icon: LucideIcon; description: string }> = {
    Administrator: {
        icon: ShieldCheck,
        description: 'Accounts, branches and business governance.',
    },
    Manager: {
        icon: BriefcaseBusiness,
        description: 'Operations, approvals and business reporting.',
    },
    'Inventory Officer': {
        icon: Boxes,
        description: 'Products, stock and inspected deliveries.',
    },
    Cashier: {
        icon: ScanBarcode,
        description: 'Register shifts, checkout and sales.',
    },
};
const moduleIcons: Record<string, LucideIcon> = {
    people: UsersRound,
    branches: Building2,
    sales: Receipt,
    catalog: Package,
    inventory: ArrowLeftRight,
    purchasing: ShoppingBag,
    reports: ChartNoAxesCombined,
    audit: History,
    settings: Settings2,
};
export default function WorkspacePermissions({
    defaults,
    permissions,
}: {
    defaults: Permissions;
    permissions: Permissions;
}) {
    const [confirm, setConfirm] = useState(false);
    const [pendingRole, setPendingRole] = useState<string | null>(null);
    const [restore, setRestore] = useState(false);
    const [query, setQuery] = useState('');
    const form = useForm({ role: 'Manager', paths: permissions.Manager ?? [] });
    const locked = form.data.role === 'Administrator';
    const saved = permissions[form.data.role] ?? defaults[form.data.role] ?? [];
    const dirty = !samePermissions(form.data.paths, saved);
    const available = defaults[form.data.role] ?? [];
    const groups = permissionGroups(available);
    const search = query.trim().toLowerCase();
    const filtered = groups
        .map((group) => ({
            ...group,
            items: group.items.filter((item) =>
                [group.label, item.label, item.description, item.path]
                    .join(' ')
                    .toLowerCase()
                    .includes(search),
            ),
        }))
        .filter((group) => group.items.length);
    const RoleIcon = roles[form.data.role]?.icon ?? Shield;
    function choose(role: string) {
        form.clearErrors();
        form.setData({
            role,
            paths: [...(permissions[role] ?? defaults[role] ?? [])],
        });
        setQuery('');
        setPendingRole(null);
    }
    function toggle(path: string, checked: boolean) {
        if (locked || form.processing) return;
        form.clearErrors();
        form.setData(
            'paths',
            checked
                ? [...new Set([...form.data.paths, path])]
                : form.data.paths.filter((value) => value !== path),
        );
    }
    function permission(
        item: ReturnType<typeof permissionGroups>[number]['items'][number],
    ) {
        return (
            <label
                key={item.path}
                className={
                    'flex cursor-pointer items-start gap-3 rounded-md px-3 py-2.5 transition-colors hover:bg-muted/50 ' +
                    (locked || form.processing ? 'cursor-default' : '')
                }
            >
                <Checkbox
                    className="mt-0.5"
                    disabled={locked || form.processing}
                    checked={form.data.paths.includes(item.path)}
                    onCheckedChange={(value) =>
                        toggle(item.path, value === true)
                    }
                />
                <span className="min-w-0">
                    <span className="block text-sm font-medium">
                        {item.label}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                        {item.description}
                    </span>
                </span>
            </label>
        );
    }
    return (
        <main className="mx-auto w-full max-w-[1600px] space-y-5 p-4 md:p-6">
            <Head title="Roles & Permissions" />
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="mb-1 text-xs font-semibold tracking-wide text-primary uppercase">
                        User management
                    </p>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Roles & Permissions
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Choose a role and manage the workspaces its accounts can
                        access.
                    </p>
                </div>
                <span className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-xs text-muted-foreground">
                    <ShieldCheck size={15} className="text-primary" />
                    Access enforced by the server
                </span>
            </header>
            <section className="grid items-start gap-4 lg:grid-cols-[290px_minmax(0,1fr)]">
                <aside
                    className="space-y-3 lg:sticky lg:top-4"
                    aria-label="Business roles"
                >
                    <div className="rounded-xl border bg-card p-3">
                        <p className="mb-3 px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            Role templates
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                            {Object.keys(defaults).map((role) => {
                                const Icon = roles[role]?.icon ?? Shield;
                                const selected = form.data.role === role;
                                return (
                                    <button
                                        type="button"
                                        key={role}
                                        aria-pressed={selected}
                                        disabled={form.processing}
                                        className={
                                            'flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 ' +
                                            (selected
                                                ? 'border-primary/40 bg-primary/10'
                                                : 'border-transparent hover:border-border hover:bg-muted/40')
                                        }
                                        onClick={() => {
                                            if (role === form.data.role) return;
                                            if (dirty) setPendingRole(role);
                                            else choose(role);
                                        }}
                                    >
                                        <span
                                            className={
                                                'grid size-9 shrink-0 place-items-center rounded-md ' +
                                                (selected
                                                    ? 'bg-primary/15 text-primary'
                                                    : 'bg-muted text-muted-foreground')
                                            }
                                        >
                                            <Icon size={18} />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-sm font-semibold">
                                                {role}
                                            </span>
                                            <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                                                {roles[role]?.description}
                                            </span>
                                            <span className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                                                {role === 'Administrator' ? (
                                                    <>
                                                        <LockKeyhole
                                                            size={12}
                                                        />
                                                        Protected role
                                                    </>
                                                ) : (
                                                    <>
                                                        {
                                                            (
                                                                permissions[
                                                                    role
                                                                ] ?? []
                                                            ).length
                                                        }{' '}
                                                        of{' '}
                                                        {defaults[role].length}{' '}
                                                        enabled
                                                    </>
                                                )}
                                            </span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                    <p className="flex items-start gap-2 px-1 text-xs leading-relaxed text-muted-foreground">
                        <LockKeyhole size={14} className="mt-0.5 shrink-0" />
                        Branch assignments still limit which records an account
                        can access.
                    </p>
                </aside>
                <form
                    className="min-w-0 overflow-hidden rounded-xl border bg-card"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (!locked && dirty && !form.processing)
                            setConfirm(true);
                    }}
                >
                    <header className="flex flex-wrap items-start justify-between gap-3 border-b p-4 md:p-5">
                        <div className="flex items-start gap-3">
                            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                                <RoleIcon size={21} />
                            </span>
                            <div>
                                <h2 className="font-semibold">
                                    {form.data.role} permissions
                                </h2>
                                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                    {locked
                                        ? 'Administrator access is protected and cannot be edited.'
                                        : 'Changes apply to every account using this role, within its existing responsibilities.'}
                                </p>
                            </div>
                        </div>
                        <span
                            role="status"
                            className={
                                'rounded-md border px-2.5 py-1 text-xs font-medium ' +
                                (dirty
                                    ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                                    : 'text-muted-foreground')
                            }
                        >
                            {locked
                                ? 'Protected'
                                : dirty
                                  ? 'Unsaved changes'
                                  : 'Saved configuration'}
                        </span>
                    </header>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/20 px-4 py-3 md:px-5">
                        <div>
                            <p className="text-sm font-medium">
                                {form.data.paths.length}
                                <span className="font-normal text-muted-foreground">
                                    {' '}
                                    / {available.length} permissions enabled
                                </span>
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                {groups.length} workspace groups
                            </p>
                        </div>
                        <div className="relative w-full sm:w-64">
                            <Search
                                size={15}
                                aria-hidden="true"
                                className="pointer-events-none absolute top-2.5 left-3 text-muted-foreground"
                            />
                            <Input
                                className="bg-background pl-9"
                                aria-label="Search permissions"
                                placeholder="Search permissions…"
                                value={query}
                                onChange={(event) =>
                                    setQuery(event.target.value)
                                }
                            />
                        </div>
                    </div>
                    <div className="grid gap-3 p-4 md:p-5 2xl:grid-cols-2">
                        {filtered.map((group) => {
                            const Icon = moduleIcons[group.key] ?? Layers3;
                            const primary = group.items.filter(
                                (item) => !item.related,
                            );
                            const related = group.items.filter(
                                (item) => item.related,
                            );
                            return (
                                <section
                                    key={group.key}
                                    className="min-w-0 self-start overflow-hidden rounded-lg border"
                                >
                                    <header className="flex items-start gap-2.5 border-b bg-muted/20 px-3 py-3">
                                        <span className="grid size-8 shrink-0 place-items-center rounded-md border bg-background text-primary">
                                            <Icon size={16} />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <h3 className="text-sm font-semibold">
                                                {group.label}
                                            </h3>
                                            <p className="mt-0.5 text-xs text-muted-foreground">
                                                {group.description}
                                            </p>
                                        </div>
                                        <span className="pt-1 text-xs text-muted-foreground tabular-nums">
                                            {
                                                group.items.filter((item) =>
                                                    form.data.paths.includes(
                                                        item.path,
                                                    ),
                                                ).length
                                            }
                                            /{group.items.length}
                                        </span>
                                    </header>
                                    <div className="p-1">
                                        {primary.map(permission)}
                                        {related.length > 0 &&
                                            (search ? (
                                                related.map(permission)
                                            ) : (
                                                <details
                                                    className={
                                                        primary.length
                                                            ? 'mt-1 border-t pt-1'
                                                            : ''
                                                    }
                                                >
                                                    <summary className="flex cursor-pointer list-none items-center justify-between rounded-md px-3 py-2.5 text-xs font-medium text-muted-foreground hover:bg-muted/40">
                                                        Related screens &
                                                        shortcuts (
                                                        {related.length})
                                                        <ChevronDown
                                                            size={14}
                                                        />
                                                    </summary>
                                                    <div>
                                                        {related.map(
                                                            permission,
                                                        )}
                                                    </div>
                                                </details>
                                            ))}
                                    </div>
                                </section>
                            );
                        })}
                        {!filtered.length && (
                            <div className="py-12 text-center 2xl:col-span-2">
                                <Search
                                    size={24}
                                    className="mx-auto mb-3 text-muted-foreground"
                                />
                                <p className="text-sm font-medium">
                                    No matching permissions
                                </p>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="mt-2"
                                    onClick={() => setQuery('')}
                                >
                                    <RotateCcw size={14} />
                                    Clear search
                                </Button>
                            </div>
                        )}
                    </div>
                    {Object.values(form.errors).length > 0 && (
                        <div
                            role="alert"
                            className="mx-4 mb-4 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive md:mx-5"
                        >
                            {Object.values(form.errors).map((error, index) => (
                                <p key={index}>{error}</p>
                            ))}
                        </div>
                    )}
                    <footer className="flex flex-wrap items-center justify-between gap-3 border-t bg-card px-4 py-3 md:px-5">
                        <p className="text-xs text-muted-foreground">
                            {locked
                                ? 'Administrator defaults stay protected.'
                                : 'Review your changes before saving.'}
                        </p>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={
                                    locked ||
                                    form.processing ||
                                    samePermissions(form.data.paths, available)
                                }
                                onClick={() => setRestore(true)}
                            >
                                <RotateCcw size={15} />
                                Restore defaults
                            </Button>
                            <Button
                                disabled={locked || form.processing || !dirty}
                            >
                                <Save size={15} />
                                {form.processing
                                    ? 'Saving…'
                                    : 'Save permissions'}
                            </Button>
                        </div>
                    </footer>
                </form>
            </section>
            <ConfirmationDialog
                tone="positive"
                icon={ShieldCheck}
                processing={form.processing}
                open={confirm}
                title="Save role permissions?"
                description={`Apply these permissions to all ${form.data.role} accounts? Branch assignments and role boundaries will still apply.`}
                cancelLabel="Keep editing"
                confirmLabel={form.processing ? 'Saving…' : 'Save permissions'}
                onCancel={() => {
                    if (!form.processing) setConfirm(false);
                }}
                onConfirm={() => {
                    if (!form.processing)
                        form.patch('/team/roles', {
                            preserveScroll: true,
                            onSuccess: () => {
                                setConfirm(false);
                                toast.success('Permissions saved.');
                            },
                            onError: () => {
                                setConfirm(false);
                                toast.error(
                                    'Unable to save permissions. Your draft has been retained.',
                                );
                            },
                        });
                }}
            />
            <ConfirmationDialog
                open={pendingRole !== null}
                title="Discard permission changes?"
                description="Your unsaved changes for this role will be lost. Saved permissions will stay unchanged."
                cancelLabel="Keep editing"
                confirmLabel="Discard & switch role"
                onCancel={() => setPendingRole(null)}
                onConfirm={() => {
                    if (pendingRole) choose(pendingRole);
                }}
            />
            <ConfirmationDialog
                tone="positive"
                icon={RotateCcw}
                open={restore}
                title="Restore role defaults?"
                description="Replace this draft with the role’s default permissions. Save permissions to apply the change."
                cancelLabel="Keep editing"
                confirmLabel="Restore draft defaults"
                onCancel={() => setRestore(false)}
                onConfirm={() => {
                    form.clearErrors();
                    form.setData('paths', [...available]);
                    setRestore(false);
                }}
            />
        </main>
    );
}
WorkspacePermissions.layout = {
    breadcrumbs: [{ title: 'Roles & Permissions', href: '/team/roles' }],
};
