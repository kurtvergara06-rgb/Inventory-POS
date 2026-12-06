import { useFieldValidation } from '@/components/field-validation';
import ConfirmationDialog from '@/components/confirmation-dialog';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import type { Branch, BranchDemo } from '@/lib/branch-demo';
import type { Account } from '@/lib/team-account';
const field = 'grid gap-1.5 text-sm min-w-0';
const control = 'h-9 w-full rounded-md border bg-background px-3 text-sm';
export default function BranchForm({
    branch,
    data,
    accounts,
    onCancel,
    onSave,
}: {
    branch: Branch;
    data: BranchDemo;
    accounts: (Account & { branches?: string[] })[];
    onCancel: () => void;
    onSave: (b: Branch) => void;
}) {
    const validation = useFieldValidation();
    const [confirmDiscard, setConfirmDiscard] = useState(false);
    const [pendingSave, setPendingSave] = useState<Branch | null>(null);
    const [draft, setDraft] = useState(branch),
        [error, setError] = useState('');
    // assignment lock is enforced server-side by actual assignments; keep name editable unless server rejects.
    const nameLocked = false;
    function update<K extends keyof Branch>(k: K, v: Branch[K]) {
        setDraft((d) => ({ ...d, [k]: v }));
        setError('');
    }
    function submit(e: FormEvent) {
        e.preventDefault();
        const b = {
            ...draft,
            name: draft.name.trim(),
            code: draft.code.trim().toUpperCase(),
            address: draft.address.trim(),
        };
        if (!b.name || !b.code || !b.address)
            return validation.fail(
                Object.fromEntries(
                    ['name', 'code', 'address']
                        .filter((k) => !b[k as keyof Branch])
                        .map((k) => [k, 'Please fill out this field.']),
                ),
            );
        if (b.name.toLowerCase() === 'all branches')
            return validation.fail({ name: 'This name is reserved.' });
        if (
            data.branches.some(
                (x) => x.id !== b.id && x.code.toUpperCase() === b.code,
            )
        )
            return validation.fail({ code: 'Branch code already exists.' });
        if (
            data.branches.some(
                (x) =>
                    x.id !== b.id &&
                    x.name.toLowerCase() === b.name.toLowerCase(),
            )
        )
            return validation.fail({ name: 'Branch name already exists.' });
        if (b.main && b.status !== 'Active')
            return setError('The main branch must remain active.');
        if (branch.main && !b.main)
            return setError('Designate another active branch as main first.');
        setPendingSave(b);
    }
    return (
        <Dialog
            open
            onOpenChange={(v) => {
                if (!v) setConfirmDiscard(true);
            }}
        >
            <DialogContent
                className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
            >
                <DialogHeader className="border-b px-5 py-4 pr-12">
                    <DialogTitle>
                        {data.branches.some((b) => b.id === branch.id)
                            ? 'Edit branch'
                            : 'Add branch'}
                    </DialogTitle>
                    <DialogDescription>
                        Configure a business location.
                    </DialogDescription>
                </DialogHeader>
                <form
                    onSubmit={submit}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    <div className="min-h-0 space-y-4 overflow-y-auto p-5">
                        <section className="space-y-3 rounded-lg border bg-card p-4">
                            <h3 className="text-sm font-semibold">
                                Branch information
                            </h3>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <label className={field}>
                                    Branch name *
                                    <Input
                                        {...validation.props('name')}
                                        required
                                        readOnly={nameLocked}
                                        maxLength={100}
                                        value={draft.name}
                                        onChange={(e) =>
                                            update('name', e.target.value)
                                        }
                                    />
                                    {validation.error('name')}
                                    {nameLocked && (
                                        <span className="text-xs text-muted-foreground">
                                            Name locked while users are
                                            assigned.
                                        </span>
                                    )}
                                </label>
                                <label className={field}>
                                    Branch code *
                                    <Input
                                        {...validation.props('code')}
                                        required
                                        maxLength={30}
                                        value={draft.code}
                                        onChange={(e) =>
                                            update('code', e.target.value)
                                        }
                                    />
                                    {validation.error('code')}
                                </label>
                                <label className={field + ' sm:col-span-2'}>
                                    Complete address *
                                    <textarea
                                        {...validation.props('address')}
                                        required
                                        maxLength={300}
                                        className="rounded-md border bg-background p-3"
                                        value={draft.address}
                                        onChange={(e) =>
                                            update('address', e.target.value)
                                        }
                                    />
                                    {validation.error('address')}
                                </label>
                                <label className={field}>
                                    Contact number
                                    <Input
                                        type="tel"
                                        maxLength={25}
                                        value={draft.phone}
                                        onChange={(e) =>
                                            update('phone', e.target.value)
                                        }
                                    />
                                </label>
                                <label className={field}>
                                    Email address
                                    <Input
                                        {...validation.props('email')}
                                        type="email"
                                        value={draft.email}
                                        onChange={(e) =>
                                            update('email', e.target.value)
                                        }
                                    />
                                    {validation.error('email')}
                                </label>
                            </div>
                        </section>
                        <section className="space-y-3 rounded-lg border bg-card p-4">
                            <h3 className="text-sm font-semibold">
                                Branch configuration
                            </h3>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <label className={field}>
                                    Branch manager
                                    <select
                                        {...validation.props('managerId')}
                                        className={control}
                                        value={draft.managerId ?? ''}
                                        onChange={(e) =>
                                            update(
                                                'managerId',
                                                e.target.value
                                                    ? Number(e.target.value)
                                                    : null,
                                            )
                                        }
                                    >
                                        <option value="">Not assigned</option>
                                        {accounts
                                            .filter(
                                                (a) =>
                                                    a.role === 'Manager' &&
                                                    a.status === 'Active' &&
                                                    (a.branch === draft.name ||
                                                        a.branches?.includes(
                                                            draft.name,
                                                        ) ||
                                                        a.id ===
                                                            draft.managerId ||
                                                        draft.name === ''),
                                            )
                                            .map((a) => (
                                                <option key={a.id} value={a.id}>
                                                    {a.name}
                                                </option>
                                            ))}
                                    </select>
                                    {validation.error('managerId')}
                                </label>
                                <label className={field}>
                                    Status
                                    <select
                                        {...validation.props('status')}
                                        className={control}
                                        value={draft.status}
                                        onChange={(e) =>
                                            update(
                                                'status',
                                                e.target
                                                    .value as Branch['status'],
                                            )
                                        }
                                    >
                                        <option>Active</option>
                                        <option>Inactive</option>
                                    </select>
                                    {validation.error('status')}
                                </label>
                                <label className={field}>
                                    Opening time
                                    <Input
                                        type="time"
                                        value={draft.opening}
                                        onChange={(e) =>
                                            update('opening', e.target.value)
                                        }
                                    />
                                </label>
                                <label className={field}>
                                    Closing time
                                    <Input
                                        type="time"
                                        value={draft.closing}
                                        onChange={(e) =>
                                            update('closing', e.target.value)
                                        }
                                    />
                                </label>
                            </div>
                            <label className="flex gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={draft.main}
                                    onChange={(e) =>
                                        update('main', e.target.checked)
                                    }
                                />
                                Designate as main branch
                            </label>
                        </section>
                    </div>
                    <footer className="space-y-2 border-t p-4">
                        {error && (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {error}
                            </p>
                        )}
                        <div className="flex justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setConfirmDiscard(true)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit">Save branch</Button>
                        </div>
                    </footer>
                </form>
                <ConfirmationDialog
                    tone="positive"
                    open={pendingSave !== null}
                    title={
                        data.branches.some((b) => b.id === branch.id)
                            ? 'Confirm branch changes?'
                            : 'Confirm branch creation?'
                    }
                    description={
                        pendingSave
                            ? 'Save ' + pendingSave.name + '?'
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
                    title="Discard branch changes?"
                    description="Your unsaved form changes will be lost."
                    onCancel={() => setConfirmDiscard(false)}
                    onConfirm={onCancel}
                />
            </DialogContent>
        </Dialog>
    );
}
