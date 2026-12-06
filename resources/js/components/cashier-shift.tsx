import { useCommerceWorkspace } from '@/hooks/use-commerce-workspace';
import { useState } from 'react';
import {
    Monitor,
    Wallet,
    CheckCircle2,
    Circle,
    ScanBarcode,
    ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { expectedCash, cashierCanUseBranch } from '@/lib/branch-demo';
import type { CheckoutCashier } from '@/lib/branch-demo';
import { cashTenderCents, saleMoney } from '@/lib/sales-demo';

export type ShiftSelection = { sessionId: number; cashierId: number };
export default function CashierShift({
    cashier,
    selection,
    onChange,
    busy,
}: {
    cashier: CheckoutCashier;
    selection: ShiftSelection | null;
    onChange: (value: ShiftSelection | null) => void;
    busy: boolean;
}) {
    const {
        loadBranches,
        sellingWarehouse,
        command,
        data: commerce,
    } = useCommerceWorkspace();
    const data = loadBranches();
    const [register, setRegister] = useState(''),
        [amount, setAmount] = useState(''),
        [remarks, setRemarks] = useState(''),
        [error, setError] = useState(''),
        [closing, setClosing] = useState(false),
        [movement, setMovement] = useState<'Cash in' | 'Cash out' | null>(null);
    const existing = data.sessions.find(
        (s) => s.cashierId === cashier.id && !s.closedAt,
    );
    const branchRegisters = data.registers.filter(
        (r) =>
            r.status === 'Active' &&
            !commerce?.occupiedRegisters.includes(r.id) &&
            data.branches.some(
                (b) => b.id === r.branchId && cashierCanUseBranch(cashier, b),
            ) &&
            !data.sessions.some((s) => s.registerId === r.id && !s.closedAt),
    );
    const available = branchRegisters.filter((terminal) =>
        sellingWarehouse(terminal.branchId, terminal.sellingWarehouseId),
    );
    const active = selection
        ? data.sessions.find((s) => s.id === selection.sessionId && !s.closedAt)
        : undefined;
    async function start() {
        try {
            const current = loadBranches().sessions.find(
                (s) => s.cashierId === cashier.id && !s.closedAt,
            );
            if (current) {
                onChange({ sessionId: current.id, cashierId: cashier.id });

                setError('');
                return;
            }
            const result = await command('open', {
                registerId: Number(register),
                opening: amount,
                remarks,
            });
            const opened = result.data.branches.sessions.find(
                (s) => !s.closedAt && s.cashierId === cashier.id,
            );
            if (opened)
                onChange({ sessionId: opened.id, cashierId: cashier.id });
            setError('');
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : 'Unable to open shift.',
            );
        }
    }
    async function close() {
        if (!selection || busy) return;
        try {
            await command('close', {
                shiftId: selection.sessionId,
                counted: amount,
                remarks,
            });
            setClosing(false);
            onChange(null);
            setRegister('');
            setAmount('');
            setRemarks('');
            setError('');
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : 'Unable to close shift.',
            );
        }
    }
    async function recordMovement() {
        if (!selection || !movement || busy) return;
        try {
            await command('cash', {
                shiftId: selection.sessionId,
                kind: movement,
                amount,
                reason: remarks,
            });
            setMovement(null);
            setError('');
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : 'Unable to record cash movement.',
            );
        }
    }
    const control = 'h-10 w-full rounded-md border bg-background px-3 text-sm';
    return (
        <section
            className={
                active
                    ? 'space-y-3 rounded-lg border bg-card p-4'
                    : 'mx-auto mt-8 w-full max-w-4xl space-y-5 overflow-hidden rounded-xl border bg-card p-5 md:p-7'
            }
        >
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <Monitor size={24} />
                    </div>
                    <div>
                        <h2 className="font-semibold">
                            {active
                                ? 'Register shift open'
                                : existing
                                  ? 'Welcome back, ' + cashier.name
                                  : 'Ready to start selling?'}
                        </h2>
                        <p className="text-xs text-muted-foreground">
                            {active
                                ? active.cashierName +
                                  ' · ' +
                                  (data.registers.find(
                                      (r) => r.id === active.registerId,
                                  )?.code ?? 'Register')
                                : existing
                                  ? 'Your register shift is still open.'
                                  : 'Choose a register and enter your opening cash.'}
                        </p>
                    </div>
                </div>
                {active &&
                    data.registers.find((r) => r.id === active.registerId)
                        ?.allowCashMovements !== false && (
                        <div className="flex gap-2">
                            {(['Cash in', 'Cash out'] as const).map((kind) => (
                                <Button
                                    key={kind}
                                    variant="outline"
                                    disabled={busy}
                                    onClick={() => {
                                        setAmount('');
                                        setRemarks('');
                                        setError('');
                                        setMovement(kind);
                                    }}
                                >
                                    {kind}
                                </Button>
                            ))}
                        </div>
                    )}
                {active && (
                    <Button
                        variant="outline"
                        disabled={busy}
                        onClick={() => {
                            try {
                                setAmount('');
                                setRemarks('');
                                setError('');
                                setClosing(true);
                            } catch (e) {
                                setError(String(e));
                            }
                        }}
                    >
                        Close shift
                    </Button>
                )}
            </div>
            {!active && (
                <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
                    <div className="grid content-start gap-4">
                        <h3 className="text-sm font-semibold">
                            {existing
                                ? 'Resume your session'
                                : 'Register setup'}
                        </h3>
                        <div className="grid gap-1 text-sm">
                            <span>Signed-in cashier</span>
                            <div className="rounded-md border bg-background px-3 py-2">
                                <p className="font-medium">{cashier.name}</p>
                                <p className="text-xs text-muted-foreground">
                                    {cashier.branches.join(' · ') ||
                                        'No active branch assignment'}
                                </p>
                            </div>
                        </div>
                        {!existing && (
                            <>
                                <label className="grid gap-1 text-sm">
                                    Register
                                    <select
                                        className={control}
                                        value={register}
                                        onChange={(e) =>
                                            setRegister(e.target.value)
                                        }
                                    >
                                        <option value="">
                                            Select register
                                        </option>
                                        {available.map((r) => (
                                            <option key={r.id} value={r.id}>
                                                {r.code} · {r.name}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                {!available.length && (
                                    <p className="text-sm text-muted-foreground">
                                        {cashier.branches.length
                                            ? 'No register is available for your assigned branch in this browser session.'
                                            : 'Ask an Administrator to assign you to an active branch.'}
                                    </p>
                                )}
                                <label className="grid gap-1 text-sm">
                                    Opening cash (PHP)
                                    <input
                                        className={control}
                                        inputMode="decimal"
                                        value={amount}
                                        onChange={(e) =>
                                            setAmount(e.target.value)
                                        }
                                        placeholder="0.00"
                                    />
                                </label>
                                <label className="grid gap-1 text-sm">
                                    Opening remarks (optional)
                                    <input
                                        className={control}
                                        maxLength={120}
                                        value={remarks}
                                        onChange={(e) =>
                                            setRemarks(e.target.value)
                                        }
                                    />
                                </label>
                            </>
                        )}
                        {existing && (
                            <div className="rounded-lg border bg-background p-4">
                                <p className="text-xs font-medium text-primary">
                                    Existing open shift
                                </p>
                                <p className="mt-2 text-xl font-semibold">
                                    {data.registers.find(
                                        (r) => r.id === existing.registerId,
                                    )?.code ?? 'Register'}
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    {existing.branchName ??
                                        cashier.branches.join(' · ')}
                                </p>
                                <dl className="mt-4 space-y-2 text-sm">
                                    <div className="flex justify-between gap-2">
                                        <dt className="text-muted-foreground">
                                            Opening cash
                                        </dt>
                                        <dd className="font-medium tabular-nums">
                                            {saleMoney(existing.opening)}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-2">
                                        <dt className="text-muted-foreground">
                                            Opened at
                                        </dt>
                                        <dd>
                                            {new Date(
                                                existing.openedAt,
                                            ).toLocaleString('en-PH', {
                                                timeZone: 'Asia/Manila',
                                                dateStyle: 'medium',
                                                timeStyle: 'short',
                                            })}
                                        </dd>
                                    </div>
                                </dl>
                            </div>
                        )}
                        <Button
                            className="h-11 w-full"
                            disabled={
                                !existing &&
                                (!available.some(
                                    (r) => r.id === Number(register),
                                ) ||
                                    cashTenderCents(amount) === null)
                            }
                            onClick={start}
                        >
                            {existing
                                ? 'Resume existing shift'
                                : 'Open register shift'}
                            <ArrowRight size={16} />
                        </Button>
                    </div>
                    <aside className="rounded-lg border bg-background p-5">
                        <div className="mb-5 flex h-24 items-center justify-center gap-4 rounded-lg border border-primary/15 bg-primary/5 text-primary">
                            <Monitor size={64} strokeWidth={1.25} />
                            <ScanBarcode size={40} strokeWidth={1.25} />
                        </div>
                        <h3 className="text-sm font-semibold">
                            {existing ? 'Session ready' : 'Shift readiness'}
                        </h3>
                        <div className="mt-4 space-y-4">
                            {[
                                {
                                    label: 'Cashier assignment',
                                    ready: cashier.branches.length > 0,
                                },
                                {
                                    label: 'Register availability',
                                    ready:
                                        !!existing ||
                                        available.some(
                                            (r) => r.id === Number(register),
                                        ),
                                },
                                {
                                    label: 'Opening cash count',
                                    ready:
                                        !!existing ||
                                        cashTenderCents(amount) !== null,
                                },
                            ].map((item) => (
                                <div
                                    key={item.label}
                                    className="flex items-center gap-3 text-sm"
                                >
                                    {item.ready ? (
                                        <CheckCircle2
                                            size={18}
                                            className="text-primary"
                                        />
                                    ) : (
                                        <Circle
                                            size={18}
                                            className="text-muted-foreground"
                                        />
                                    )}
                                    <span>{item.label}</span>
                                </div>
                            ))}
                        </div>
                        <p className="mt-5 border-t pt-4 text-xs leading-relaxed text-muted-foreground">
                            {existing
                                ? 'Resume your existing shift without creating a duplicate register session.'
                                : 'Opening a shift enables barcode scanning, checkout and payment entry in this browser.'}
                        </p>
                    </aside>
                </div>
            )}
            {error && !closing && !movement && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
            {busy && active && (
                <p className="text-xs text-muted-foreground">
                    Complete or clear current and held transactions before
                    closing.
                </p>
            )}
            <Dialog
                open={movement !== null}
                onOpenChange={(v) => {
                    if (!v) setMovement(null);
                }}
            >
                <DialogContent
                    onInteractOutside={(e) => e.preventDefault()}
                    onEscapeKeyDown={(e) => e.preventDefault()}
                >
                    <DialogHeader>
                        <DialogTitle>{movement}</DialogTitle>
                        <DialogDescription>
                            Record a cash drawer movement for this browser
                            session.
                        </DialogDescription>
                    </DialogHeader>
                    <label className="grid gap-1 text-sm">
                        Amount (PHP)
                        <input
                            className={control}
                            inputMode="decimal"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                        />
                    </label>
                    <label className="grid gap-1 text-sm">
                        Reason
                        <textarea
                            className="rounded-md border bg-background p-2"
                            maxLength={120}
                            value={remarks}
                            onChange={(e) => setRemarks(e.target.value)}
                        />
                    </label>
                    {error && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}
                    <div className="flex justify-end gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setMovement(null)}
                        >
                            Cancel
                        </Button>
                        <Button onClick={recordMovement}>
                            Record movement
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
            <Dialog open={closing} onOpenChange={setClosing}>
                <DialogContent
                    onInteractOutside={(e) => e.preventDefault()}
                    onEscapeKeyDown={(e) => e.preventDefault()}
                >
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Wallet size={18} />
                            Close register shift
                        </DialogTitle>
                        <DialogDescription>
                            Count physical cash. Card and wallet payments do not
                            increase the drawer balance.
                        </DialogDescription>
                    </DialogHeader>
                    {active && (
                        <div className="space-y-3">
                            <div className="rounded-md border p-3">
                                <p className="text-xs text-muted-foreground">
                                    Expected cash
                                </p>
                                <p className="text-xl font-semibold">
                                    {saleMoney(expectedCash(active))}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    Opening cash: {saleMoney(active.opening)}
                                </p>
                            </div>
                            <label className="grid gap-1 text-sm">
                                Actual counted cash (PHP)
                                <input
                                    className={control}
                                    inputMode="decimal"
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value)}
                                />
                            </label>
                            {cashTenderCents(amount) !== null && (
                                <p className="text-sm">
                                    Variance:{' '}
                                    {saleMoney(
                                        (cashTenderCents(amount) ?? 0) -
                                            expectedCash(active),
                                    )}
                                </p>
                            )}
                            <label className="grid gap-1 text-sm">
                                Closing remarks
                                <textarea
                                    className="rounded-md border bg-background p-2"
                                    maxLength={120}
                                    value={remarks}
                                    onChange={(e) => setRemarks(e.target.value)}
                                />
                            </label>
                        </div>
                    )}
                    {error && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}
                    <div className="flex justify-end gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setClosing(false)}
                        >
                            Cancel
                        </Button>
                        <Button onClick={close}>Confirm close shift</Button>
                    </div>
                </DialogContent>
            </Dialog>
        </section>
    );
}
