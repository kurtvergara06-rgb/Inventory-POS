import {
    profitTotals,
    profitMetricState,
    costAmount,
} from '@/lib/financial-reporting';
import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import {
    ArrowLeft,
    Boxes,
    Download,
    Printer,
    Receipt,
    Wallet,
    TriangleAlert,
    PackageX,
    TrendingUp,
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
import { Button } from '@/components/ui/button';
import KpiGrid from '@/components/kpi-grid';
import type { KpiMetric } from '@/components/kpi-grid';
import TableToolbar from '@/components/table-toolbar';
import { money, sum, reportDate, salesTotals } from '@/lib/connected-reports';
import { useInventoryWorkspace } from '@/hooks/use-inventory-workspace';
import { useWorkspacePreview } from '@/lib/workspace-preview';
export default function Reports({
    path = '/sales-reports',
}: {
    path?: string;
}) {
    const { role, canAccess } = useWorkspacePreview();
    return canAccess(path) ? (
        <Workspace key={path + role} path={path} />
    ) : (
        <main className="p-6">
            <Link href="/dashboard">Dashboard</Link>
        </main>
    );
}
function Workspace({ path }: { path: string }) {
    const { reportData } = useInventoryWorkspace();
    const [data] = useState(reportData),
        today = reportDate(new Date().toISOString()),
        month = today.slice(0, 7) + '-01';
    const defaults = {
        start: month,
        end: today,
        branch: 'All branches',
        category: 'All categories',
    };
    const [filters, setFilters] = useState(defaults),
        [sort, setSort] = useState('newest');
    const inventory = path === '/inventory-reports',
        profit = path === '/profit-reports',
        title = inventory
            ? 'Inventory Reports'
            : profit
              ? 'Profit Reports'
              : 'Sales Reports';
    const { start, end, branch, category } = filters,
        invalid = !inventory && (!start || !end || start > end);
    const t = salesTotals(data, start, end, branch),
        stock = data.stock.filter(
            (p) =>
                (branch === 'All branches' || p.branch === branch) &&
                (category === 'All categories' || p.category === category),
        );
    const unknown = stock.filter(
            (p) => p.unknownCostUnits > 0 || p.valuationCents === null,
        ),
        knownValue = sum(stock, (p) => p.valuationCents ?? 0);
    const financials = profitTotals(data.costEvents, start, end, branch);
    const profitState = profitMetricState(
        financials,
        t.sales.length + t.refunds.length,
        t.net,
    );
    const { costAvailable } = profitState;
    const low = stock.filter(
            (p) => p.stock > 0 && p.stock <= (p.reorderLevel ?? 10),
        ).length,
        empty = stock.filter((p) => p.stock === 0).length;
    const metrics: KpiMetric[] = inventory
        ? [
              {
                  label: 'Units on hand',
                  value: sum(stock, (p) => p.stock),
                  detail: 'Current connected warehouse balances',
                  icon: Boxes,
                  tone: 'info',
              },
              {
                  label: 'Low stock',
                  value: low,
                  detail: 'At configured reorder level',
                  icon: TriangleAlert,
                  tone: 'warning',
              },
              {
                  label: 'Out of stock',
                  value: empty,
                  detail: 'Warehouse SKU balances at zero',
                  icon: PackageX,
                  tone: 'danger',
              },
              {
                  label: 'Known batch value',
                  value: Number.isSafeInteger(knownValue)
                      ? money(knownValue)
                      : 'Unavailable',
                  detail:
                      unknown.length +
                      ' rows have incomplete cost; not full valuation',
                  icon: Wallet,
                  tone: 'structure',
              },
          ]
        : profit
          ? [
                {
                    label: 'Net sales',
                    value: money(t.net),
                    detail: 'Sales less completed refunds',
                    icon: Wallet,
                    tone: 'info',
                },
                {
                    label: 'Cost of goods sold',
                    value: costAvailable
                        ? money(financials.cost!)
                        : 'Unavailable',
                    detail: profitState.costDetail,
                    icon: Boxes,
                    tone: costAvailable ? 'structure' : 'neutral',
                },
                {
                    label: 'Gross profit',
                    value: costAvailable
                        ? money(financials.profit!)
                        : 'Unavailable',
                    detail: profitState.profitDetail,
                    icon: TrendingUp,
                    tone: !costAvailable
                        ? 'neutral'
                        : financials.profit! < 0
                          ? 'danger'
                          : 'positive',
                },
                {
                    label: 'Gross margin',
                    value: profitState.marginValue,
                    detail: profitState.marginDetail,
                    icon: Receipt,
                    tone:
                        costAvailable && financials.margin !== null
                            ? 'info'
                            : 'neutral',
                },
            ]
          : [
                {
                    label: 'Sales before refunds',
                    value: money(t.gross),
                    detail: 'Completed checkout receipts',
                    icon: Wallet,
                    tone: 'positive',
                },
                {
                    label: 'Completed refunds',
                    value: money(t.refund),
                    detail: 'By refund completion date',
                    icon: Receipt,
                    tone: 'warning',
                },
                {
                    label: 'Net sales',
                    value: money(t.net),
                    detail: 'Sales less refunds in period',
                    icon: TrendingUp,
                    tone: t.net < 0 ? 'danger' : 'positive',
                },
                {
                    label: 'Transactions',
                    value: t.sales.length,
                    detail: 'One per completed sale',
                    icon: Receipt,
                    tone: 'info',
                },
            ];
    const days = [
        ...new Set([
            ...t.sales.map((s) => reportDate(s.date!)),
            ...t.refunds.map((r) => reportDate(r.completedAt!)),
        ]),
    ]
        .sort()
        .map((date) => ({
            date,
            net:
                (sum(
                    t.sales.filter((s) => reportDate(s.date!) === date),
                    (s) => s.totalCents,
                ) -
                    sum(
                        t.refunds.filter(
                            (r) => reportDate(r.completedAt!) === date,
                        ),
                        (r) => r.totalCents,
                    )) /
                100,
        }));
    const headers = inventory
        ? [
              'SKU',
              'Product',
              'Warehouse',
              'Branch',
              'Units',
              'Average batch unit cost',
              'Known batch value',
              'Status',
          ]
        : profit
          ? [
                'Date',
                'Reference',
                'Branch',
                'Type',
                'Net revenue (PHP)',
                'COGS (PHP)',
                'Gross profit (PHP)',
            ]
          : ['Date', 'Reference', 'Branch', 'Type', 'Payment', 'Amount (PHP)'];
    const rows: (string | number)[][] = inventory
        ? stock.map((p) => [
              p.sku,
              p.name,
              p.warehouse,
              p.branch,
              p.stock,
              p.costCents === null
                  ? 'Unavailable'
                  : (p.costCents / 100).toFixed(2),
              p.valuationCents === null
                  ? 'Unavailable'
                  : (p.valuationCents / 100).toFixed(2),
              p.stock === 0
                  ? 'Out of stock'
                  : p.stock <= (p.reorderLevel ?? 10)
                    ? 'Low stock'
                    : 'In stock',
          ])
        : profit
          ? financials.rows.map((r) => [
                reportDate(r.date),
                r.reference,
                r.branch,
                r.type,
                (r.revenueCents / 100).toFixed(2),
                r.costCents === null
                    ? 'Unavailable'
                    : costAmount(r.costMicros!),
                r.costCents === null || !r.revenueReliable
                    ? 'Unavailable'
                    : costAmount(
                          (
                              BigInt(r.revenueCents) * 100n -
                              BigInt(r.costMicros!)
                          ).toString(),
                      ),
            ])
          : [
                ...t.sales.map((s) => [
                    reportDate(s.date!),
                    s.id,
                    s.branch ?? 'Unassigned',
                    'Sale',
                    s.method,
                    (s.totalCents / 100).toFixed(2),
                ]),
                ...t.refunds.map((r) => [
                    reportDate(r.completedAt!),
                    r.id,
                    r.branchName,
                    'Refund',
                    r.method,
                    (-r.totalCents / 100).toFixed(2),
                ]),
            ];
    rows.sort((a, b) =>
        sort === 'oldest'
            ? String(a[0]).localeCompare(String(b[0]))
            : sort === 'name'
              ? String(a[1]).localeCompare(String(b[1]))
              : String(b[0]).localeCompare(String(a[0])),
    );
    function exportCsv() {
        const csv = [
            ['Workspace report', title],
            ['Period', inventory ? 'Current balances' : start + ' to ' + end],
            ['Branch', branch],
            ...metrics.map((m) => [m.label, m.value, m.detail]),
            headers,
            ...rows,
        ]
            .map((r) =>
                r
                    .map(
                        (v) =>
                            '"' +
                            String(v)
                                .replace(/"/g, '""')
                                .replace(/^[=+@-]/, "'$&") +
                            '"',
                    )
                    .join(','),
            )
            .join('\r\n');
        const url = URL.createObjectURL(
            new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }),
        );
        const a = document.createElement('a');
        a.href = url;
        a.download = '' + title.toLowerCase().replaceAll(' ', '-') + '.csv';
        a.click();
        URL.revokeObjectURL(url);
    }
    function printReport() {
        const w = window.open('', '_blank');
        if (!w) return;
        const doc = w.document;
        doc.title = title + '';
        const style = doc.createElement('style');
        style.textContent =
            'body{font:12px Arial;margin:24px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:7px;text-align:left}';
        doc.head.append(style);
        const h = doc.createElement('h1');
        h.textContent = title + '';
        doc.body.append(h);
        for (const m of metrics) {
            const p = doc.createElement('p');
            p.textContent = m.label + ': ' + m.value + ' — ' + m.detail;
            doc.body.append(p);
        }
        const table = doc.createElement('table');
        const hr = table.createTHead().insertRow();
        for (const label of headers) {
            const th = doc.createElement('th');
            th.textContent = label;
            hr.append(th);
        }
        const body = table.createTBody();
        for (const r of rows) {
            const tr = body.insertRow();
            for (const v of r) tr.insertCell().textContent = String(v);
        }
        doc.body.append(table);
        w.focus();
        w.print();
    }
    return (
        <main className="mx-auto max-w-[1600px] space-y-4 p-4 md:p-6">
            <Head title={title} />
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="text-xs font-semibold text-primary uppercase">
                        Analytics
                    </p>
                    <h1 className="text-2xl font-semibold">{title}</h1>
                    <p className="text-sm text-muted-foreground">
                        {inventory
                            ? 'Current warehouse stock, not a historical snapshot.'
                            : profit
                              ? 'Historical batch allocations; unknown costs stay unavailable. Sellable refunds reverse original COGS; non-sellable refunds retain it. Operating expenses are excluded.'
                              : 'Recorded checkout and refund activity.'}
                    </p>
                </div>
                <Button variant="outline" asChild>
                    <Link href="/dashboard">
                        <ArrowLeft size={16} />
                        Dashboard
                    </Link>
                </Button>
            </header>
            <section className="rounded-lg border bg-card p-3">
                <TableToolbar
                    showSearch={false}
                    search=""
                    onSearch={() => {}}
                    fields={[
                        ...(!inventory
                            ? [
                                  {
                                      name: 'start',
                                      label: 'From date',
                                      type: 'date' as const,
                                  },
                                  {
                                      name: 'end',
                                      label: 'To date',
                                      type: 'date' as const,
                                  },
                              ]
                            : []),
                        {
                            name: 'branch',
                            label: 'Branch',
                            type: 'select',
                            options: [
                                'All branches',
                                ...new Set([
                                    ...data.branches.map((b) => b.name),
                                    ...data.stock.map((p) => p.branch),
                                    ...data.sales.map(
                                        (s) => s.branch ?? 'Unassigned',
                                    ),
                                    ...data.refunds.map((r) => r.branchName),
                                ]),
                            ].map((value) => ({ value, label: value })),
                        },
                        ...(inventory
                            ? [
                                  {
                                      name: 'category',
                                      label: 'Category',
                                      type: 'select' as const,
                                      options: [
                                          'All categories',
                                          ...new Set(
                                              data.stock.map((p) => p.category),
                                          ),
                                      ].map((value) => ({
                                          value,
                                          label: value,
                                      })),
                                  },
                              ]
                            : []),
                    ]}
                    filters={filters}
                    defaults={defaults}
                    onFilter={(v) => setFilters({ ...defaults, ...v })}
                    validate={(v) =>
                        !inventory && (!v.start || !v.end || v.start > v.end)
                            ? 'Choose a valid date range.'
                            : ''
                    }
                    sort={sort}
                    defaultSort="newest"
                    onSort={setSort}
                    sortOptions={[
                        {
                            value: 'newest',
                            label: inventory
                                ? 'SKU descending'
                                : 'Newest first',
                        },
                        {
                            value: 'oldest',
                            label: inventory ? 'SKU ascending' : 'Oldest first',
                        },
                        { value: 'name', label: 'Name or reference' },
                    ]}
                    actions={
                        <>
                            <Button
                                variant="outline"
                                disabled={invalid}
                                onClick={printReport}
                            >
                                <Printer size={15} />
                                Print
                            </Button>
                            <Button
                                variant="outline"
                                disabled={invalid}
                                onClick={exportCsv}
                            >
                                <Download size={15} />
                                Export CSV
                            </Button>
                        </>
                    }
                />
            </section>
            {invalid ? (
                <p role="alert" className="text-destructive">
                    Choose a valid date range.
                </p>
            ) : (
                <>
                    <KpiGrid metrics={metrics} />
                    {!inventory && !profit && (
                        <section className="rounded-lg border bg-card p-4">
                            <h2 className="text-sm font-semibold">
                                Daily net sales
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Refunds reduce revenue on the completion date.
                            </p>
                            {days.length ? (
                                <div className="h-56">
                                    <ResponsiveContainer
                                        width="100%"
                                        height="100%"
                                    >
                                        <AreaChart data={days}>
                                            <CartesianGrid
                                                strokeDasharray="3 3"
                                                vertical={false}
                                            />
                                            <XAxis dataKey="date" />
                                            <YAxis />
                                            <Tooltip />
                                            <Area
                                                dataKey="net"
                                                name="Net sales (PHP)"
                                                stroke="#059669"
                                                fill="#059669"
                                                fillOpacity={0.12}
                                            />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <p className="py-10 text-center text-sm text-muted-foreground">
                                    No recorded activity in this period.
                                </p>
                            )}
                        </section>
                    )}
                    {inventory && (
                        <section className="rounded-lg border bg-card p-4">
                            <h2 className="text-sm font-semibold">
                                Recorded stock activity
                            </h2>
                            <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                {[
                                    ...new Set(data.events.map((e) => e.kind)),
                                ].map((kind) => {
                                    const events = data.events.filter(
                                        (e) =>
                                            e.kind === kind &&
                                            stock.some(
                                                (p) =>
                                                    p.sku === e.sku &&
                                                    p.warehouse === e.warehouse,
                                            ),
                                    );
                                    return (
                                        <div
                                            key={kind}
                                            className="flex justify-between rounded border p-2 text-sm"
                                        >
                                            <span>{kind}</span>
                                            <span>
                                                {sum(events, (e) => e.quantity)}{' '}
                                                units
                                            </span>
                                        </div>
                                    );
                                })}
                                {!data.events.length && (
                                    <p className="text-sm text-muted-foreground">
                                        No posted stock movements yet.
                                    </p>
                                )}
                            </div>
                        </section>
                    )}
                    <section className="overflow-hidden rounded-lg border bg-card">
                        <div className="max-h-[480px] overflow-auto">
                            <table className="w-full min-w-[740px] text-left text-sm">
                                <thead className="sticky top-0 bg-muted text-xs">
                                    <tr>
                                        {headers.map((h) => (
                                            <th key={h} className="p-3">
                                                {h}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((r, i) => (
                                        <tr key={i} className="border-t">
                                            {r.map((v, j) => (
                                                <td
                                                    key={j}
                                                    className="p-3 tabular-nums"
                                                >
                                                    {v}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                    {!rows.length && (
                                        <tr>
                                            <td
                                                colSpan={headers.length}
                                                className="py-12 text-center text-muted-foreground"
                                            >
                                                No matching recorded activity.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <footer className="border-t p-3 text-xs text-muted-foreground">
                            {rows.length} records
                        </footer>
                    </section>
                </>
            )}
            <p className="text-xs text-muted-foreground">
                {inventory
                    ? 'Inventory quantities use PostgreSQL. Historical costs and valuation remain unavailable.'
                    : 'Sales and profit reports still use browser-session transaction records.'}
            </p>
        </main>
    );
}
