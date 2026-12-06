import { useCommerceWorkspace } from '@/hooks/use-commerce-workspace';
import { useInventoryWorkspace } from '@/hooks/use-inventory-workspace';
import { checkoutShift } from '@/lib/branch-demo';
import { useCheckoutCashier } from '@/lib/workspace-preview';
import KpiGrid from '@/components/kpi-grid';
import type { KpiMetric } from '@/components/kpi-grid';
import { Head, Link } from '@inertiajs/react';
import {
    ArrowUpRight,
    Banknote,
    Clock,
    CreditCard,
    Receipt,
    RotateCcw,
    ShoppingCart,
    Wallet,
} from 'lucide-react';
import {
    Area,
    AreaChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { money, sum, reportDate } from '@/lib/connected-reports';
import { expectedCash } from '@/lib/branch-demo';

export default function CashierDashboard() {
    const { loadBranches } = useCommerceWorkspace();
    const { reportData } = useInventoryWorkspace();
    const cashierOverview = (
        cashier: ReturnType<typeof useCheckoutCashier>,
    ) => {
        const data = loadBranches();
        const session = data.sessions.find(
            (s) => s.cashierId === cashier?.id && !s.closedAt,
        );
        return cashier && session
            ? checkoutShift(data, session.id, cashier)
            : null;
    };
    const cashier = useCheckoutCashier();
    const data = reportData(),
        shift = cashierOverview(cashier);
    const sales = shift
        ? data.sales.filter(
              (s) =>
                  s.sessionId === shift.session.id &&
                  s.cashierId === shift.cashier.id,
          )
        : [];
    const refunds = shift
        ? data.refunds.filter(
              (r) =>
                  r.refundSessionId === shift.session.id &&
                  r.refundCashierId === shift.cashier.id,
          )
        : [];
    const gross = sum(sales, (s) => s.totalCents),
        refunded = sum(refunds, (r) => r.totalCents);
    const metrics: KpiMetric[] = [
        {
            label: 'Net shift sales',
            value: money(gross - refunded),
            detail: 'Sales less attributed refunds',
            icon: Wallet,
            tone: 'positive',
        },
        {
            label: 'Transactions',
            value: sales.length,
            detail: 'Completed shift checkouts',
            icon: Receipt,
            tone: 'info',
        },
        {
            label: 'Expected drawer cash',
            value: shift ? money(expectedCash(shift.session)) : '—',
            detail: 'Includes cash movements and refunds',
            icon: Banknote,
            tone: 'structure',
        },
        {
            label: 'Refunds',
            value: money(refunded),
            detail: refunds.length + ' completed refunds',
            icon: RotateCcw,
            tone: 'warning',
        },
    ];
    const colors = ['#059669', '#38bdf8', '#a78bfa', '#f59e0b'];
    const payments = ['Cash', 'Card', 'GCash', 'Maya'].map((method, i) => ({
        method,
        color: colors[i],
        gross: sum(
            sales.filter((s) => s.method === method),
            (s) => s.totalCents,
        ),
        refund: sum(
            refunds.filter((r) => r.method === method),
            (r) => r.totalCents,
        ),
    }));
    const today = reportDate(new Date().toISOString());
    const hours = Array.from({ length: 24 }, (_, hour) => ({
        hour: String(hour).padStart(2, '0') + ':00',
        sales:
            sum(
                sales.filter(
                    (s) =>
                        s.date &&
                        reportDate(s.date) === today &&
                        Number(
                            new Intl.DateTimeFormat('en-GB', {
                                timeZone: 'Asia/Manila',
                                hour: '2-digit',
                                hourCycle: 'h23',
                            }).format(new Date(s.date)),
                        ) === hour,
                ),
                (s) => s.totalCents,
            ) / 100,
    }));
    const recent = [...sales]
        .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
        .slice(0, 5);
    let offset = 0;
    const segments = payments.map((p) => {
        const start = offset;
        offset += gross > 0 ? (p.gross / gross) * 100 : 0;
        return p.color + ' ' + start + '% ' + offset + '%';
    });
    return (
        <>
            <Head title="Cashier workspace" />
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="mb-1 text-xs font-semibold tracking-wide text-primary uppercase">
                            Cashier workspace
                        </p>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {shift
                                ? 'Welcome, ' + shift.cashier.name
                                : 'Cashier dashboard'}
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {new Intl.DateTimeFormat('en-PH', {
                                dateStyle: 'full',
                                timeZone: 'Asia/Manila',
                            }).format(new Date())}
                        </p>
                    </div>
                    <Link
                        href="/pos"
                        className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
                    >
                        <ShoppingCart size={17} />
                        Open POS
                        <ArrowUpRight size={15} />
                    </Link>
                </header>
                <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3">
                    <div className="flex items-center gap-3">
                        <div className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                            <Clock size={20} />
                        </div>
                        <div>
                            <p className="text-sm font-semibold">
                                {shift
                                    ? shift.register.code +
                                      ' · ' +
                                      shift.branch.name
                                    : 'No active register shift'}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                {shift
                                    ? 'Register is ready for checkout'
                                    : 'Open or resume a shift in POS to begin.'}
                            </p>
                        </div>
                    </div>
                    <span className="flex items-center gap-2 text-xs font-medium">
                        <span
                            className={
                                'size-2 rounded-full ' +
                                (shift ? 'bg-emerald-500' : 'bg-amber-500')
                            }
                        />
                        {shift ? 'Shift open' : 'Shift closed'}
                    </span>
                </section>
                <KpiGrid metrics={metrics} />
                <section className="grid gap-3 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
                    <article className="min-w-0 rounded-lg border bg-card p-4">
                        <h2 className="text-sm font-semibold">
                            Hourly sales activity
                        </h2>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Today's completed sales in the selected shift ·
                            Philippine time
                        </p>
                        <div className="mt-4 h-52">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart
                                    data={hours}
                                    margin={{
                                        top: 8,
                                        right: 8,
                                        left: 0,
                                        bottom: 0,
                                    }}
                                >
                                    <defs>
                                        <linearGradient
                                            id="cashierSalesFill"
                                            x1="0"
                                            y1="0"
                                            x2="0"
                                            y2="1"
                                        >
                                            <stop
                                                offset="0%"
                                                stopColor="var(--primary)"
                                                stopOpacity={0.22}
                                            />
                                            <stop
                                                offset="100%"
                                                stopColor="var(--primary)"
                                                stopOpacity={0.02}
                                            />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid
                                        vertical={false}
                                        stroke="var(--border)"
                                        strokeDasharray="3 3"
                                    />
                                    <XAxis
                                        dataKey="hour"
                                        interval={3}
                                        tick={{
                                            fontSize: 10,
                                            fill: 'var(--muted-foreground)',
                                        }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        width={48}
                                        tick={{
                                            fontSize: 10,
                                            fill: 'var(--muted-foreground)',
                                        }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            background: 'var(--card)',
                                            border: '1px solid var(--border)',
                                            borderRadius: 8,
                                            color: 'var(--foreground)',
                                        }}
                                        formatter={(value) =>
                                            money(Number(value) * 100)
                                        }
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="sales"
                                        name="Sales"
                                        stroke="var(--primary)"
                                        strokeWidth={2}
                                        fill="url(#cashierSalesFill)"
                                        isAnimationActive={false}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </article>
                    <article className="rounded-lg border bg-card p-4">
                        <h2 className="text-sm font-semibold">
                            Payment distribution
                        </h2>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Gross shift sales by payment method
                        </p>
                        <div className="my-4 flex flex-wrap items-center gap-5">
                            <div
                                className="grid size-28 shrink-0 place-items-center rounded-full"
                                style={{
                                    background:
                                        gross > 0
                                            ? 'conic-gradient(' +
                                              segments.join(',') +
                                              ')'
                                            : 'var(--muted)',
                                }}
                            >
                                <div className="grid size-20 place-content-center rounded-full bg-card text-center">
                                    <span className="text-lg font-semibold tabular-nums">
                                        {sales.length}
                                    </span>
                                    <span className="text-[10px] text-muted-foreground">
                                        Sales
                                    </span>
                                </div>
                            </div>
                            <div className="min-w-[130px] flex-1 space-y-3">
                                {payments.map((p) => (
                                    <div key={p.method}>
                                        <div className="flex justify-between gap-2 text-xs">
                                            <span className="flex items-center gap-2">
                                                <span
                                                    className="size-2 rounded-full"
                                                    style={{
                                                        background: p.color,
                                                    }}
                                                />
                                                {p.method}
                                            </span>
                                            <span className="font-medium tabular-nums">
                                                {money(p.gross)}
                                            </span>
                                        </div>
                                        <p className="mt-0.5 text-right text-[10px] text-muted-foreground">
                                            Refunds {money(p.refund)}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </article>
                </section>
                <section className="grid gap-3 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
                    <article className="min-w-0 overflow-hidden rounded-lg border bg-card">
                        <header className="flex items-center justify-between gap-2 border-b p-4">
                            <h2 className="text-sm font-semibold">
                                Recent shift transactions
                            </h2>
                            <Link
                                href="/sales"
                                className="inline-flex items-center gap-1 text-xs font-medium text-primary"
                            >
                                View all
                                <ArrowUpRight size={13} />
                            </Link>
                        </header>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[440px] text-left text-sm">
                                <thead className="bg-muted/30 text-xs text-muted-foreground">
                                    <tr>
                                        {['Receipt', 'Payment', 'Amount'].map(
                                            (h) => (
                                                <th
                                                    key={h}
                                                    scope="col"
                                                    className="p-3"
                                                >
                                                    {h}
                                                </th>
                                            ),
                                        )}
                                    </tr>
                                </thead>
                                <tbody>
                                    {recent.map((s) => (
                                        <tr key={s.id} className="border-t">
                                            <td className="p-3 font-medium">
                                                {s.id}
                                            </td>
                                            <td className="p-3">
                                                <span className="inline-flex items-center gap-2">
                                                    {s.method === 'Cash' ? (
                                                        <Banknote size={15} />
                                                    ) : (
                                                        <CreditCard size={15} />
                                                    )}{' '}
                                                    {s.method}
                                                </span>
                                            </td>
                                            <td className="p-3 tabular-nums">
                                                {money(s.totalCents)}
                                            </td>
                                        </tr>
                                    ))}
                                    {!recent.length && (
                                        <tr>
                                            <td
                                                colSpan={3}
                                                className="p-8 text-center text-sm text-muted-foreground"
                                            >
                                                <Receipt
                                                    className="mx-auto mb-2"
                                                    size={24}
                                                />
                                                No recorded checkout in this
                                                shift.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </article>
                    <article className="rounded-lg border bg-card p-4">
                        <h2 className="text-sm font-semibold">
                            Register cash summary
                        </h2>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Selected shift only
                        </p>
                        <dl className="mt-3 divide-y text-sm">
                            {[
                                [
                                    'Opening cash',
                                    shift ? money(shift.session.opening) : '—',
                                ],
                                ['Cash sales', money(payments[0].gross)],
                                ['Cash refunds', money(payments[0].refund)],
                                [
                                    'Other net cash movements',
                                    shift
                                        ? money(
                                              expectedCash(shift.session) -
                                                  shift.session.opening -
                                                  payments[0].gross +
                                                  payments[0].refund,
                                          )
                                        : '—',
                                ],
                                [
                                    'Expected cash',
                                    shift
                                        ? money(expectedCash(shift.session))
                                        : '—',
                                ],
                            ].map(([label, value]) => (
                                <div
                                    key={label}
                                    className="flex justify-between gap-3 py-2.5"
                                >
                                    <dt className="text-muted-foreground">
                                        {label}
                                    </dt>
                                    <dd className="font-medium tabular-nums">
                                        {value}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </article>
                </section>
                <p className="text-xs text-muted-foreground">
                    Shift totals use records from this browser session.
                </p>
            </main>
        </>
    );
}
