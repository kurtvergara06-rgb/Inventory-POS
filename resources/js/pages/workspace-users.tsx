import TableRowActions from '@/components/table-row-actions';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    BadgeCheck,
    Building2,
    ChevronLeft,
    ChevronRight,
    ShieldAlert,
    Users,
    UserRoundCog,
    Eye,
    RotateCcw,
    CirclePause,
    CirclePlay,
    UserRoundX,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { DetailsStatus } from '@/components/details-dialog';
import KpiGrid from '@/components/kpi-grid';
import TableToolbar from '@/components/table-toolbar';
import ConfirmationDialog from '@/components/confirmation-dialog';
import { toast } from 'sonner';
import { useInitials } from '@/hooks/use-initials';

type Account = {
    id: number;
    name: string;
    email: string;
    verified: boolean;
    suspended: boolean;
    rejected: boolean;
    roles: string[];
    branches: string[];
    branchIds: number[];
};
type Directory = {
    data: Account[];
    prev_page_url: string | null;
    next_page_url: string | null;
    current_page: number;
    last_page: number;
    from: number | null;
    to: number | null;
    total: number;
};
type Criteria = {
    q: string;
    role: string;
    branch: string;
    verification: string;
    sort: string;
};
type Props = {
    pending?: boolean;
    users: Directory;
    criteria: Criteria;
    roleOptions: string[];
    branchOptions: { id: number; name: string }[];
    summary: {
        accounts: number;
        verified: number;
        unassigned: number;
        branches: number;
    };
};
const defaults = { role: 'all', branch: 'all', verification: 'all' };
const sortOptions = [
    { value: 'name', label: 'Name (A–Z)' },
    { value: 'name-desc', label: 'Name (Z–A)' },
    { value: 'recent', label: 'Newest accounts' },
];
const columns = ['Account', 'Role', 'Branch', 'Email verification', 'Actions'];

function visit(criteria: Criteria) {
    router.get(
        window.location.pathname === '/team/pending'
            ? '/team/pending'
            : '/team',
        {
            q: criteria.q || undefined,
            role: criteria.role === 'all' ? undefined : criteria.role,
            branch: criteria.branch === 'all' ? undefined : criteria.branch,
            verification:
                criteria.verification === 'all'
                    ? undefined
                    : criteria.verification,
            sort: criteria.sort === 'name' ? undefined : criteria.sort,
        },
        { preserveScroll: true, preserveState: true, replace: true },
    );
}

export default function WorkspaceUsers({
    pending = false,
    users,
    criteria,
    roleOptions,
    branchOptions,
    summary,
}: Props) {
    const [confirmation, setConfirmation] = useState<{
        user: Account;
        action: 'assignment' | 'status' | 'reject';
    } | null>(null);
    const [saving, setSaving] = useState(false);
    const [discard, setDiscard] = useState(false);
    const [selected, setSelected] = useState<Account | null>(null);
    const assignment = useForm({ role: '', branch_ids: [] as number[] });
    const [search, setSearch] = useState(criteria.q);
    const getInitials = useInitials();
    const { q, role, branch, verification, sort } = criteria;
    useEffect(() => {
        if (search.trim() === q) return;
        const timeout = window.setTimeout(
            () => visit({ q: search.trim(), role, branch, verification, sort }),
            320,
        );
        return () => window.clearTimeout(timeout);
    }, [search, q, role, branch, verification, sort]);

    function confirmSave() {
        if (!confirmation || saving) return;
        const { user, action } = confirmation;
        setSaving(true);
        const options = {
            preserveScroll: true,
            onSuccess: () => {
                setConfirmation(null);
                if (action === 'assignment') setSelected(null);
                toast.success('Account access updated.');
            },
            onError: (errors: Record<string, string>) => {
                setConfirmation(null);
                toast.error(
                    Object.values(errors)[0] ?? 'Unable to update account.',
                );
            },
            onFinish: () => setSaving(false),
        };
        if (action === 'assignment')
            assignment.patch(`/team/${user.id}/assignment`, options);
        else
            router.patch(
                `/team/${user.id}/${action}`,
                action === 'status' ? { suspended: !user.suspended } : {},
                options,
            );
    }

    const isFiltered = Boolean(
        q || role !== 'all' || branch !== 'all' || verification !== 'all',
    );

    return (
        <>
            <Head title={pending ? 'Pending Requests' : 'Users'} />
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {pending ? 'Pending Requests' : 'Users'}
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Find accounts and review their roles, branch
                            assignments, and email status.
                        </p>
                    </div>
                    <Button variant="outline" asChild>
                        <Link href="/dashboard">
                            <ArrowLeft aria-hidden="true" />
                            Dashboard
                        </Link>
                    </Button>
                </header>
                <KpiGrid
                    metrics={[
                        {
                            label: 'Total accounts',
                            value: summary.accounts,
                            detail: 'Registered users',
                            icon: Users,
                            tone: 'info',
                        },
                        {
                            label: 'Verified email',
                            value: summary.verified,
                            detail: 'Email confirmed',
                            icon: BadgeCheck,
                            tone: 'positive',
                        },
                        {
                            label: 'Unassigned role',
                            value: summary.unassigned,
                            detail: 'No business role assigned',
                            icon: ShieldAlert,
                            tone: 'warning',
                        },
                        {
                            label: 'Assigned to a branch',
                            value: summary.branches,
                            detail: 'Accounts with a branch assignment',
                            icon: Building2,
                            tone: 'structure',
                        },
                    ]}
                />
                <section className="rounded-xl border bg-card">
                    <div className="border-b p-3">
                        <TableToolbar
                            search={search}
                            onSearch={(value) => setSearch(value.slice(0, 150))}
                            searchPlaceholder="Search name or email…"
                            fields={[
                                {
                                    name: 'role',
                                    label: 'Role',
                                    type: 'select',
                                    options: [
                                        { value: 'all', label: 'All roles' },
                                        ...roleOptions.map((name) => ({
                                            value: name,
                                            label: name,
                                        })),
                                        {
                                            value: 'unassigned',
                                            label: 'Unassigned',
                                        },
                                    ],
                                },
                                {
                                    name: 'branch',
                                    label: 'Branch',
                                    type: 'select',
                                    options: [
                                        { value: 'all', label: 'All branches' },
                                        ...branchOptions.map((location) => ({
                                            value: String(location.id),
                                            label: location.name,
                                        })),
                                    ],
                                },
                                {
                                    name: 'verification',
                                    label: 'Email verification',
                                    type: 'select',
                                    options: [
                                        { value: 'all', label: 'All statuses' },
                                        {
                                            value: 'verified',
                                            label: 'Verified',
                                        },
                                        {
                                            value: 'pending',
                                            label: 'Pending verification',
                                        },
                                    ],
                                },
                            ]}
                            filters={{ role, branch, verification }}
                            defaults={defaults}
                            onFilter={(value) =>
                                visit({
                                    q: search.trim(),
                                    sort,
                                    role: value.role,
                                    branch: value.branch,
                                    verification: value.verification,
                                })
                            }
                            sort={sort}
                            defaultSort="name"
                            sortOptions={sortOptions}
                            onSort={(value) =>
                                visit({
                                    ...criteria,
                                    q: search.trim(),
                                    sort: value,
                                })
                            }
                        />
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[660px] text-left text-sm">
                            <thead className="bg-muted/40 text-xs text-muted-foreground">
                                <tr>
                                    {columns.map((label) => (
                                        <th
                                            key={label}
                                            scope="col"
                                            className="px-4 py-3 font-medium"
                                        >
                                            {label}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {users.data.map((user) => (
                                    <tr key={user.id} className="border-t">
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <Avatar className="size-9">
                                                    <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                                                        {getInitials(user.name)}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div>
                                                    <p className="font-medium">
                                                        {user.name}
                                                    </p>
                                                    <p className="text-xs break-all text-muted-foreground">
                                                        {user.email}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap gap-1.5">
                                                {user.roles.length ? (
                                                    user.roles.map((name) => (
                                                        <DetailsStatus
                                                            key={name}
                                                            tone={'info'}
                                                        >
                                                            {name}
                                                        </DetailsStatus>
                                                    ))
                                                ) : (
                                                    <DetailsStatus tone="neutral">
                                                        Unassigned
                                                    </DetailsStatus>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            {user.branches.join(', ') || (
                                                <span className="text-muted-foreground">
                                                    Unassigned
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <DetailsStatus
                                                tone={
                                                    user.verified
                                                        ? 'positive'
                                                        : 'warning'
                                                }
                                            >
                                                {user.verified
                                                    ? 'Verified'
                                                    : 'Pending verification'}
                                            </DetailsStatus>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <TableRowActions
                                                    actions={[
                                                        {
                                                            label: user.rejected
                                                                ? 'Reconsider'
                                                                : pending
                                                                  ? 'Review'
                                                                  : 'Assign access',
                                                            icon: user.rejected
                                                                ? RotateCcw
                                                                : pending
                                                                  ? Eye
                                                                  : UserRoundCog,
                                                            description:
                                                                (user.rejected
                                                                    ? 'Reconsider '
                                                                    : pending
                                                                      ? 'Review '
                                                                      : 'Assign access for ') +
                                                                user.name,
                                                            disabled:
                                                                !user.verified ||
                                                                user.roles.includes(
                                                                    'Administrator',
                                                                ),
                                                            onClick: () => {
                                                                assignment.clearErrors();
                                                                assignment.setData(
                                                                    {
                                                                        role:
                                                                            user
                                                                                .roles[0] ??
                                                                            '',
                                                                        branch_ids:
                                                                            user.branchIds,
                                                                    },
                                                                );
                                                                setSelected(
                                                                    user,
                                                                );
                                                            },
                                                        },
                                                        ...(!pending &&
                                                        !user.roles.includes(
                                                            'Administrator',
                                                        )
                                                            ? [
                                                                  {
                                                                      label: user.suspended
                                                                          ? 'Reactivate'
                                                                          : 'Suspend',
                                                                      icon: user.suspended
                                                                          ? CirclePlay
                                                                          : CirclePause,
                                                                      description:
                                                                          (user.suspended
                                                                              ? 'Reactivate '
                                                                              : 'Suspend ') +
                                                                          user.name,
                                                                      destructive:
                                                                          !user.suspended,
                                                                      onClick:
                                                                          () =>
                                                                              setConfirmation(
                                                                                  {
                                                                                      user,
                                                                                      action: 'status',
                                                                                  },
                                                                              ),
                                                                  },
                                                              ]
                                                            : []),
                                                        ...(pending
                                                            ? [
                                                                  {
                                                                      label: 'Reject',
                                                                      icon: UserRoundX,
                                                                      description:
                                                                          'Reject ' +
                                                                          user.name,
                                                                      destructive: true,
                                                                      onClick:
                                                                          () =>
                                                                              setConfirmation(
                                                                                  {
                                                                                      user,
                                                                                      action: 'reject',
                                                                                  },
                                                                              ),
                                                                  },
                                                              ]
                                                            : []),
                                                    ]}
                                                />
                                                {user.suspended && (
                                                    <DetailsStatus tone="warning">
                                                        Suspended
                                                    </DetailsStatus>
                                                )}
                                                {user.rejected && (
                                                    <DetailsStatus tone="warning">
                                                        Rejected
                                                    </DetailsStatus>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {!users.data.length && (
                                    <tr>
                                        <td
                                            colSpan={columns.length}
                                            className="p-10 text-center"
                                        >
                                            <Users
                                                aria-hidden="true"
                                                className="mx-auto mb-2 size-6 text-muted-foreground"
                                            />
                                            <p className="font-medium">
                                                {isFiltered
                                                    ? 'No matching accounts'
                                                    : 'No accounts found'}
                                            </p>
                                            {isFiltered && (
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="mt-2"
                                                    onClick={() => {
                                                        setSearch('');
                                                        visit({
                                                            ...defaults,
                                                            q: '',
                                                            sort,
                                                        });
                                                    }}
                                                >
                                                    Clear search and filters
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    <footer className="flex flex-wrap items-center justify-between gap-3 border-t p-3 text-xs text-muted-foreground">
                        <p>
                            {users.total
                                ? `Showing ${users.from ?? 0}–${users.to ?? 0} of ${users.total} accounts`
                                : '0 accounts'}
                        </p>
                        {users.last_page > 1 && (
                            <nav
                                aria-label="User directory pages"
                                className="flex items-center gap-2"
                            >
                                {users.prev_page_url && (
                                    <Button
                                        asChild
                                        variant="outline"
                                        size="icon"
                                    >
                                        <Link
                                            href={users.prev_page_url}
                                            aria-label="Previous page"
                                        >
                                            <ChevronLeft />
                                        </Link>
                                    </Button>
                                )}
                                <span>
                                    Page {users.current_page} of{' '}
                                    {users.last_page}
                                </span>
                                {users.next_page_url && (
                                    <Button
                                        asChild
                                        variant="outline"
                                        size="icon"
                                    >
                                        <Link
                                            href={users.next_page_url}
                                            aria-label="Next page"
                                        >
                                            <ChevronRight />
                                        </Link>
                                    </Button>
                                )}
                            </nav>
                        )}
                    </footer>
                </section>
            </main>
            <Dialog
                open={selected !== null}
                onOpenChange={(open) => {
                    if (!open && !saving) setDiscard(true);
                }}
            >
                <DialogContent
                    onInteractOutside={(event) => event.preventDefault()}
                    onEscapeKeyDown={(event) => event.preventDefault()}
                >
                    <DialogHeader>
                        <DialogTitle>Assign account access</DialogTitle>
                        <DialogDescription>
                            {selected?.name} · {selected?.email}
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        className="space-y-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            if (selected)
                                setConfirmation({
                                    user: selected,
                                    action: 'assignment',
                                });
                        }}
                    >
                        <label className="grid gap-2 text-sm">
                            Role
                            <select
                                required
                                className="rounded-md border bg-background p-2"
                                value={assignment.data.role}
                                onChange={(event) =>
                                    assignment.setData(
                                        'role',
                                        event.target.value,
                                    )
                                }
                            >
                                <option value="">Select role</option>
                                {roleOptions.map((name) => (
                                    <option key={name}>{name}</option>
                                ))}
                            </select>
                        </label>
                        <fieldset className="space-y-2">
                            <legend className="text-sm font-medium">
                                Active branches
                            </legend>
                            {branchOptions.map((location) => (
                                <label
                                    key={location.id}
                                    className="flex items-center gap-2 text-sm"
                                >
                                    <input
                                        type="checkbox"
                                        checked={assignment.data.branch_ids.includes(
                                            location.id,
                                        )}
                                        onChange={(event) =>
                                            assignment.setData(
                                                'branch_ids',
                                                event.target.checked
                                                    ? [
                                                          ...assignment.data
                                                              .branch_ids,
                                                          location.id,
                                                      ]
                                                    : assignment.data.branch_ids.filter(
                                                          (id) =>
                                                              id !==
                                                              location.id,
                                                      ),
                                            )
                                        }
                                    />
                                    {location.name}
                                </label>
                            ))}
                            {!branchOptions.length && (
                                <p className="text-sm text-muted-foreground">
                                    No active branches configured.
                                </p>
                            )}
                        </fieldset>
                        {Object.values(assignment.errors).map(
                            (error, index) => (
                                <p
                                    key={index}
                                    role="alert"
                                    className="text-sm text-destructive"
                                >
                                    {error}
                                </p>
                            ),
                        )}
                        <div className="flex justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={assignment.processing}
                                onClick={() => setDiscard(true)}
                            >
                                Cancel
                            </Button>
                            <Button
                                disabled={
                                    assignment.processing ||
                                    !assignment.data.role
                                }
                            >
                                {pending ? 'Approve access' : 'Save access'}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
            <ConfirmationDialog
                tone={
                    confirmation?.action === 'reject' ||
                    (confirmation?.action === 'status' &&
                        !confirmation.user.suspended)
                        ? 'destructive'
                        : 'positive'
                }
                open={confirmation !== null}
                title="Confirm account access change?"
                description={
                    confirmation
                        ? `Apply this ${confirmation.action === 'assignment' ? 'role and branch assignment' : confirmation.action === 'reject' ? 'registration rejection' : confirmation.user.suspended ? 'reactivation' : 'suspension'} to ${confirmation.user.name}?`
                        : ''
                }
                cancelLabel="Keep editing"
                confirmLabel={saving ? 'Saving…' : 'Confirm & save'}
                onCancel={() => {
                    if (!saving) setConfirmation(null);
                }}
                onConfirm={confirmSave}
            />
            <ConfirmationDialog
                open={discard}
                title="Discard account changes?"
                description="Your unsaved assignment changes will be lost."
                onCancel={() => setDiscard(false)}
                onConfirm={() => {
                    setDiscard(false);
                    setSelected(null);
                }}
            />
        </>
    );
}

WorkspaceUsers.layout = { breadcrumbs: [{ title: 'Users', href: '/team' }] };
