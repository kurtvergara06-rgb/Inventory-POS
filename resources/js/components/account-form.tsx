import { useFieldValidation } from '@/components/field-validation';
import ConfirmationDialog from '@/components/confirmation-dialog';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { KeyRound, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { roles } from '@/lib/workspace-preview';
import type { PreviewRole } from '@/lib/workspace-preview';
import { activeBranchNames } from '@/lib/branch-demo';
import { employeeId } from '@/lib/team-account';
import type { Account, SetupMethod, Status } from '@/lib/team-account';
const field = 'grid min-w-0 content-start gap-1.5 text-sm';
const control = 'h-9 w-full rounded-md border bg-background px-3 text-sm';
const section = 'space-y-3 rounded-lg border bg-card p-4';
type Props = {
    account: Account;
    accounts: Account[];
    permissions: Record<PreviewRole, string[]>;
    onCancel: () => void;
    onSave: (account: Account) => void;
    onReject?: () => void;
};
export default function AccountForm({
    account,
    accounts,
    permissions,
    onCancel,
    onSave,
    onReject,
}: Props) {
    const validation = useFieldValidation();
    const [confirmDiscard, setConfirmDiscard] = useState(false);
    const [pendingSave, setPendingSave] = useState<Account | null>(null);
    const branchNames = activeBranchNames();
    const exists = accounts.some((a) => a.id === account.id);
    const pending = account.status === 'Pending';
    const creating = !exists;
    const [draft, setDraft] = useState({
        ...account,
        firstName: account.firstName ?? account.name.split(' ')[0] ?? '',
        lastName:
            account.lastName ?? account.name.split(' ').slice(1).join(' '),
        phone: account.phone ?? '',
        setupMethod: account.setupMethod ?? ('invite' as SetupMethod),
    });
    const [error, setError] = useState('');
    function update<K extends keyof typeof draft>(
        key: K,
        value: (typeof draft)[K],
    ) {
        setDraft((old) => ({ ...old, [key]: value }));
        setError('');
    }
    function submit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const a: Account = {
            ...draft,
            firstName: draft.firstName.trim(),
            lastName: draft.lastName.trim(),
            name: (draft.firstName.trim() + ' ' + draft.lastName.trim()).trim(),
            email: draft.email.trim().toLowerCase(),
            phone: draft.phone.trim(),
            status: pending ? 'Active' : draft.status,
        };
        if (!a.firstName || !a.lastName || !a.email || !a.role || !a.branch)
            return validation.fail(
                Object.fromEntries(
                    ['firstName', 'lastName', 'email', 'role', 'branch']
                        .filter((k) => !a[k as keyof typeof a])
                        .map((k) => [k, 'Please fill out this field.']),
                ),
            );
        if (a.phone && !/^\+?[0-9 ()-]{7,25}$/.test(a.phone))
            return validation.fail({
                phone: 'Enter a valid contact number or leave it blank.',
            });
        if (
            accounts.some(
                (x) => x.id !== a.id && x.email.toLowerCase() === a.email,
            )
        )
            return validation.fail({
                email: 'Email already exists in this workspace.',
            });
        if (
            exists &&
            account.role === 'Administrator' &&
            account.status === 'Active' &&
            (a.role !== 'Administrator' || a.status !== 'Active') &&
            !accounts.some(
                (other) =>
                    other.id !== a.id &&
                    other.role === 'Administrator' &&
                    other.status === 'Active',
            )
        )
            return setError('Keep at least one administrator active.');
        if (a.role !== 'Administrator' && a.branch === 'All branches')
            return validation.fail({
                branch: 'Choose a specific branch for this role.',
            });
        if (
            a.branch !== 'All branches' &&
            !branchNames.includes(a.branch) &&
            !(a.branch === account.branch && exists && a.status !== 'Active')
        )
            return validation.fail({ branch: 'Select an active branch.' });
        setPendingSave(a);
    }
    return (
        <Dialog
            open
            onOpenChange={(v) => {
                if (!v) setConfirmDiscard(true);
            }}
        >
            <DialogContent
                className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
            >
                <DialogHeader className="shrink-0 border-b px-5 py-4 pr-12">
                    <DialogTitle>
                        {pending
                            ? 'Review registration'
                            : creating
                              ? 'Add user'
                              : 'Edit user'}
                    </DialogTitle>
                    <DialogDescription>
                        {pending
                            ? 'Review submitted information and assign a role and branch before approval.'
                            : 'Configure an employee entry for this browser session.'}
                    </DialogDescription>
                </DialogHeader>
                <form
                    onSubmit={submit}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
                        <section className={section}>
                            <h3 className="text-sm font-semibold">
                                {pending
                                    ? 'Applicant information'
                                    : 'Personal information'}
                            </h3>
                            {pending && (
                                <span className="inline-flex rounded-md bg-amber-500/10 px-2 py-1 text-xs text-amber-700 dark:text-amber-300">
                                    Pending review
                                </span>
                            )}
                            <div className="grid items-start gap-3 sm:grid-cols-2">
                                <label className={field}>
                                    First name *
                                    <Input
                                        {...validation.props('firstName')}
                                        readOnly={pending}
                                        required
                                        maxLength={60}
                                        value={draft.firstName}
                                        onChange={(e) =>
                                            update('firstName', e.target.value)
                                        }
                                    />
                                    {validation.error('firstName')}
                                </label>
                                <label className={field}>
                                    Last name *
                                    <Input
                                        {...validation.props('lastName')}
                                        readOnly={pending}
                                        required
                                        maxLength={60}
                                        value={draft.lastName}
                                        onChange={(e) =>
                                            update('lastName', e.target.value)
                                        }
                                    />
                                    {validation.error('lastName')}
                                </label>
                                <label className={field}>
                                    Email address *
                                    <Input
                                        {...validation.props('email')}
                                        readOnly={pending}
                                        required
                                        type="email"
                                        maxLength={254}
                                        value={draft.email}
                                        onChange={(e) =>
                                            update('email', e.target.value)
                                        }
                                        placeholder="employee@example.test"
                                    />
                                    {validation.error('email')}
                                </label>
                                <label className={field}>
                                    Contact number
                                    <Input
                                        {...validation.props('phone')}
                                        readOnly={pending}
                                        type="tel"
                                        maxLength={25}
                                        value={draft.phone}
                                        onChange={(e) =>
                                            update('phone', e.target.value)
                                        }
                                        placeholder="Optional · +63"
                                    />
                                    {validation.error('phone')}
                                </label>
                            </div>
                        </section>
                        <section className={section}>
                            <h3 className="text-sm font-semibold">
                                Account access
                            </h3>
                            <div className="grid items-start gap-3 sm:grid-cols-2">
                                <label className={field}>
                                    Employee ID
                                    <Input
                                        readOnly
                                        value={employeeId(draft.id)}
                                    />
                                    <span className="text-xs text-muted-foreground">
                                        Automatically assigned
                                    </span>
                                </label>
                                <label className={field}>
                                    {pending ? 'Assign role *' : 'Role *'}
                                    <select
                                        {...validation.props('role')}
                                        required
                                        className={control}
                                        value={draft.role}
                                        onChange={(e) => {
                                            const role = e.target.value as
                                                | PreviewRole
                                                | '';
                                            setDraft((old) => ({
                                                ...old,
                                                role,
                                                branch:
                                                    role !== 'Administrator' &&
                                                    old.branch ===
                                                        'All branches'
                                                        ? ''
                                                        : old.branch,
                                            }));
                                            setError('');
                                        }}
                                    >
                                        <option value="">Select role</option>
                                        {roles.map((r) => (
                                            <option key={r}>{r}</option>
                                        ))}
                                    </select>
                                    {validation.error('role')}
                                </label>
                                <label className={field}>
                                    Assigned branch *
                                    <select
                                        {...validation.props('branch')}
                                        required
                                        className={control}
                                        value={draft.branch}
                                        onChange={(e) =>
                                            update('branch', e.target.value)
                                        }
                                    >
                                        <option value="">Select branch</option>
                                        {[
                                            ...(draft.role === 'Administrator'
                                                ? ['All branches']
                                                : []),
                                            ...branchNames,
                                            ...(account.branch &&
                                            account.branch !== 'All branches' &&
                                            !branchNames.includes(
                                                account.branch,
                                            )
                                                ? [account.branch]
                                                : []),
                                        ].map((b) => (
                                            <option key={b}>{b}</option>
                                        ))}
                                    </select>
                                    {validation.error('branch')}
                                </label>
                                <label className={field}>
                                    Account status
                                    {pending ? (
                                        <Input
                                            readOnly
                                            value="Active upon approval"
                                        />
                                    ) : (
                                        <select
                                            {...validation.props('status')}
                                            className={control}
                                            value={draft.status}
                                            onChange={(e) =>
                                                update(
                                                    'status',
                                                    e.target.value as Status,
                                                )
                                            }
                                        >
                                            {[
                                                'Active',
                                                'Inactive',
                                                'Suspended',
                                            ].map((s) => (
                                                <option key={s}>{s}</option>
                                            ))}
                                        </select>
                                    )}
                                    {validation.error('status')}
                                </label>
                            </div>
                            <div className="space-y-2 rounded-md border bg-muted/30 p-3">
                                <div className="flex items-center gap-2 text-sm font-medium">
                                    <ShieldCheck
                                        size={16}
                                        className="text-primary"
                                    />
                                    Role access preview
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {draft.role ? (
                                        permissions[draft.role].map((p) => (
                                            <span
                                                key={p}
                                                className="rounded-md border bg-background px-2 py-1 text-xs"
                                            >
                                                {p}
                                            </span>
                                        ))
                                    ) : (
                                        <span className="text-xs text-muted-foreground">
                                            Select a role to view its
                                            permissions.
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Preview only; actual permissions are not
                                    enforced.
                                </p>
                            </div>
                        </section>
                        {creating && (
                            <section className={section}>
                                <h3 className="text-sm font-semibold">
                                    Account setup
                                </h3>
                                {(
                                    [
                                        {
                                            id: 'invite',
                                            label: 'Email invitation',
                                            detail: 'Employee sets their own password after receiving an invitation.',
                                            Icon: Mail,
                                        },
                                        {
                                            id: 'temporary',
                                            label: 'Temporary password',
                                            detail: 'Employee must change their password on first login.',
                                            Icon: KeyRound,
                                        },
                                    ] as const
                                ).map(({ id, label, detail, Icon }) => (
                                    <label
                                        key={id}
                                        className={
                                            'flex cursor-pointer items-start gap-3 rounded-md border p-3 ' +
                                            (draft.setupMethod === id
                                                ? 'border-primary bg-primary/5'
                                                : '')
                                        }
                                    >
                                        <input
                                            type="radio"
                                            name="setupMethod"
                                            checked={draft.setupMethod === id}
                                            onChange={() =>
                                                update('setupMethod', id)
                                            }
                                            className="mt-1"
                                        />
                                        <Icon
                                            size={18}
                                            className="mt-0.5 text-primary"
                                        />
                                        <span>
                                            <span className="block text-sm font-medium">
                                                {label}
                                            </span>
                                            <span className="block text-xs text-muted-foreground">
                                                {detail}
                                            </span>
                                        </span>
                                    </label>
                                ))}
                                {draft.setupMethod === 'temporary' && (
                                    <div className="space-y-1 rounded-md border p-3">
                                        <p className="text-sm font-medium">
                                            Password setup preview
                                        </p>
                                        <Input
                                            type="password"
                                            disabled
                                            value="demo-placeholder"
                                            aria-label="Simulated temporary password"
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            No password is generated, entered or
                                            stored. First-login password change
                                            will be enforced by the future
                                            backend.
                                        </p>
                                    </div>
                                )}
                                <p className="text-xs text-muted-foreground">
                                    Email delivery and credential setup are
                                    simulated.
                                </p>
                            </section>
                        )}
                    </div>
                    <footer className="shrink-0 space-y-2 border-t bg-background px-5 py-3">
                        {error && (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {error}
                            </p>
                        )}
                        <div className="flex flex-wrap items-center justify-end gap-2">
                            {pending && onReject && (
                                <Button
                                    type="button"
                                    variant="destructive"
                                    className="mr-auto"
                                    onClick={onReject}
                                >
                                    Reject request
                                </Button>
                            )}
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setConfirmDiscard(true)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit">
                                {creating && <UserPlus size={16} />}{' '}
                                {pending
                                    ? 'Approve & assign role'
                                    : creating
                                      ? draft.setupMethod === 'invite'
                                          ? 'Create & simulate invite'
                                          : 'Create account entry'
                                      : 'Save changes'}
                            </Button>
                        </div>
                    </footer>
                </form>
                <ConfirmationDialog
                    tone="positive"
                    open={pendingSave !== null}
                    title={
                        pending
                            ? 'Approve registration?'
                            : exists
                              ? 'Confirm account changes?'
                              : 'Confirm account creation?'
                    }
                    description={
                        pendingSave
                            ? 'Save ' +
                              pendingSave.name +
                              ' in this browser session?'
                            : 'Review the record before saving.'
                    }
                    cancelLabel="Keep editing"
                    confirmLabel="Confirm & save"
                    onCancel={() => setPendingSave(null)}
                    onConfirm={() => {
                        if (!pendingSave) return;
                        const value = pendingSave;
                        setPendingSave(null);
                        try {
                            onSave(value);
                        } catch (e) {
                            setError(
                                e instanceof Error
                                    ? e.message
                                    : 'Unable to save record.',
                            );
                        }
                    }}
                />
                <ConfirmationDialog
                    open={confirmDiscard}
                    title="Discard account changes?"
                    description="Your unsaved form changes will be lost."
                    onCancel={() => setConfirmDiscard(false)}
                    onConfirm={onCancel}
                />
            </DialogContent>
        </Dialog>
    );
}
