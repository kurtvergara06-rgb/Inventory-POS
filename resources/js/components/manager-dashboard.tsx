import { usePurchasingWorkspace } from '@/hooks/use-purchasing-workspace';
import { Head, Link } from '@inertiajs/react';
import KpiGrid from '@/components/kpi-grid';
import type { KpiMetric } from '@/components/kpi-grid';
import { animate } from 'animejs';
import {
    ArrowUpRight,
    Boxes,
    ClipboardList,
    CircleAlert,
    Package,
    ShoppingCart,
    Wallet,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
    Area,
    AreaChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

import { useInventoryWorkspace } from '@/hooks/use-inventory-workspace';
import { useCommerceWorkspace } from '@/hooks/use-commerce-workspace';
import { reportDate, salesTotals, money, sum } from '@/lib/connected-reports';

export default function ManagerDashboard() {
    const { loadBranches } = useCommerceWorkspace();
    const { load: loadPurchasing } = usePurchasingWorkspace();
    const { reportData, loadCounts } = useInventoryWorkspace();
    const panel = useRef<HTMLDivElement>(null);
    const [period, setPeriod] = useState('current');
    useEffect(() => {
        if (
            !panel.current ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
        )
            return;
        const motion = animate(panel.current, {
            opacity: [0, 1],
            y: [8, 0],
            duration: 280,
        });
        return () => {
            motion.revert();
        };
    }, []);
    const [records] = useState(() => reportData(true));
    const now = new Date(),
        end = new Date(now),
        start = new Date(now);
    start.setDate(now.getDate() - (period === 'current' ? 6 : 13));
    if (period === 'prior') end.setDate(now.getDate() - 7);
    const t = salesTotals(
        records,
        reportDate(start.toISOString()),
        reportDate(end.toISOString()),
    );
    const products = records.products.filter((p) => p.active !== false);
    const purchases = loadPurchasing(),
        sessions = loadBranches().sessions;
    const attention = [
        {
            label: 'Purchase requests',
            count: purchases.requests.filter(
                (r) => r.status === 'Pending approval',
            ).length,
            href: '/purchase-requests',
        },
        {
            label: 'Purchase orders',
            count: purchases.orders.filter((o) => !o.approved).length,
            href: '/purchase-orders',
        },
        {
            label: 'Stock counts',
            count: loadCounts().filter((c) => c.status === 'Pending approval')
                .length,
            href: '/stock-count',
        },
        {
            label: 'Cash reconciliation',
            count: sessions.filter((s) => s.closedAt && !s.reviewedAt).length,
            href: '/branches/sessions',
        },
    ];
    const knownStock = records.stock.filter(
            (p) => p.stock > p.unknownCostUnits && p.valuationCents !== null,
        ),
        unknownStock = records.stock.filter(
            (p) => p.unknownCostUnits > 0,
        ).length;
    const estimate = sum(records.stock, (p) => p.valuationCents ?? 0);
    const metrics: KpiMetric[] = [
        {
            label: 'Net sales',
            value: money(t.net),
            detail: 'Selected seven-day period',
            icon: Wallet,
            tone: t.net < 0 ? 'danger' : 'positive',
        },
        {
            label: 'Transactions',
            value: t.sales.length,
            detail: 'Completed checkouts',
            icon: ShoppingCart,
            tone: 'info',
        },
        {
            label: 'Active products',
            value: products.length,
            detail: 'Current catalog',
            icon: Package,
            tone: 'structure',
        },
        {
            label: 'Low stock',
            value: products.filter((p) => p.stock <= (p.reorderLevel ?? 10))
                .length,
            detail: 'At or below reorder level',
            icon: CircleAlert,
            tone: 'warning',
        },
    ];
    const data = Array.from({ length: 7 }, (_, i) => {
        const date = new Date(start);
        date.setDate(start.getDate() + i);
        const day = reportDate(date.toISOString());
        return { day, sales: salesTotals(records, day, day).net / 100 };
    });
    const stock = [
        {
            name: 'In stock',
            count: products.filter((p) => p.stock > (p.reorderLevel ?? 10))
                .length,
            color: '#059669',
        },
        {
            name: 'Low stock',
            count: products.filter(
                (p) => p.stock > 0 && p.stock <= (p.reorderLevel ?? 10),
            ).length,
            color: '#f59e0b',
        },
        {
            name: 'Out of stock',
            count: products.filter((p) => p.stock === 0).length,
            color: '#f87171',
        },
    ];
    const total = products.length || 1,
        p1 = (stock[0].count / total) * 100,
        p2 = ((stock[0].count + stock[1].count) / total) * 100;
    const transactions = [...records.sales]
        .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
        .slice(0, 5)
        .map((s) => ({
            id: s.id,
            customer: s.customer,
            time: s.date
                ? new Date(s.date).toLocaleString('en-PH', {
                      timeZone: 'Asia/Manila',
                  })
                : '—',
            payment: s.method,
            amount: money(s.totalCents),
        }));
    return (
        <>
            <Head title="Dashboard" />
            <main
                ref={panel}
                className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6"
            >
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <div className="mb-1 flex items-center gap-2">
                            <span className="text-xs font-semibold tracking-wide text-primary uppercase">
                                Overview
                            </span>
                        </div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Business overview
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Monitor sales, inventory and daily operations.
                        </p>
                    </div>
                    <Link
                        href="/sales"
                        className="inline-flex items-center gap-2 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground"
                    >
                        Review sales <ArrowUpRight size={15} />
                    </Link>
                </header>
                <KpiGrid metrics={metrics} />
                <section className="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
                    <article className="min-w-0 rounded-lg border bg-card p-4">
                        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                            <div>
                                <h2 className="text-sm font-semibold">
                                    Revenue trend
                                </h2>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Recorded net sales
                                </p>
                            </div>
                            <select
                                aria-label="Revenue period"
                                value={period}
                                onChange={(e) => setPeriod(e.target.value)}
                                className="rounded-md border bg-background px-2 py-1.5 text-xs"
                            >
                                <option value="current">Last 7 days</option>
                                <option value="prior">Previous 7 days</option>
                            </select>
                        </div>
                        <div className="h-48 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart
                                    data={data}
                                    margin={{
                                        top: 8,
                                        right: 8,
                                        left: 0,
                                        bottom: 0,
                                    }}
                                >
                                    <defs>
                                        <linearGradient
                                            id="revenueFill"
                                            x1="0"
                                            y1="0"
                                            x2="0"
                                            y2="1"
                                        >
                                            <stop
                                                offset="0%"
                                                stopColor="#059669"
                                                stopOpacity={0.28}
                                            />
                                            <stop
                                                offset="100%"
                                                stopColor="#059669"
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
                                        dataKey="day"
                                        tick={{
                                            fill: 'var(--muted-foreground)',
                                            fontSize: 11,
                                        }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        width={42}
                                        tickFormatter={(v) =>
                                            '₱' +
                                            Math.round(Number(v) / 1000) +
                                            'k'
                                        }
                                        tick={{
                                            fill: 'var(--muted-foreground)',
                                            fontSize: 10,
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
                                            fontSize: 12,
                                        }}
                                        labelStyle={{
                                            color: 'var(--foreground)',
                                        }}
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="sales"
                                        name="Revenue"
                                        stroke="#059669"
                                        strokeWidth={2}
                                        fill="url(#revenueFill)"
                                        isAnimationActive={false}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </article>
                    <article className="rounded-lg border bg-card p-4">
                        <h2 className="text-sm font-semibold">
                            Inventory health
                        </h2>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Current product availability
                        </p>
                        <div className="my-4 flex items-center gap-4">
                            <div
                                className="grid size-24 shrink-0 place-items-center rounded-full"
                                style={{
                                    background: products.length
                                        ? 'conic-gradient(#059669 0 ' +
                                          p1 +
                                          '%, #f59e0b ' +
                                          p1 +
                                          '% ' +
                                          p2 +
                                          '%, #f87171 ' +
                                          p2 +
                                          '% 100%)'
                                        : 'var(--muted)',
                                }}
                            >
                                <div className="grid size-[76px] place-content-center rounded-full bg-card text-center">
                                    <span className="text-xl font-semibold">
                                        {products.length}
                                    </span>
                                    <span className="text-[10px] text-muted-foreground">
                                        Products
                                    </span>
                                </div>
                            </div>
                            <div className="flex-1 space-y-3">
                                {stock.map((item) => (
                                    <div
                                        key={item.name}
                                        className="flex items-center justify-between gap-2 text-xs"
                                    >
                                        <span className="flex items-center gap-2 text-muted-foreground">
                                            <span
                                                className="size-2 rounded-full"
                                                style={{
                                                    background: item.color,
                                                }}
                                            />
                                            {item.name}
                                        </span>
                                        <span className="font-medium tabular-nums">
                                            {item.count}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <Link
                            href="/inventory"
                            className="flex items-center justify-between border-t pt-3 text-xs font-medium text-primary"
                        >
                            View inventory <ArrowUpRight size={14} />
                        </Link>
                    </article>
                </section>
                <section className="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
                    <article className="min-w-0 overflow-hidden rounded-lg border bg-card">
                        <div className="border-b px-4 py-3">
                            <h2 className="text-sm font-semibold">
                                Recent transactions
                            </h2>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Recorded checkouts
                            </p>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[520px] text-left text-xs">
                                <thead className="bg-muted/40 text-muted-foreground">
                                    <tr>
                                        {[
                                            'Reference',
                                            'Customer',
                                            'Time',
                                            'Payment',
                                            'Amount',
                                        ].map((label) => (
                                            <th
                                                key={label}
                                                scope="col"
                                                className="px-4 py-2.5 font-medium"
                                            >
                                                {label}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {transactions.map((t) => (
                                        <tr key={t.id} className="border-t">
                                            <td className="px-4 py-3 font-medium">
                                                {t.id}
                                            </td>
                                            <td className="px-4 py-3">
                                                {t.customer}
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {t.time}
                                            </td>
                                            <td className="px-4 py-3">
                                                {t.payment}
                                            </td>
                                            <td className="px-4 py-3 font-medium tabular-nums">
                                                {t.amount}
                                            </td>
                                        </tr>
                                    ))}
                                    {!transactions.length && (
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="p-6 text-center text-muted-foreground"
                                            >
                                                No completed checkouts yet.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </article>
                    <article className="rounded-lg border bg-card p-4">
                        <h2 className="mb-3 text-sm font-semibold">
                            Quick actions
                        </h2>
                        {[
                            {
                                label: 'Browse products',
                                href: '/products',
                                Icon: Package,
                            },
                            {
                                label: 'Review inventory',
                                href: '/inventory',
                                Icon: Boxes,
                            },
                            {
                                label: 'Purchase requests',
                                href: '/purchase-requests',
                                Icon: ClipboardList,
                            },
                        ].map(({ label, href, Icon }) => (
                            <Link
                                key={href}
                                href={href}
                                className="mb-2 flex items-center gap-3 rounded-md border px-3 py-2.5 text-xs font-medium hover:bg-accent"
                            >
                                <Icon size={16} className="text-primary" />
                                <span className="flex-1">{label}</span>
                                <ArrowUpRight
                                    size={13}
                                    className="text-muted-foreground"
                                />
                            </Link>
                        ))}
                    </article>
                </section>
                <section className="grid gap-3 xl:grid-cols-2">
                    <article className="rounded-xl border bg-card p-4">
                        <h2 className="text-sm font-semibold">
                            Pending operational reviews
                        </h2>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Requests awaiting action
                        </p>
                        <div className="mt-3 divide-y">
                            {attention.map((a) => (
                                <Link
                                    key={a.href}
                                    href={a.href}
                                    className="flex items-center gap-2 py-3 text-sm hover:text-primary"
                                >
                                    <span className="flex-1">{a.label}</span>
                                    <span className="font-semibold tabular-nums">
                                        {a.count}
                                    </span>
                                    <ArrowUpRight size={14} />
                                </Link>
                            ))}
                        </div>
                    </article>
                    <article className="rounded-xl border bg-card p-4">
                        <h2 className="text-sm font-semibold">
                            Inventory value estimate
                        </h2>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Recorded remaining batch acquisition costs; partial
                            when costs are unknown
                        </p>
                        <p className="mt-4 text-2xl font-semibold tabular-nums">
                            {knownStock.length && Number.isSafeInteger(estimate)
                                ? money(estimate)
                                : 'Unavailable'}
                        </p>
                        <p className="mt-2 text-sm text-muted-foreground">
                            {unknownStock} stocked warehouse-product rows
                            without known cost
                        </p>
                        <p className="mt-2 text-xs text-muted-foreground">
                            Historical COGS and gross profit are available in
                            Profit Reports when allocations have complete costs.
                        </p>
                        <Link
                            href="/inventory-reports"
                            className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-primary"
                        >
                            Inventory reports
                            <ArrowUpRight size={14} />
                        </Link>
                    </article>
                </section>
                <p className="text-xs text-muted-foreground">
                    Inventory and stock counts use PostgreSQL. Sales, purchasing
                    and reconciliation use their shared server records.
                </p>
            </main>
        </>
    );
}
