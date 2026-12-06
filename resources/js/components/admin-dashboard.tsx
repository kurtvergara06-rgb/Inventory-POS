import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import {
    ArrowUpRight,
    Building2,
    ClipboardCheck,
    History,
    Monitor,
    ShieldAlert,
    Users,
    UserRoundPlus,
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
import KpiGrid from '@/components/kpi-grid';
import type { KpiMetric } from '@/components/kpi-grid';
import { DetailsStatus } from '@/components/details-dialog';
import { roles } from '@/lib/workspace-preview';

const colors = ['#059669', '#38bdf8', '#a78bfa', '#f59e0b'];
const linkClass =
    'inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline';
const dateLabel = (value: string) =>
    new Date(value).toLocaleString('en-PH', {
        timeZone: 'Asia/Manila',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });

export type AccountOverview = {
    verified: number;
    roles: Record<string, number>;
    pending: number;
    suspended: number;
    activeRegisters: number;
    branches: {
        id: number;
        name: string;
        code: string;
        main: boolean;
        status: 'Active' | 'Inactive';
        activeAccounts: number;
        enabledRegisters: number;
    }[];
    activityThrough: string;
    activity: { date: string; events: number }[];
    recent: {
        id: number;
        time: string;
        user: string;
        module: string;
        action: string;
        reference: string;
        status: string;
    }[];
};
export default function AdminDashboard({
    accountOverview,
}: {
    accountOverview?: AccountOverview;
}) {
    const branches = accountOverview?.branches ?? [];
    const verified = accountOverview?.verified ?? 0;
    const pending = accountOverview?.pending ?? 0,
        activeBranches = branches.filter((b) => b.status === 'Active');
    const [period, setPeriod] = useState('7');
    const metrics: KpiMetric[] = [
        {
            label: 'Verified accounts',
            value: verified,
            detail: 'Email confirmed',
            icon: Users,
            tone: 'info',
        },
        {
            label: 'Pending registrations',
            value: pending,
            detail: 'Requests awaiting review',
            icon: ClipboardCheck,
            tone: 'warning',
        },
        {
            label: 'Active branches',
            value: activeBranches.length,
            detail: 'Configured business locations',
            icon: Building2,
            tone: 'positive',
        },
        {
            label: 'Active POS registers',
            value: accountOverview?.activeRegisters ?? 0,
            detail: 'Enabled at active branches',
            icon: Monitor,
            tone: 'structure',
        },
    ];
    const distribution = roles.map((name, i) => ({
        name,
        count: accountOverview?.roles[name] ?? 0,
        color: colors[i],
    }));
    const unassigned =
        verified - distribution.reduce((total, role) => total + role.count, 0);
    const slices = [
        ...distribution,
        ...(unassigned
            ? [{ name: 'Unassigned', count: unassigned, color: '#71717a' }]
            : []),
    ];
    let cursor = 0;
    const segments = slices
        .filter((r) => r.count > 0)
        .map((r) => {
            const start = cursor;
            cursor += (r.count / Math.max(1, verified)) * 100;
            return r.color + ' ' + start + '% ' + cursor + '%';
        });
    const trend = Array.from({ length: Number(period) }, (_, i) => {
        const d = new Date(
            (accountOverview?.activityThrough ??
                new Date().toISOString().slice(0, 10)) + 'T12:00:00Z',
        );
        d.setUTCDate(d.getUTCDate() - Number(period) + 1 + i);
        const date = d.toISOString().slice(0, 10);
        return {
            date: date.slice(5),
            events: Number(
                accountOverview?.activity.find((item) => item.date === date)
                    ?.events ?? 0,
            ),
        };
    });
    const attention = [
        {
            label: 'Pending registrations',
            count: pending,
            href: '/team/pending',
            Icon: UserRoundPlus,
            style: 'text-amber-600 dark:text-amber-300',
        },
        {
            label: 'Inactive branches',
            count: branches.filter((b) => b.status === 'Inactive').length,
            href: '/branches',
            Icon: Building2,
            style: 'text-muted-foreground',
        },
        {
            label: 'Suspended accounts',
            count: accountOverview?.suspended ?? 0,
            href: '/team',
            Icon: ShieldAlert,
            style: 'text-red-600 dark:text-red-300',
        },
    ];
    const recent = accountOverview?.recent ?? [];
    return (
        <>
            <Head title="Administration overview" />
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <div className="mb-1 flex items-center gap-2">
                            <span className="text-xs font-semibold tracking-wide text-primary uppercase">
                                Administration
                            </span>
                        </div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Administration overview
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Monitor business access, branch configuration and
                            system activity.
                        </p>
                    </div>
                    <Link
                        href="/team"
                        className="inline-flex items-center gap-2 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground"
                    >
                        <Users size={16} />
                        Manage users
                        <ArrowUpRight size={15} />
                    </Link>
                </header>
                <KpiGrid metrics={metrics} />
                <section className="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
                    <article className="min-w-0 rounded-xl border bg-card p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <h2 className="text-sm font-semibold">
                                    Account activity
                                </h2>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Recorded account events over the selected
                                    period
                                </p>
                            </div>
                            <select
                                aria-label="Account activity period"
                                className="rounded-md border bg-background px-2 py-1.5 text-xs"
                                value={period}
                                onChange={(e) => setPeriod(e.target.value)}
                            >
                                <option value="7">Last 7 days</option>
                                <option value="14">Last 14 days</option>
                            </select>
                        </div>
                        <div className="mt-4 h-52">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart
                                    data={trend}
                                    margin={{
                                        top: 8,
                                        right: 10,
                                        left: 0,
                                        bottom: 0,
                                    }}
                                >
                                    <defs>
                                        <linearGradient
                                            id="adminActivityFill"
                                            x1="0"
                                            y1="0"
                                            x2="0"
                                            y2="1"
                                        >
                                            <stop
                                                offset="0%"
                                                stopColor="#059669"
                                                stopOpacity={0.24}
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
                                        dataKey="date"
                                        tick={{
                                            fill: 'var(--muted-foreground)',
                                            fontSize: 11,
                                        }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        allowDecimals={false}
                                        width={30}
                                        tick={{
                                            fill: 'var(--muted-foreground)',
                                            fontSize: 11,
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
                                    />
                                    <Area
                                        type="linear"
                                        dataKey="events"
                                        name="Account events"
                                        stroke="#059669"
                                        strokeWidth={2}
                                        fill="url(#adminActivityFill)"
                                        isAnimationActive={false}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                        <Link href="/audit-logs/accounts" className={linkClass}>
                            View account activity
                            <ArrowUpRight size={14} />
                        </Link>
                    </article>
                    <article className="rounded-xl border bg-card p-4">
                        <h2 className="text-sm font-semibold">Users by role</h2>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Verified accounts only
                        </p>
                        <div className="my-4 flex items-center gap-4">
                            <div
                                className="grid size-28 shrink-0 place-items-center rounded-full"
                                style={{
                                    background: segments.length
                                        ? 'conic-gradient(' +
                                          segments.join(',') +
                                          ')'
                                        : 'var(--muted)',
                                }}
                            >
                                <div className="grid size-[88px] place-content-center rounded-full bg-card text-center">
                                    <span className="text-2xl font-semibold tabular-nums">
                                        {verified}
                                    </span>
                                    <span className="text-[10px] text-muted-foreground">
                                        Verified accounts
                                    </span>
                                </div>
                            </div>
                            <div className="min-w-0 flex-1 space-y-3">
                                {slices.map((r) => (
                                    <div
                                        key={r.name}
                                        className="flex items-center gap-2 text-xs"
                                    >
                                        <span
                                            className="size-2 shrink-0 rounded-full"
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
                        <Link href="/team/roles" className={linkClass}>
                            View role configuration
                            <ArrowUpRight size={14} />
                        </Link>
                    </article>
                </section>
                <section className="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
                    <article className="min-w-0 overflow-hidden rounded-xl border bg-card">
                        <header className="flex items-center justify-between gap-2 border-b p-4">
                            <div>
                                <h2 className="text-sm font-semibold">
                                    Branch overview
                                </h2>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Current location and register configuration
                                </p>
                            </div>
                            <Link href="/branches" className={linkClass}>
                                View branches
                                <ArrowUpRight size={14} />
                            </Link>
                        </header>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[480px] text-left text-sm">
                                <thead className="bg-muted/30 text-xs text-muted-foreground">
                                    <tr>
                                        {[
                                            'Branch',
                                            'Active accounts',
                                            'Enabled registers',
                                            'Status',
                                        ].map((h) => (
                                            <th
                                                key={h}
                                                scope="col"
                                                className="px-4 py-3 font-medium"
                                            >
                                                {h}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {branches.map((b) => (
                                        <tr key={b.id} className="border-t">
                                            <td className="px-4 py-3 font-medium">
                                                {b.name}
                                                <p className="text-xs font-normal text-muted-foreground">
                                                    {b.code}
                                                    {b.main
                                                        ? ' · Main location'
                                                        : ''}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3 tabular-nums">
                                                {b.activeAccounts}
                                            </td>
                                            <td className="px-4 py-3 tabular-nums">
                                                {b.enabledRegisters}
                                            </td>
                                            <td className="px-4 py-3">
                                                <DetailsStatus
                                                    tone={
                                                        b.status === 'Active'
                                                            ? 'positive'
                                                            : 'neutral'
                                                    }
                                                >
                                                    {b.status}
                                                </DetailsStatus>
                                            </td>
                                        </tr>
                                    ))}
                                    {!branches.length && (
                                        <tr>
                                            <td
                                                colSpan={4}
                                                className="p-8 text-center text-muted-foreground"
                                            >
                                                No configured branches.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </article>
                    <article className="rounded-xl border bg-card p-4">
                        <h2 className="text-sm font-semibold">
                            Requires attention
                        </h2>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Access and configuration review
                        </p>
                        <div className="mt-3 divide-y">
                            {attention.map(
                                ({ label, count, href, Icon, style }) => (
                                    <Link
                                        key={label}
                                        href={href}
                                        className="flex items-center gap-3 py-3 text-sm hover:text-primary"
                                    >
                                        <span
                                            className={
                                                'grid size-9 shrink-0 place-items-center rounded-lg bg-muted ' +
                                                style
                                            }
                                        >
                                            <Icon size={17} />
                                        </span>
                                        <span className="flex-1">{label}</span>
                                        <span className="font-semibold tabular-nums">
                                            {count}
                                        </span>
                                        <ArrowUpRight
                                            size={14}
                                            className="text-muted-foreground"
                                        />
                                    </Link>
                                ),
                            )}
                        </div>
                    </article>
                </section>
                <section className="rounded-xl border bg-card">
                    <header className="flex items-center justify-between gap-2 border-b p-4">
                        <div>
                            <h2 className="text-sm font-semibold">
                                Recent system activity
                            </h2>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Recorded account and business events
                            </p>
                        </div>
                        <Link href="/audit-logs" className={linkClass}>
                            View audit logs
                            <ArrowUpRight size={14} />
                        </Link>
                    </header>
                    <div className="divide-y">
                        {recent.map((e) => (
                            <div
                                key={e.id}
                                className="flex flex-wrap items-center gap-3 px-4 py-3"
                            >
                                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-muted text-primary">
                                    <History size={17} />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-medium">
                                        {e.action} · {e.reference}
                                    </p>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        {e.user} · {e.module}
                                    </p>
                                </div>
                                <DetailsStatus
                                    tone={
                                        e.status === 'Failed'
                                            ? 'danger'
                                            : 'positive'
                                    }
                                >
                                    {e.status}
                                </DetailsStatus>
                                <span className="text-xs text-muted-foreground">
                                    {dateLabel(e.time)}
                                </span>
                            </div>
                        ))}
                    </div>
                </section>
                <p className="text-xs text-muted-foreground">
                    Account, branch, register and activity totals use database
                    records.
                </p>
            </main>
        </>
    );
}
