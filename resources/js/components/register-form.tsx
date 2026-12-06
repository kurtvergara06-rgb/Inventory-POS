import { DetailsSection } from '@/components/details-dialog';
import { SettingsSwitch } from '@/components/settings-form';
import { Monitor, Settings2, Lock } from 'lucide-react';
import { useFieldValidation } from '@/components/field-validation';
import ConfirmationDialog from '@/components/confirmation-dialog';
import { useRef, useState } from 'react';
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
import type { Register, BranchDemo } from '@/lib/branch-demo';
const control = 'h-9 rounded-md border bg-background px-3 text-sm';
export default function RegisterForm({
    register,
    data,
    onCancel,
    onSave,
    warehouseOptions,
}: {
    register: Register & { hasOpenShift?: boolean };
    data: BranchDemo;
    onCancel: () => void;
    onSave: (r: Register) => void;
    warehouseOptions?: { id: number; branchId: number; name: string }[];
}) {
    const validation = useFieldValidation();
    const heading = useRef<HTMLHeadingElement>(null),
        body = useRef<HTMLDivElement>(null);
    const [confirmDiscard, setConfirmDiscard] = useState(false);
    const [pendingSave, setPendingSave] = useState<Register | null>(null);
    const [draft, setDraft] = useState(register),
        [error, setError] = useState('');
    const activeShift = !!register.hasOpenShift;
    const branch = data.branches.find((b) => b.id === draft.branchId);
    const warehouses = (warehouseOptions ?? []).filter(
        (w) => w.branchId === draft.branchId,
    );
    const automaticWarehouse =
        !activeShift && warehouses.length === 1 ? warehouses[0] : undefined;
    const selectedWarehouseId =
        automaticWarehouse?.id ?? draft.sellingWarehouseId;
    const displayedWarehouseId =
        selectedWarehouseId ??
        (activeShift && warehouses.length === 1 ? warehouses[0].id : undefined);
    const warehouseHint = activeShift
        ? 'Close the current shift to change its inventory source.'
        : automaticWarehouse
          ? 'Selected automatically because this branch has one active warehouse.'
          : warehouses.length
            ? 'Choose which warehouse supplies this register.'
            : 'Add or activate a warehouse for this branch before setting up checkout.';
    function submit(e: FormEvent) {
        e.preventDefault();
        const r = {
            ...draft,
            sellingWarehouseId: selectedWarehouseId,
            code: draft.code.trim().toUpperCase(),
            name: draft.name.trim(),
            description: draft.description?.trim(),
        };
        if (!r.name || !r.code || !branch)
            return validation.fail({
                ...(!r.name ? { name: 'Please fill out this field.' } : {}),
                ...(!r.code ? { code: 'Please fill out this field.' } : {}),
                ...(!branch ? { branchId: 'Please select a branch.' } : {}),
            });
        if (
            !activeShift &&
            !warehouses.some((w) => w.id === r.sellingWarehouseId)
        )
            return validation.fail({
                sellingWarehouseId:
                    'Select an active selling warehouse in this branch.',
            });
        if (
            data.registers.some(
                (x) => x.id !== r.id && x.code.toUpperCase() === r.code,
            )
        )
            return validation.fail({ code: 'Register code already exists.' });
        if (r.status === 'Active' && branch.status !== 'Active')
            return validation.fail({ branchId: 'Choose an active branch.' });
        setPendingSave({ ...r, cashierId: null });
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
                onOpenAutoFocus={(e) => {
                    e.preventDefault();
                    heading.current?.focus({ preventScroll: true });
                    if (body.current) body.current.scrollTop = 0;
                }}
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
            >
                <DialogHeader className="shrink-0 border-b px-4 py-3 pr-12">
                    <div className="flex items-center gap-3 text-left">
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                            <Monitor size={21} />
                        </span>
                        <div>
                            <DialogTitle
                                ref={heading}
                                tabIndex={-1}
                                className="outline-none"
                            >
                                {data.registers.some(
                                    (r) => r.id === register.id,
                                )
                                    ? 'Edit POS register'
                                    : 'Add POS register'}
                            </DialogTitle>
                            <DialogDescription>
                                {register.code || 'New register'} • Checkout
                                configuration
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
                        className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4"
                    >
                        <DetailsSection
                            title="Register information"
                            icon={Monitor}
                        >
                            <div className="grid items-start gap-3 sm:grid-cols-2">
                                <label className="grid content-start gap-1.5 text-sm">
                                    Register name *
                                    <Input
                                        {...validation.props('name')}
                                        required
                                        maxLength={80}
                                        placeholder="Checkout 03"
                                        value={draft.name}
                                        onChange={(e) =>
                                            setDraft({
                                                ...draft,
                                                name: e.target.value,
                                            })
                                        }
                                    />
                                    {validation.error('name')}
                                </label>
                                <label className="grid content-start gap-1.5 text-sm">
                                    Register code *
                                    <Input
                                        {...validation.props('code')}
                                        required
                                        maxLength={30}
                                        value={draft.code}
                                        onChange={(e) =>
                                            setDraft({
                                                ...draft,
                                                code: e.target.value,
                                            })
                                        }
                                    />
                                    {validation.error('code')}
                                    <span className="text-xs text-muted-foreground">
                                        Automatically suggested, editable
                                    </span>
                                </label>
                                <label className="grid content-start gap-1.5 text-sm">
                                    Assigned branch *
                                    <select
                                        {...validation.props('branchId')}
                                        required
                                        disabled={activeShift}
                                        className={control}
                                        value={draft.branchId || ''}
                                        onChange={(e) =>
                                            setDraft({
                                                ...draft,
                                                branchId: Number(
                                                    e.target.value,
                                                ),
                                                sellingWarehouseId: undefined,
                                                cashierId: null,
                                            })
                                        }
                                    >
                                        <option value="">Select branch</option>
                                        {data.branches
                                            .filter(
                                                (b) =>
                                                    b.status === 'Active' ||
                                                    b.id === register.branchId,
                                            )
                                            .map((b) => (
                                                <option key={b.id} value={b.id}>
                                                    {b.name}
                                                </option>
                                            ))}
                                    </select>
                                    {validation.error('branchId')}
                                </label>
                                <label className="grid content-start gap-1.5 text-sm">
                                    Status
                                    <select
                                        {...validation.props('status')}
                                        disabled={activeShift}
                                        className={control}
                                        value={draft.status}
                                        onChange={(e) =>
                                            setDraft({
                                                ...draft,
                                                status: e.target
                                                    .value as Register['status'],
                                            })
                                        }
                                    >
                                        <option>Active</option>
                                        <option>Inactive</option>
                                    </select>
                                    {validation.error('status')}
                                </label>
                                <label className="grid content-start gap-1.5 text-sm sm:col-span-2">
                                    Selling warehouse *
                                    <select
                                        {...validation.props(
                                            'sellingWarehouseId',
                                        )}
                                        disabled={
                                            activeShift ||
                                            !!automaticWarehouse ||
                                            !warehouses.length
                                        }
                                        required={
                                            !activeShift &&
                                            !automaticWarehouse &&
                                            warehouses.length > 0
                                        }
                                        className={control}
                                        value={displayedWarehouseId ?? ''}
                                        onChange={(e) =>
                                            setDraft({
                                                ...draft,
                                                sellingWarehouseId:
                                                    Number(e.target.value) ||
                                                    undefined,
                                            })
                                        }
                                    >
                                        <option value="">
                                            Select selling warehouse
                                        </option>
                                        {warehouses.map((w) => (
                                            <option key={w.id} value={w.id}>
                                                {w.name}
                                            </option>
                                        ))}
                                    </select>
                                    {validation.error('sellingWarehouseId')}
                                    <span className="text-xs text-muted-foreground">
                                        {warehouseHint}
                                    </span>
                                </label>
                                <label className="grid content-start gap-1.5 text-sm sm:col-span-2">
                                    Description
                                    <textarea
                                        maxLength={250}
                                        rows={2}
                                        className="rounded-md border bg-background p-3 text-sm"
                                        value={draft.description ?? ''}
                                        onChange={(e) =>
                                            setDraft({
                                                ...draft,
                                                description: e.target.value,
                                            })
                                        }
                                        placeholder="Optional terminal location or description"
                                    />
                                </label>
                            </div>
                        </DetailsSection>
                        <DetailsSection
                            title="Register configuration"
                            icon={Settings2}
                        >
                            <div className="flex items-center justify-between gap-3">
                                <div>
                                    <p className="text-sm font-medium">
                                        Manual cash drawer movements
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        Allow recording deposits and withdrawals
                                        during a shift.
                                    </p>
                                </div>
                                {activeShift ? (
                                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                        <Lock size={14} />
                                        {draft.allowCashMovements !== false
                                            ? 'Enabled'
                                            : 'Disabled'}
                                    </span>
                                ) : (
                                    <SettingsSwitch
                                        label="Manual cash drawer movements"
                                        checked={
                                            draft.allowCashMovements !== false
                                        }
                                        onChange={(value) =>
                                            setDraft({
                                                ...draft,
                                                allowCashMovements: value,
                                            })
                                        }
                                    />
                                )}
                            </div>
                            <div className="mt-3 space-y-2 border-t pt-3">
                                <p className="text-xs text-muted-foreground">
                                    Mandatory register policies
                                </p>
                                {[
                                    'Opening cash count',
                                    'Closing cash reconciliation',
                                ].map((label) => (
                                    <div
                                        key={label}
                                        className="flex items-center gap-2 text-sm"
                                    >
                                        <Lock
                                            size={14}
                                            className="text-muted-foreground"
                                        />
                                        <span className="flex-1">{label}</span>
                                        <span className="text-xs text-primary">
                                            Required
                                        </span>
                                    </div>
                                ))}
                            </div>
                            {activeShift && (
                                <p className="mt-3 text-xs text-muted-foreground">
                                    Close the active shift before changing
                                    branch, status or drawer configuration.
                                </p>
                            )}
                        </DetailsSection>
                    </div>
                    <footer className="shrink-0 space-y-2 border-t bg-card px-4 py-3">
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
                                variant="outline"
                                type="button"
                                onClick={() => setConfirmDiscard(true)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit">
                                {data.registers.some(
                                    (r) => r.id === register.id,
                                )
                                    ? 'Save changes'
                                    : 'Create register'}
                            </Button>
                        </div>
                    </footer>
                </form>
                <ConfirmationDialog
                    tone="positive"
                    open={pendingSave !== null}
                    title={
                        data.registers.some((r) => r.id === register.id)
                            ? 'Confirm register changes?'
                            : 'Confirm register creation?'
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
                    title="Discard register changes?"
                    description="Your unsaved form changes will be lost."
                    onCancel={() => setConfirmDiscard(false)}
                    onConfirm={onCancel}
                />
            </DialogContent>
        </Dialog>
    );
}
