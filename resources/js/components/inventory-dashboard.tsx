import { usePurchasingWorkspace } from '@/hooks/use-purchasing-workspace';
import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import {
    ArrowUpRight,
    Package,
    PackageX,
    TriangleAlert,
    ClipboardList,
    PackageOpen,
    PackageCheck,
} from 'lucide-react';
import {
    BarChart,
    Bar,
    CartesianGrid,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
} from 'recharts';
import KpiGrid from '@/components/kpi-grid';
import type { KpiMetric } from '@/components/kpi-grid';
import { DetailsStatus } from '@/components/details-dialog';
import { reportDate, sum } from '@/lib/connected-reports';
import { useInventoryWorkspace } from '@/hooks/use-inventory-workspace';
import { openOrder, remaining } from '@/lib/purchasing-demo';

const linkClass =
    'inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline';
const colors = ['#10b981', '#f59e0b', '#ef4444'];
export default function InventoryDashboard() {
    const { load } = usePurchasingWorkspace();
    const { reportData, loadWarehouses } = useInventoryWorkspace();
    const [warehouse, setWarehouse] = useState('');
    const data = reportData(),
        purchasing = load();
    const warehouses = [
        ...new Set([
            ...loadWarehouses().map((w) => w.name),
            ...data.stock.map((p) => p.warehouse),
            ...data.events.map((e) => e.warehouse),
            ...purchasing.orders.map((o) => o.warehouse),
        ]),
    ].sort();
    const matches = (name: string) => !warehouse || name === warehouse;
    const products = (
        warehouse
            ? data.stock.filter((p) => matches(p.warehouse))
            : data.products
    ).filter((p) => p.active !== false);
    const low = products.filter(
        (p) => p.stock > 0 && p.stock <= (p.reorderLevel ?? 10),
    );
    const out = products.filter((p) => p.stock <= 0);
    const healthy = products.length - low.length - out.length;
    const alerts = [...out, ...low]
        .sort((a, b) => a.stock - b.stock)
        .slice(0, 6);
    const orders = purchasing.orders.filter(
        (o) => matches(o.warehouse) && openOrder(purchasing, o),
    );
    const outstanding = (o: (typeof orders)[number]) =>
        sum(o.lines, (l) => Math.max(0, remaining(purchasing, o, l.sku)));
    const events = data.events.filter((e) => matches(e.warehouse));
    const recent = [...events]
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 5);
    const today = reportDate(new Date().toISOString());
    const trend = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(today + 'T12:00:00Z');
        d.setUTCDate(d.getUTCDate() - 6 + i);
        const date = d.toISOString().slice(0, 10);
        const rows = events.filter((e) => reportDate(e.at) === date);
        return {
            date: date.slice(5),
            inbound: sum(rows, (e) => Math.max(0, e.quantity)),
            outbound: sum(rows, (e) => Math.max(0, -e.quantity)),
        };
    });
    const hasTrend = trend.some((d) => d.inbound || d.outbound);
    const distribution = [
        { name: 'Healthy stock', count: healthy },
        { name: 'Low stock', count: low.length },
        { name: 'Out of stock', count: out.length },
    ].map((r, i) => ({ ...r, color: colors[i] }));
    let cursor = 0;
    const segments = distribution
        .filter((r) => r.count > 0)
        .map((r) => {
            const start = cursor;
            cursor += (r.count / Math.max(1, products.length)) * 100;
            return r.color + ' ' + start + '% ' + cursor + '%';
        });
    const metrics: KpiMetric[] = [
        {
            label: 'Active products',
            value: products.length,
            detail: warehouse
                ? 'Recorded at selected warehouse'
                : 'Current catalog',
            icon: Package,
            tone: 'info',
        },
        {
            label: 'Low stock',
            value: low.length,
            detail: 'At configured reorder level',
            icon: TriangleAlert,
            tone: 'warning',
        },
        {
            label: 'Out of stock',
            value: out.length,
            detail: 'No available units',
            icon: PackageX,
            tone: 'danger',
        },
        {
            label: 'Pending receiving',
            value: orders.length,
            detail: 'Approved orders awaiting units',
            icon: ClipboardList,
            tone: 'structure',
        },
    ];
    return (
        <>
            <Head title="Inventory overview" />
            <main className="mx-auto w-full max-w-[1600px] space-y-3 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="mb-1 text-xs font-semibold tracking-wide text-primary uppercase">
                            Inventory management
                        </p>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Inventory overview
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Monitor stock availability and warehouse operations.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            aria-label="Warehouse filter"
                            value={warehouse}
                            onChange={(e) => setWarehouse(e.target.value)}
                            className="h-9 rounded-md border bg-background px-3 text-sm"
                        >
                            <option value="">All warehouses</option>
                            {warehouses.map((w) => (
                                <option key={w} value={w}>
                                    {w}
                                </option>
                            ))}
                        </select>
                        <Link
                            href="/inventory"
                            className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground"
                        >
                            View inventory
                            <ArrowUpRight size={15} />
                        </Link>
                    </div>
                </header>
                <KpiGrid metrics={metrics} />
                <section className="grid gap-3 xl:grid-cols-[minmax(280px,1fr)_minmax(0,2fr)]">
                    <article className="rounded-xl border bg-card p-4">
                        <h2 className="text-sm font-semibold">
                            Inventory health
                        </h2>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Active products by stock status
                        </p>
                        <div className="my-5 flex flex-wrap items-center justify-center gap-5">
                            <div
                                role="img"
                                aria-label={distribution
                                    .map((r) => r.name + ': ' + r.count)
                                    .join(', ')}
                                className="grid size-36 shrink-0 place-items-center rounded-full"
                                style={{
                                    background: segments.length
                                        ? 'conic-gradient(' +
                                          segments.join(',') +
                                          ')'
                                        : 'var(--muted)',
                                }}
                            >
                                <div className="grid size-28 place-content-center rounded-full bg-card text-center">
                                    <span className="text-3xl font-semibold tabular-nums">
                                        {products.length}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                        Products
                                    </span>
                                </div>
                            </div>
                            <div className="min-w-[130px] flex-1 space-y-3">
                                {distribution.map((r) => (
                                    <div
                                        key={r.name}
                                        className="flex items-center gap-2 text-xs"
                                    >
                                        <span
                                            className="size-2 rounded-full"
                                            style={{ background: r.color }}
                                        />
                                        <span className="flex-1 text-muted-foreground">
                                            {r.name}
                                        </span>
                                        <span className="font-semibold tabular-nums">
                                            {r.count}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </article>
                    <article className="min-w-0 rounded-xl border bg-card p-4">
                        <h2 className="text-sm font-semibold">
                            Stock movement trend
                        </h2>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Last 7 days · posted units · Philippine time
                        </p>
                        <div
                            className={
                                'relative mt-3 h-44 ' +
                                (!hasTrend ? 'pointer-events-none' : '')
                            }
                        >
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                    accessibilityLayer={hasTrend}
                                    data={trend}
                                    margin={{
                                        top: 8,
                                        right: 8,
                                        left: 0,
                                        bottom: 0,
                                    }}
                                >
                                    <CartesianGrid
                                        vertical={false}
                                        stroke="var(--border)"
                                        strokeDasharray="3 3"
                                    />
                                    <XAxis
                                        dataKey="date"
                                        tick={{
                                            fontSize: 11,
                                            fill: 'var(--muted-foreground)',
                                        }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        allowDecimals={false}
                                        width={32}
                                        domain={hasTrend ? [0, 'auto'] : [0, 4]}
                                        tick={{
                                            fontSize: 11,
                                            fill: 'var(--muted-foreground)',
                                        }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    {hasTrend && (
                                        <Tooltip
                                            cursor={{
                                                fill: 'var(--muted)',
                                                opacity: 0.45,
                                            }}
                                            contentStyle={{
                                                background: 'var(--card)',
                                                border: '1px solid var(--border)',
                                                borderRadius: 8,
                                                color: 'var(--foreground)',
                                            }}
                                        />
                                    )}
                                    <Bar
                                        dataKey="inbound"
                                        name="Inbound"
                                        fill="#10b981"
                                        radius={[3, 3, 0, 0]}
                                        isAnimationActive={false}
                                    />
                                    <Bar
                                        dataKey="outbound"
                                        name="Outbound"
                                        fill="#60a5fa"
                                        radius={[3, 3, 0, 0]}
                                        isAnimationActive={false}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                            {!hasTrend && (
                                <div className="pointer-events-none absolute inset-0 grid place-items-center text-xs text-muted-foreground">
                                    No posted movements in this period
                                </div>
                            )}
                        </div>
                        <div className="mt-2 flex justify-center gap-4 text-xs text-muted-foreground">
                            <span className="flex items-center gap-2">
                                <span className="size-2 rounded-sm bg-emerald-500" />
                                Inbound
                            </span>
                            <span className="flex items-center gap-2">
                                <span className="size-2 rounded-sm bg-blue-400" />
                                Outbound
                            </span>
                        </div>
                    </article>
                </section>
                <section className="grid gap-3 xl:grid-cols-2">
                    <article className="overflow-hidden rounded-xl border bg-card">
                        <header className="flex justify-between gap-2 border-b p-3">
                            <div>
                                <h2 className="text-sm font-semibold">
                                    Stock alerts
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    Lowest available balances
                                </p>
                            </div>
                            <Link href="/inventory" className={linkClass}>
                                View stock
                                <ArrowUpRight size={13} />
                            </Link>
                        </header>
                        <div className="divide-y">
                            {alerts.map((p) => (
                                <div
                                    key={p.sku}
                                    className="flex items-center gap-3 px-3 py-2.5 text-sm"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-medium">
                                            {p.name}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {p.sku} · Reorder at{' '}
                                            {p.reorderLevel ?? 10}
                                        </p>
                                    </div>
                                    <span className="tabular-nums">
                                        {p.stock}
                                    </span>
                                    <DetailsStatus
                                        tone={
                                            p.stock <= 0 ? 'danger' : 'warning'
                                        }
                                    >
                                        {p.stock <= 0
                                            ? 'Out of stock'
                                            : 'Low stock'}
                                    </DetailsStatus>
                                </div>
                            ))}
                            {!alerts.length && (
                                <p className="p-5 text-sm text-muted-foreground">
                                    No stock alerts in this selection.
                                </p>
                            )}
                        </div>
                    </article>
                    <article className="overflow-hidden rounded-xl border bg-card">
                        <header className="flex justify-between gap-2 border-b p-3">
                            <div>
                                <h2 className="text-sm font-semibold">
                                    Pending deliveries
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    Approved orders awaiting receipt
                                </p>
                            </div>
                            <Link href="/receiving" className={linkClass}>
                                Receiving
                                <ArrowUpRight size={13} />
                            </Link>
                        </header>
                        <div className="border-b px-3 py-2">
                            <span className="text-xl font-semibold tabular-nums">
                                {sum(orders, outstanding)}
                            </span>
                            <span className="ml-2 text-xs text-muted-foreground">
                                outstanding units
                            </span>
                        </div>
                        <div className="divide-y">
                            {orders.slice(0, 5).map((o) => (
                                <div
                                    key={o.id}
                                    className="flex items-center gap-3 px-3 py-2.5 text-sm"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-medium">
                                            {o.id} · {o.supplier}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {o.warehouse}
                                        </p>
                                    </div>
                                    <span className="tabular-nums">
                                        {outstanding(o)} units
                                    </span>
                                </div>
                            ))}
                            {!orders.length && (
                                <p className="p-5 text-sm text-muted-foreground">
                                    No pending deliveries.
                                </p>
                            )}
                        </div>
                    </article>
                </section>
                <section className="rounded-xl border bg-card">
                    <header className="flex justify-between gap-2 border-b p-3">
                        <h2 className="text-sm font-semibold">
                            Recent inventory movements
                        </h2>
                        <Link href="/stock-movements" className={linkClass}>
                            View movements
                            <ArrowUpRight size={13} />
                        </Link>
                    </header>
                    {recent.length ? (
                        <div className="divide-y">
                            {recent.map((e, i) => (
                                <div
                                    key={e.reference + '-' + i}
                                    className="flex justify-between gap-3 px-3 py-2.5 text-sm"
                                >
                                    <div>
                                        <p>
                                            {e.kind} · {e.sku}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {e.warehouse} · {e.reference}
                                        </p>
                                    </div>
                                    <span className="font-medium tabular-nums">
                                        {e.quantity > 0 ? '+' : ''}
                                        {e.quantity}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex items-center justify-center gap-3 px-4 py-4">
                            <PackageOpen
                                size={24}
                                className="shrink-0 text-muted-foreground"
                            />
                            <div>
                                <p className="text-sm font-medium">
                                    No inventory movements yet
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    Posted stock transactions will appear here.
                                </p>
                            </div>
                        </div>
                    )}
                </section>
                <nav
                    aria-label="Inventory shortcuts"
                    className="grid gap-2 sm:grid-cols-3"
                >
                    {[
                        { title: 'Products', href: '/products', Icon: Package },
                        {
                            title: 'Purchase requests',
                            href: '/purchase-requests',
                            Icon: ClipboardList,
                        },
                        {
                            title: 'Receiving',
                            href: '/receiving',
                            Icon: PackageCheck,
                        },
                    ].map(({ title, href, Icon }) => (
                        <Link
                            key={href}
                            href={href}
                            className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2.5 text-sm font-medium hover:bg-accent"
                        >
                            <Icon size={17} className="text-primary" />
                            <span className="flex-1">{title}</span>
                            <ArrowUpRight size={14} />
                        </Link>
                    ))}
                </nav>
                <p className="text-xs text-muted-foreground">
                    Stock balances and movements use PostgreSQL. Receiving
                    remains a browser-session workflow.
                </p>
            </main>
        </>
    );
}
