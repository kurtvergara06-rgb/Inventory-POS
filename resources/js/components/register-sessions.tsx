import { useCommerceWorkspace } from '@/hooks/use-commerce-workspace';
import DetailsDialog, {
    DetailsGrid,
    DetailsSection,
    DetailsStatus,
} from '@/components/details-dialog';
import { useFieldValidation } from '@/components/field-validation';
import TableRowActions from '@/components/table-row-actions';
import ConfirmationDialog from '@/components/confirmation-dialog';
import {
    Monitor,
    Wallet,
    MonitorOff,
    UserRound,
    Clock,
    ClipboardList,
    Eye,
    ClipboardCheck,
    Check,
} from 'lucide-react';
import { employeeId } from '@/lib/team-account';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import TableToolbar from '@/components/table-toolbar';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { expectedCash, openSession } from '@/lib/branch-demo';
import type { BranchDemo, Register, RegisterSession } from '@/lib/branch-demo';
const money = (n: number) =>
    new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(n === 0 ? 0 : n / 100);
const timestamp = (iso: string) =>
    new Intl.DateTimeFormat('en-PH', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(iso));
export default function RegisterSessions({
    data,
    readOnly = false,
}: {
    readOnly?: boolean;
    data: BranchDemo;
    onSave: (d: BranchDemo) => void;
}) {
    const { command } = useCommerceWorkspace();
    const [action, setAction] = useState<{
        kind: 'review' | 'details';
        register: Register;
        session: RegisterSession;
    } | null>(null);
    const heading = useRef<HTMLHeadingElement>(null),
        body = useRef<HTMLDivElement>(null);
    const validation = useFieldValidation();
    const needsRemarks =
        action?.kind === 'review' &&
        !!action.session &&
        action.session.counted !== expectedCash(action.session);
    const [confirmDiscard, setConfirmDiscard] = useState(false);
    const [reason, setReason] = useState(''),
        [error, setError] = useState('');
    const [branchFilter, setBranchFilter] = useState('all'),
        [registerFilter, setRegisterFilter] = useState('all'),
        [historyQuery, setHistoryQuery] = useState(''),
        [historyStatus, setHistoryStatus] = useState('all'),
        [from, setFrom] = useState(''),
        [to, setTo] = useState(''),
        [historyBranch, setHistoryBranch] = useState('all'),
        [historySort, setHistorySort] = useState('newest');
    const branchName = (id: number) =>
        data.branches.find((b) => b.id === id)?.name ?? 'Unknown branch';
    const stateOf = (r: Register) =>
        openSession(data, r.id)
            ? 'Open shift'
            : r.status === 'Active' &&
                data.branches.some(
                    (b) => b.id === r.branchId && b.status === 'Active',
                )
              ? 'Available'
              : 'Disabled';
    const [registerQuery, setRegisterQuery] = useState(''),
        [registerSort, setRegisterSort] = useState('default');
    const visibleRegisters = data.registers
        .filter(
            (r) =>
                (branchFilter === 'all' ||
                    String(r.branchId) === branchFilter) &&
                (registerFilter === 'all' || stateOf(r) === registerFilter) &&
                (r.name + ' ' + r.code + ' ' + branchName(r.branchId))
                    .toLowerCase()
                    .includes(registerQuery.trim().toLowerCase()),
        )
        .sort((a, b) =>
            registerSort === 'name'
                ? a.name.localeCompare(b.name)
                : registerSort === 'reverse'
                  ? b.name.localeCompare(a.name)
                  : 0,
        );
    const localDate = (iso: string) => {
        const d = new Date(iso);
        return [
            d.getFullYear(),
            String(d.getMonth() + 1).padStart(2, '0'),
            String(d.getDate()).padStart(2, '0'),
        ].join('-');
    };
    const history = data.sessions
        .filter((s) => {
            if (!s.closedAt) return false;
            const r = data.registers.find((r) => r.id === s.registerId);
            const date = localDate(s.closedAt);
            return (
                (historyBranch === 'all' ||
                    String(s.branchId ?? r?.branchId) === historyBranch) &&
                (!from || date >= from) &&
                (!to || date <= to) &&
                (historyStatus === 'all' ||
                    (historyStatus === 'Pending review' && !s.reviewedAt) ||
                    (historyStatus === 'Reviewed' && !!s.reviewedAt) ||
                    (historyStatus === 'Discrepancy' &&
                        s.counted !== expectedCash(s))) &&
                (
                    'SHIFT-' +
                    String(s.id).padStart(3, '0') +
                    ' ' +
                    (r?.code ?? '') +
                    ' ' +
                    (r?.name ?? '') +
                    ' ' +
                    s.cashierName
                )
                    .toLowerCase()
                    .includes(historyQuery.trim().toLowerCase())
            );
        })
        .sort((a, b) =>
            historySort === 'oldest'
                ? (a.closedAt ?? '').localeCompare(b.closedAt ?? '')
                : historySort === 'cashier'
                  ? a.cashierName.localeCompare(b.cashierName)
                  : historySort === 'variance'
                    ? Math.abs((b.counted ?? 0) - expectedCash(b)) -
                      Math.abs((a.counted ?? 0) - expectedCash(a))
                    : (b.closedAt ?? '').localeCompare(a.closedAt ?? ''),
        );
    function start(a: NonNullable<typeof action>) {
        validation.clear('remarks');
        setReason('');
        setError('');
        setAction(a);
    }
    async function submit(e: FormEvent) {
        e.preventDefault();
        if (readOnly || action?.kind !== 'review') return;
        try {
            await command('reconcile', {
                shiftId: action.session.id,
                remarks: reason,
            });
            setAction(null);
            setError('');
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : 'Unable to save reconciliation.',
            );
        }
    }
    return (
        <section className="space-y-4">
            <div
                className="rounded-xl border bg-card p-3"
                aria-label="Register overview"
            >
                <div>
                    <TableToolbar
                        search={registerQuery}
                        onSearch={setRegisterQuery}
                        searchPlaceholder="Search registers..."
                        fields={[
                            {
                                name: 'branch',
                                label: 'Branch',
                                type: 'select',
                                options: [
                                    { value: 'all', label: 'All branches' },
                                    ...data.branches.map((b) => ({
                                        value: String(b.id),
                                        label: b.name,
                                    })),
                                ],
                            },
                            {
                                name: 'status',
                                label: 'Register state',
                                type: 'select',
                                options: [
                                    {
                                        value: 'all',
                                        label: 'All register states',
                                    },
                                    ...[
                                        'Open shift',
                                        'Available',
                                        'Disabled',
                                    ].map((v) => ({ value: v, label: v })),
                                ],
                            },
                        ]}
                        filters={{
                            branch: branchFilter,
                            status: registerFilter,
                        }}
                        defaults={{ branch: 'all', status: 'all' }}
                        onFilter={(v) => {
                            setBranchFilter(v.branch);
                            setRegisterFilter(v.status);
                        }}
                        sort={registerSort}
                        defaultSort="default"
                        onSort={setRegisterSort}
                        sortOptions={[
                            { value: 'default', label: 'Default order' },
                            { value: 'name', label: 'Name (A–Z)' },
                            { value: 'reverse', label: 'Name (Z–A)' },
                        ]}
                    />
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {visibleRegisters.map((r) => {
                        const s = openSession(data, r.id);
                        const state = stateOf(r);
                        const available = state === 'Available';
                        const color = s
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : available
                              ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300'
                              : 'bg-muted text-muted-foreground';
                        const Icon =
                            state === 'Disabled' ? MonitorOff : Monitor;
                        return (
                            <article
                                key={r.id}
                                className={
                                    'flex min-w-0 flex-col gap-3 rounded-xl border p-4 ' +
                                    (s
                                        ? 'border-emerald-500/30'
                                        : 'border-border')
                                }
                            >
                                <div className="flex items-center gap-3">
                                    <span
                                        className={
                                            'grid size-10 shrink-0 place-items-center rounded-lg ' +
                                            color
                                        }
                                    >
                                        <Icon size={21} />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <h3 className="truncate text-sm font-semibold">
                                            {r.name}
                                        </h3>
                                        <p className="text-xs text-muted-foreground">
                                            {r.code} · {branchName(r.branchId)}
                                        </p>
                                    </div>
                                    <span
                                        className={
                                            'shrink-0 rounded-md px-2 py-1 text-[11px] font-medium ' +
                                            color
                                        }
                                    >
                                        {state}
                                    </span>
                                </div>
                                <div className="flex flex-1 flex-col justify-center gap-3 border-t pt-3">
                                    {s ? (
                                        <>
                                            <div className="flex items-center justify-between gap-2 text-xs">
                                                <span className="flex items-center gap-1.5 text-muted-foreground">
                                                    <UserRound size={14} />
                                                    Cashier
                                                </span>
                                                <span>{s.cashierName}</span>
                                            </div>
                                            <div className="flex items-center justify-between gap-2 text-xs">
                                                <span className="flex items-center gap-1.5 text-muted-foreground">
                                                    <Clock size={14} />
                                                    Opened at
                                                </span>
                                                <span>
                                                    {timestamp(s.openedAt)}
                                                </span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                {[
                                                    ['Opening cash', s.opening],
                                                    [
                                                        'Expected cash',
                                                        expectedCash(s),
                                                    ],
                                                ].map(([label, value]) => (
                                                    <div
                                                        key={label}
                                                        className="min-w-0 rounded-md border bg-background p-2.5"
                                                    >
                                                        <p className="text-xs text-muted-foreground">
                                                            {label}
                                                        </p>
                                                        <p
                                                            className={
                                                                'mt-1 text-sm font-semibold break-words tabular-nums ' +
                                                                (label ===
                                                                'Expected cash'
                                                                    ? 'text-primary'
                                                                    : '')
                                                            }
                                                        >
                                                            {money(
                                                                Number(value),
                                                            )}
                                                        </p>
                                                    </div>
                                                ))}
                                            </div>
                                        </>
                                    ) : (
                                        <div className="flex min-h-24 flex-col items-center justify-center gap-1 text-center">
                                            <UserRound
                                                size={22}
                                                className="text-muted-foreground"
                                            />
                                            <p className="text-sm font-medium">
                                                {available
                                                    ? 'No active cashier'
                                                    : 'Terminal disabled'}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {available
                                                    ? 'Ready for the next shift.'
                                                    : 'Unavailable for checkout.'}
                                            </p>
                                        </div>
                                    )}
                                </div>
                                {s ? (
                                    <div className="flex flex-wrap gap-2 border-t pt-3">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                start({
                                                    kind: 'details',
                                                    register: r,
                                                    session: s,
                                                })
                                            }
                                        >
                                            <Eye size={14} />
                                            Details
                                        </Button>
                                    </div>
                                ) : (
                                    <p className="border-t pt-3 text-xs text-muted-foreground">
                                        Cashier opens the next shift in POS.
                                    </p>
                                )}
                            </article>
                        );
                    })}
                </div>
                {!visibleRegisters.length && (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                        No registers match these filters.
                    </p>
                )}
            </div>
            <div className="rounded-xl border bg-card">
                <header
                    className="border-b p-3"
                    aria-label="Cash reconciliation history"
                >
                    <TableToolbar
                        search={historyQuery}
                        onSearch={setHistoryQuery}
                        searchPlaceholder="Shift, register or cashier..."
                        fields={[
                            { name: 'from', label: 'From date', type: 'date' },
                            { name: 'to', label: 'To date', type: 'date' },
                            {
                                name: 'branch',
                                label: 'Branch',
                                type: 'select',
                                options: [
                                    { value: 'all', label: 'All branches' },
                                    ...data.branches.map((b) => ({
                                        value: String(b.id),
                                        label: b.name,
                                    })),
                                ],
                            },
                            {
                                name: 'status',
                                label: 'Review status',
                                type: 'select',
                                options: [
                                    { value: 'all', label: 'All statuses' },
                                    ...[
                                        'Pending review',
                                        'Reviewed',
                                        'Discrepancy',
                                    ].map((v) => ({ value: v, label: v })),
                                ],
                            },
                        ]}
                        filters={{
                            from,
                            to,
                            branch: historyBranch,
                            status: historyStatus,
                        }}
                        defaults={{
                            from: '',
                            to: '',
                            branch: 'all',
                            status: 'all',
                        }}
                        onFilter={(v) => {
                            setFrom(v.from);
                            setTo(v.to);
                            setHistoryBranch(v.branch);
                            setHistoryStatus(v.status);
                        }}
                        validate={(v) =>
                            v.from && v.to && v.from > v.to
                                ? 'From date must not be after To date.'
                                : ''
                        }
                        sort={historySort}
                        defaultSort="newest"
                        onSort={setHistorySort}
                        sortOptions={[
                            { value: 'newest', label: 'Newest closed shift' },
                            { value: 'oldest', label: 'Oldest closed shift' },
                            { value: 'cashier', label: 'Cashier name (A–Z)' },
                            {
                                value: 'variance',
                                label: 'Largest cash discrepancy',
                            },
                        ]}
                    />
                </header>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[1000px] text-left text-sm">
                        <thead className="bg-muted/40 text-xs text-muted-foreground">
                            <tr>
                                {[
                                    'Shift / register',
                                    'Cashier',
                                    'Opening',
                                    'Expected',
                                    'Counted',
                                    'Variance',
                                    'Status',
                                    'Action',
                                ].map((h) => (
                                    <th
                                        scope="col"
                                        key={h}
                                        className="px-3 py-3 font-medium"
                                    >
                                        {h}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {history.map((s) => {
                                const r = data.registers.find(
                                    (r) => r.id === s.registerId,
                                );
                                const variance =
                                    (s.counted ?? 0) - expectedCash(s);
                                return (
                                    <tr key={s.id} className="border-t">
                                        <td className="px-3 py-3 font-medium">
                                            SHIFT-
                                            {String(s.id).padStart(3, '0')}
                                            <p className="text-xs font-normal text-muted-foreground">
                                                {r?.code} ·{' '}
                                                {s.branchName ??
                                                    (r
                                                        ? branchName(r.branchId)
                                                        : 'Unknown branch')}
                                            </p>
                                            <p className="text-xs font-normal text-muted-foreground">
                                                {timestamp(s.closedAt!)}
                                            </p>
                                        </td>
                                        <td className="px-3 py-3">
                                            {s.cashierName}
                                        </td>
                                        <td className="px-3 py-3 tabular-nums">
                                            {money(s.opening)}
                                        </td>
                                        <td className="px-3 py-3 tabular-nums">
                                            {money(expectedCash(s))}
                                        </td>
                                        <td className="px-3 py-3 tabular-nums">
                                            {money(s.counted ?? 0)}
                                        </td>
                                        <td
                                            className={
                                                'px-3 py-3 tabular-nums ' +
                                                (variance < 0
                                                    ? 'text-red-600 dark:text-red-300'
                                                    : variance > 0
                                                      ? 'text-amber-600 dark:text-amber-300'
                                                      : 'text-primary')
                                            }
                                        >
                                            {money(variance)}
                                            <p className="text-xs">
                                                {variance < 0
                                                    ? 'Shortage'
                                                    : variance > 0
                                                      ? 'Overage'
                                                      : 'Balanced'}
                                            </p>
                                        </td>
                                        <td className="px-3 py-3">
                                            <DetailsStatus
                                                tone={
                                                    s.reviewedAt
                                                        ? 'positive'
                                                        : 'warning'
                                                }
                                            >
                                                {s.reviewedAt
                                                    ? 'Reviewed'
                                                    : 'Pending review'}
                                            </DetailsStatus>
                                        </td>
                                        <td className="px-3 py-3">
                                            {r && (
                                                <TableRowActions
                                                    actions={[
                                                        {
                                                            label:
                                                                readOnly ||
                                                                s.reviewedAt
                                                                    ? 'View'
                                                                    : 'Review',
                                                            icon:
                                                                readOnly ||
                                                                s.reviewedAt
                                                                    ? Eye
                                                                    : ClipboardCheck,
                                                            onClick: () =>
                                                                start({
                                                                    kind:
                                                                        readOnly ||
                                                                        s.reviewedAt
                                                                            ? 'details'
                                                                            : 'review',
                                                                    register: r,
                                                                    session: s,
                                                                }),
                                                        },
                                                    ]}
                                                />
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                            {!history.length && (
                                <tr>
                                    <td
                                        colSpan={8}
                                        className="py-12 text-center"
                                    >
                                        <ClipboardList
                                            size={28}
                                            className="mx-auto mb-3 text-muted-foreground"
                                        />
                                        <p className="text-sm font-medium">
                                            {data.sessions.some(
                                                (s) => s.closedAt,
                                            )
                                                ? 'No matching shifts'
                                                : 'No closed shifts yet'}
                                        </p>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            {data.sessions.some(
                                                (s) => s.closedAt,
                                            )
                                                ? 'Adjust the filters to find a session.'
                                                : 'Closed register sessions will appear here.'}
                                        </p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <footer className="border-t px-4 py-3 text-xs text-muted-foreground">
                    {history.length} closed sessions
                </footer>
            </div>
            {action?.kind === 'details' && action.session && (
                <DetailsDialog
                    open
                    onClose={() => setAction(null)}
                    title="Session details"
                    description={
                        'SHIFT-' +
                        String(action.session.id).padStart(3, '0') +
                        ' · ' +
                        action.register.code +
                        ''
                    }
                    icon={Monitor}
                >
                    <SessionSummary
                        readOnly={readOnly}
                        session={action.session}
                        register={action.register}
                        branch={
                            action.session.branchName ??
                            branchName(action.register.branchId)
                        }
                    />
                    <DetailsSection
                        title="Session remarks"
                        icon={ClipboardList}
                    >
                        <DetailsGrid
                            fields={[
                                [
                                    'Opening remarks',
                                    action.session.openingRemarks || '—',
                                ],
                                [
                                    'Closing remarks',
                                    action.session.closingRemarks || '—',
                                ],
                                [
                                    'Review remarks',
                                    action.session.reviewRemarks || '—',
                                ],
                                [
                                    'Reviewed at',
                                    action.session.reviewedAt
                                        ? timestamp(action.session.reviewedAt)
                                        : '—',
                                ],
                                [
                                    'Reviewed by',
                                    action.session.reviewedBy ?? '—',
                                ],
                            ]}
                        />
                    </DetailsSection>
                    <DetailsSection title="Cash movement history" icon={Wallet}>
                        {action.session.movements.length ? (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[420px] text-left text-sm">
                                    <thead className="text-xs text-muted-foreground">
                                        <tr>
                                            {[
                                                'Type / date',
                                                'Remarks',
                                                'Amount',
                                            ].map((h) => (
                                                <th
                                                    scope="col"
                                                    key={h}
                                                    className="px-2 pb-2 font-medium last:text-right"
                                                >
                                                    {h}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {action.session.movements.map(
                                            (m, i) => (
                                                <tr
                                                    key={i}
                                                    className="border-t"
                                                >
                                                    <td className="px-2 py-2">
                                                        {m.kind}
                                                        <p className="text-xs text-muted-foreground">
                                                            {timestamp(m.at)}
                                                        </p>
                                                    </td>
                                                    <td className="px-2 py-2">
                                                        {m.reason}
                                                    </td>
                                                    <td
                                                        className={
                                                            'px-2 py-2 text-right tabular-nums ' +
                                                            (m.kind ===
                                                                'Cash out' ||
                                                            m.kind ===
                                                                'POS cash refund'
                                                                ? 'text-red-600 dark:text-red-300'
                                                                : 'text-primary')
                                                        }
                                                    >
                                                        {m.kind ===
                                                            'Cash out' ||
                                                        m.kind ===
                                                            'POS cash refund'
                                                            ? money(-m.amount)
                                                            : '+' +
                                                              money(m.amount)}
                                                    </td>
                                                </tr>
                                            ),
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                No cash movements recorded.
                            </p>
                        )}
                    </DetailsSection>
                </DetailsDialog>
            )}
            {action?.kind === 'review' && (
                <Dialog
                    open
                    onOpenChange={(o) => {
                        if (!o) {
                            setConfirmDiscard(true);
                        }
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
                                    <ClipboardCheck size={21} />
                                </span>
                                <div className="min-w-0">
                                    <DialogTitle
                                        ref={heading}
                                        tabIndex={-1}
                                        className="outline-none"
                                    >
                                        Review reconciliation
                                    </DialogTitle>
                                    <DialogDescription>
                                        {action.session
                                            ? 'SHIFT-' +
                                              String(
                                                  action.session.id,
                                              ).padStart(3, '0') +
                                              ' · ' +
                                              action.register.code +
                                              ''
                                            : 'Register activity is recorded in this browser session.'}
                                    </DialogDescription>
                                </div>
                            </div>
                        </DialogHeader>
                        <form
                            className="flex min-h-0 flex-1 flex-col text-sm"
                            onSubmit={submit}
                        >
                            <div
                                ref={body}
                                className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4"
                            >
                                <SessionSummary
                                    readOnly={readOnly}
                                    session={action.session}
                                    register={action.register}
                                    branch={
                                        action.session.branchName ??
                                        branchName(action.register.branchId)
                                    }
                                />
                                {action.session.closingRemarks && (
                                    <DetailsSection
                                        title="Closing remarks"
                                        icon={ClipboardList}
                                    >
                                        <p className="text-sm">
                                            {action.session.closingRemarks}
                                        </p>
                                    </DetailsSection>
                                )}
                                <label className="grid gap-1.5">
                                    Review remarks{needsRemarks ? ' *' : ''}
                                    <textarea
                                        {...validation.props('remarks')}
                                        required={needsRemarks}
                                        maxLength={120}
                                        rows={2}
                                        className="rounded-md border bg-background p-2 text-sm"
                                        value={reason}
                                        onChange={(e) =>
                                            setReason(e.target.value)
                                        }
                                        placeholder="Document reconciliation findings..."
                                    />
                                    {validation.error('remarks')}
                                    <span className="text-xs text-muted-foreground">
                                        Remarks are required when a cash
                                        discrepancy exists.
                                    </span>
                                </label>
                            </div>
                            <footer className="shrink-0 space-y-2 border-t bg-card px-4 py-3">
                                {error && (
                                    <p
                                        role="alert"
                                        className="text-destructive"
                                    >
                                        {error}
                                    </p>
                                )}
                                <div className="flex justify-end gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => {
                                            setConfirmDiscard(true);
                                        }}
                                    >
                                        Cancel
                                    </Button>
                                    <Button type="submit">
                                        <Check size={16} />
                                        Mark reviewed
                                    </Button>
                                </div>
                            </footer>
                        </form>
                        <ConfirmationDialog
                            open={confirmDiscard}
                            title="Discard session changes?"
                            description="Your unsaved register session changes will be lost."
                            onCancel={() => setConfirmDiscard(false)}
                            onConfirm={() => {
                                setConfirmDiscard(false);
                                setAction(null);
                            }}
                        />
                    </DialogContent>
                </Dialog>
            )}
        </section>
    );
}

function SessionSummary({
    session,
    register,
    branch,
    readOnly = false,
}: {
    readOnly?: boolean;
    session: RegisterSession;
    register: Register;
    branch: string;
}) {
    const { loadReturns, loadSales } = useCommerceWorkspace();
    const refunds = (() => {
        if (readOnly) return null;
        try {
            return loadReturns().filter(
                (r) =>
                    r.refundSessionId === session.id &&
                    r.status === 'Completed',
            );
        } catch {
            return null;
        }
    })();
    const recorded = (() => {
        if (readOnly) return null;
        try {
            return loadSales().filter(
                (s) => s.sessionId === session.id && s.status === 'Completed',
            );
        } catch {
            return null;
        }
    })();
    return (
        <>
            <DetailsSection title="Session information" icon={Monitor}>
                <DetailsGrid
                    fields={[
                        ['Cashier', session.cashierName],
                        ['Employee ID', employeeId(session.cashierId)],
                        ['Register', register.name],
                        ['Branch', branch],
                        ['Opened', timestamp(session.openedAt)],
                        [
                            'Closed',
                            session.closedAt
                                ? timestamp(session.closedAt)
                                : '—',
                        ],
                        [
                            'Status',
                            <DetailsStatus
                                tone={
                                    session.closedAt
                                        ? session.reviewedAt
                                            ? 'positive'
                                            : 'warning'
                                        : 'info'
                                }
                            >
                                {session.closedAt
                                    ? session.reviewedAt
                                        ? 'Reviewed'
                                        : 'Pending review'
                                    : 'Open shift'}
                            </DetailsStatus>,
                        ],
                    ]}
                />
            </DetailsSection>
            <DetailsSection title="Recorded POS payments" icon={Wallet}>
                {recorded ? (
                    <>
                        <DetailsGrid
                            fields={['Cash', 'Card', 'GCash', 'Maya'].map(
                                (method) => [
                                    method,
                                    money(
                                        recorded
                                            .filter((s) => s.method === method)
                                            .reduce(
                                                (n, s) => n + s.totalCents,
                                                0,
                                            ),
                                    ),
                                ],
                            )}
                        />
                        <p className="mt-2 text-xs text-muted-foreground">
                            {recorded.length} linked sales in this browser
                            session.
                        </p>
                    </>
                ) : (
                    <p role="alert" className="text-sm text-destructive">
                        Sales ledger unavailable.
                    </p>
                )}
            </DetailsSection>
            <DetailsSection title="Recorded refunds" icon={Wallet}>
                {refunds ? (
                    <DetailsGrid
                        fields={['Cash', 'Card', 'GCash', 'Maya'].map(
                            (method) => [
                                method,
                                money(
                                    refunds
                                        .filter((r) => r.method === method)
                                        .reduce((n, r) => n + r.totalCents, 0),
                                ),
                            ],
                        )}
                    />
                ) : (
                    <p>Refund ledger unavailable.</p>
                )}
            </DetailsSection>
            <DetailsSection title="Cash breakdown" icon={Wallet}>
                <div className="space-y-1.5">
                    {[
                        ['Opening cash', session.opening],
                        [
                            'POS cash sales',
                            session.movements
                                .filter((m) => m.kind === 'POS cash sale')
                                .reduce((n, m) => n + m.amount, 0),
                        ],
                        [
                            'Other recorded cash sales',
                            session.movements
                                .filter((m) => m.kind === 'Sample cash sale')
                                .reduce((n, m) => n + m.amount, 0),
                        ],
                        [
                            'Cash in',
                            session.movements
                                .filter((m) => m.kind === 'Cash in')
                                .reduce((n, m) => n + m.amount, 0),
                        ],
                        [
                            'Cash out',
                            -session.movements
                                .filter((m) => m.kind === 'Cash out')
                                .reduce((n, m) => n + m.amount, 0),
                        ],
                        [
                            'Cash refunds',
                            -session.movements
                                .filter((m) => m.kind === 'POS cash refund')
                                .reduce((n, m) => n + m.amount, 0),
                        ],
                    ].map(([label, value]) => (
                        <div key={label} className="flex justify-between gap-2">
                            <span className="text-muted-foreground">
                                {label}
                            </span>
                            <span className="font-medium tabular-nums">
                                {money(Number(value))}
                            </span>
                        </div>
                    ))}
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2 border-t pt-3 sm:grid-cols-3">
                    {[
                        ['Expected cash', expectedCash(session)],
                        ...(session.closedAt && session.counted !== undefined
                            ? [
                                  ['Counted cash', session.counted],
                                  [
                                      session.counted < expectedCash(session)
                                          ? 'Cash shortage'
                                          : session.counted >
                                              expectedCash(session)
                                            ? 'Cash overage'
                                            : 'Balanced',
                                      session.counted - expectedCash(session),
                                  ],
                              ]
                            : []),
                    ].map(([label, value], i) => (
                        <div
                            key={label}
                            className="rounded-md border bg-background p-2.5"
                        >
                            <p className="text-xs text-muted-foreground">
                                {label}
                            </p>
                            <p
                                className={
                                    'mt-1 font-semibold tabular-nums ' +
                                    (i === 2
                                        ? Number(value) < 0
                                            ? 'text-red-600 dark:text-red-300'
                                            : Number(value) > 0
                                              ? 'text-amber-600 dark:text-amber-300'
                                              : 'text-primary'
                                        : '')
                                }
                            >
                                {money(Number(value))}
                            </p>
                        </div>
                    ))}
                </div>
            </DetailsSection>
        </>
    );
}
