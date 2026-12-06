import { previewData } from '@/lib/module-demo-data';
import { DetailsStatus } from '@/components/details-dialog';
import { adminSection } from '@/lib/admin-navigation';
import { useWorkspacePreview } from '@/lib/workspace-preview';
import KpiGrid from '@/components/kpi-grid';
import type { KpiMetric } from '@/components/kpi-grid';
import StockTools, { stockTools } from '@/components/stock-tools';
import InventoryTabs from '@/components/inventory-tabs';
import { inventorySection } from '@/lib/inventory-navigation';
import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    ClipboardList,
    BarChart3,
    Activity,
    Layers,
    CircleAlert,
} from 'lucide-react';

const columns: Record<string, string[]> = {
    '/team/roles': ['Role', 'Description', 'Assigned users', 'Status'],
    '/team/permissions': ['Role', 'Module', 'Action', 'Access'],
    '/branches/registers': ['Register', 'Branch', 'Assigned cashier', 'Status'],
    '/audit-logs/accounts': ['Time', 'User', 'Action', 'Status'],
    '/audit-logs/records': ['Time', 'User', 'Record', 'Action'],
    '/business-settings': ['Setting', 'Description', 'Value', 'Status'],
    '/business-settings/business': [
        'Setting',
        'Description',
        'Value',
        'Status',
    ],
    '/business-settings/tax': ['Tax rule', 'Rate', 'Scope', 'Status'],
    '/business-settings/payments': [
        'Payment method',
        'Provider',
        'Configuration',
        'Status',
    ],
    '/business-settings/receipt': ['Setting', 'Description', 'Value', 'Status'],
    '/products/units': ['Unit', 'Abbreviation', 'Description', 'Status'],
    '/products/brands': ['Brand', 'Description', 'Products', 'Status'],
    '/inventory/expiration': [
        'Batch',
        'Product',
        'Expiry date',
        'Quantity',
        'Status',
    ],
    '/stock-movements/in': [
        'Reference',
        'Product',
        'Quantity',
        'Warehouse',
        'Status',
    ],
    '/stock-movements/out': [
        'Reference',
        'Product',
        'Quantity',
        'Warehouse',
        'Status',
    ],
    '/stock-movements/transfers': [
        'Reference',
        'Product',
        'Quantity',
        'Source',
        'Destination',
        'Status',
    ],
    '/stock-movements/adjustments': [
        'Reference',
        'Product',
        'Previous stock',
        'Adjusted stock',
        'Reason',
        'Status',
    ],
    '/warehouses/stock': ['Warehouse', 'Product', 'SKU', 'Available', 'Status'],
    '/sales': ['Reference', 'Customer', 'Payment', 'Amount', 'Status'],
    '/returns': ['Reference', 'Original sale', 'Reason', 'Amount', 'Status'],
    '/customers': ['Customer', 'Type', 'Contact', 'Pricing', 'Status'],
    '/categories': ['Category', 'Unit', 'Products', 'Status'],
    '/stock-movements': [
        'Reference',
        'Movement',
        'Product',
        'Quantity',
        'Location',
        'Status',
    ],
    '/warehouses': ['Warehouse', 'Branch', 'Location', 'Status'],
    '/stock-count': [
        'Reference',
        'Warehouse',
        'Count date',
        'Variance',
        'Status',
    ],
    '/batches': ['Batch', 'Product', 'Expiry date', 'Available', 'Status'],
    '/purchase-orders': [
        'PO number',
        'Supplier',
        'Order date',
        'Amount',
        'Status',
    ],
    '/receiving': [
        'Receipt',
        'Purchase order',
        'Warehouse',
        'Quantity',
        'Status',
    ],
    '/suppliers': ['Supplier', 'Contact', 'Payment terms', 'Status'],
    '/sales-reports': ['Period', 'Transactions', 'Revenue', 'Status'],
    '/inventory-reports': ['Location', 'Products', 'Units', 'Status'],
    '/profit-reports': ['Period', 'Revenue', 'Cost', 'Gross profit'],
    '/branches': ['Branch', 'Location', 'Registers', 'Status'],
    '/team': ['Name', 'Role', 'Branch', 'Status'],
    '/audit-logs': ['Time', 'User', 'Action', 'Module', 'Status'],
};

const plannedMetrics: Record<string, string[]> = {
    '/team/roles': [
        'Default roles',
        'Custom roles',
        'Assigned users',
        'Active roles',
    ],
    '/team/permissions': [
        'Permission groups',
        'Modules',
        'Roles',
        'Configured permissions',
    ],
    '/branches/registers': [
        'Registers',
        'Active registers',
        'Assigned registers',
        'Inactive registers',
    ],
    '/audit-logs/accounts': [
        'Account events',
        'Sign-ins',
        'Access changes',
        'Account updates',
    ],
    '/audit-logs/records': [
        'Record events',
        'Created records',
        'Updated records',
        'Deleted records',
    ],
    '/business-settings': [
        'Settings groups',
        'Configured',
        'Pending configuration',
        'Defaults',
    ],
    '/business-settings/business': [
        'Business settings',
        'Configured',
        'Pending configuration',
        'Defaults',
    ],
    '/business-settings/tax': [
        'Tax rules',
        'Active rules',
        'Exemptions',
        'Pending configuration',
    ],
    '/business-settings/payments': [
        'Payment methods',
        'Enabled methods',
        'Provider connections',
        'Pending configuration',
    ],
    '/business-settings/receipt': [
        'Receipt settings',
        'Configured',
        'Templates',
        'Pending configuration',
    ],
    '/sales': [
        'Total transactions',
        'Sales revenue',
        'Completed sales',
        'Voided sales',
    ],
    '/returns': [
        'Total requests',
        'Pending approval',
        'Approved returns',
        'Refund amount',
    ],
    '/customers': [
        'Total customers',
        'Retail customers',
        'Wholesale accounts',
        'Active accounts',
    ],
    '/categories': [
        'Total categories',
        'Active categories',
        'Assigned products',
        'Unassigned products',
    ],
    '/products/units': [
        'Total units',
        'Active units',
        'Base units',
        'Conversion units',
    ],
    '/products/brands': [
        'Total brands',
        'Active brands',
        'Assigned products',
        'Unbranded products',
    ],
    '/stock-count': [
        'Total counts',
        'In progress',
        'Completed counts',
        'Discrepancies',
    ],
    '/batches': [
        'Total batches',
        'Active batches',
        'Expiring soon',
        'Expired batches',
    ],
    '/inventory/expiration': [
        'Tracked batches',
        'Expiring soon',
        'Expired batches',
        'Units at risk',
    ],
    '/stock-movements': [
        'Total movements',
        'Inbound units',
        'Outbound units',
        'Pending movements',
    ],
    '/stock-movements/in': [
        'Inbound records',
        'Received units',
        'Pending receipts',
        'Completed receipts',
    ],
    '/stock-movements/out': [
        'Outbound records',
        'Released units',
        'Pending releases',
        'Completed releases',
    ],
    '/stock-movements/transfers': [
        'Total transfers',
        'Pending transfers',
        'In transit',
        'Completed transfers',
    ],
    '/stock-movements/adjustments': [
        'Total adjustments',
        'Pending approval',
        'Positive adjustments',
        'Negative adjustments',
    ],
    '/warehouses': [
        'Total locations',
        'Active locations',
        'Stored products',
        'Units on hand',
    ],
    '/warehouses/stock': [
        'Stock locations',
        'Distinct SKUs',
        'Available units',
        'Low stock',
    ],
    '/purchase-orders': [
        'Total orders',
        'Pending approval',
        'Open orders',
        'Order value',
    ],
    '/receiving': [
        'Total receipts',
        'Pending receipts',
        'Received units',
        'Completed receipts',
    ],
    '/suppliers': [
        'Total suppliers',
        'Active suppliers',
        'Open purchase orders',
        'Outstanding balance',
    ],
    '/sales-reports': [
        'Sales revenue',
        'Transactions',
        'Average sale',
        'Refunds',
    ],
    '/inventory-reports': [
        'Total SKUs',
        'Units on hand',
        'Low stock',
        'Stock value',
    ],
    '/profit-reports': [
        'Revenue',
        'Cost of goods',
        'Gross profit',
        'Gross margin',
    ],
    '/branches': [
        'Total branches',
        'Active branches',
        'Registers',
        'Assigned users',
    ],
    '/team': [
        'Total users',
        'Active users',
        'Inactive users',
        'Assigned roles',
    ],
    '/audit-logs': [
        'Total events',
        "Today's events",
        'Account changes',
        'Record changes',
    ],
};
function plannedTone(label: string): NonNullable<KpiMetric['tone']> {
    if (
        /expired|deleted|voided|rejected|exceptions|discrepancies|negative adjustments/i.test(
            label,
        )
    )
        return 'danger';
    if (
        /pending|expiring|low stock|unassigned|unbranded|at risk|refund|outstanding|in transit|in progress/i.test(
            label,
        )
    )
        return 'warning';
    if (
        /active|completed|approved|received|available|positive adjustments|enabled/i.test(
            label,
        ) &&
        !/inactive/i.test(label)
    )
        return 'positive';
    if (
        /assigned|distinct|base units|conversion|roles|margin|value|cost|outbound|inactive/i.test(
            label,
        )
    )
        return 'structure';
    return 'info';
}
const metricIcons = [BarChart3, Activity, Layers, CircleAlert];

export default function ModulePreview({
    title,
    path,
}: {
    title: string;
    path: string;
}) {
    const { role, canAccess } = useWorkspacePreview();
    if (!canAccess(path))
        return (
            <main className="p-6">
                <Head title={title} />
                <p className="text-sm text-muted-foreground">
                    Your assigned role does not have access to this module.
                </p>
                <Link href="/dashboard" className="text-primary">
                    Dashboard
                </Link>
            </main>
        );
    const admin = role === 'Administrator' ? adminSection(path) : undefined;
    const section = inventorySection(path) ?? admin;
    const stockTool = stockTools.find((t) => t.href === path);
    const pageTitle =
        stockTool?.label ??
        (admin
            ? (admin.tabs.find((tab) => tab.href === path)?.label ?? title)
            : (section?.title ?? title));
    const settings = path.startsWith('/business-settings');
    const fields = columns[path] ?? ['Reference', 'Status'];
    const demo = previewData[path];
    const values = demo?.metrics(demo.rows);
    return (
        <>
            <Head title={pageTitle} />
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <div className="mb-1 flex items-center gap-2">
                            <span className="text-xs font-semibold tracking-wide text-primary uppercase">
                                Module planning
                            </span>
                            <span className="rounded border border-amber-500/40 px-1.5 py-0.5 text-[10px] text-amber-700 dark:text-amber-300">
                                {demo ? 'Workspace records' : 'UI preview'}
                            </span>
                        </div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {pageTitle}
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {demo
                                ? role === 'Cashier' &&
                                  ['/sales', '/returns', '/customers'].includes(
                                      path,
                                  )
                                    ? 'Records will appear when this workspace is connected.'
                                    : 'Operational actions are unavailable in this workspace.'
                                : 'Proposed workspace. Detailed workflows and business logic are not implemented yet.'}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {stockTool && <StockTools path={path} />}
                        <Link
                            href={stockTool ? '/inventory' : '/dashboard'}
                            className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm"
                        >
                            <ArrowLeft size={16} />
                            {stockTool ? 'Stock overview' : 'Dashboard'}
                        </Link>
                    </div>
                </header>
                {inventorySection(path) && !stockTool && (
                    <InventoryTabs path={path} />
                )}

                {path.startsWith('/business-settings') && (
                    <Link
                        href="/settings/profile"
                        className="inline-flex rounded-md border bg-card px-3 py-2 text-sm hover:bg-accent"
                    >
                        Personal account settings
                    </Link>
                )}
                {!settings && (
                    <KpiGrid
                        metrics={(
                            plannedMetrics[path] ?? [
                                'Total records',
                                'Active records',
                                'Pending records',
                                'Exceptions',
                            ]
                        ).map((label, index) => ({
                            label,
                            value: values?.[index] ?? '—',
                            detail: demo
                                ? values?.[index] === '—'
                                    ? 'Unavailable'
                                    : 'Workspace records'
                                : 'Awaiting data integration',
                            icon: metricIcons[index],
                            tone: plannedTone(label),
                            accent: true,
                        }))}
                    />
                )}
                <section className="overflow-hidden rounded-lg border bg-card">
                    <div className="overflow-x-auto">
                        <table
                            aria-label={pageTitle + ' planned records'}
                            className="w-full min-w-[520px] text-left text-sm"
                        >
                            <thead className="bg-muted/40 text-xs text-muted-foreground">
                                <tr>
                                    {fields.map((field) => (
                                        <th
                                            key={field}
                                            scope="col"
                                            className="px-4 py-3 font-medium"
                                        >
                                            {field}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {demo ? (
                                    demo.rows.map((row, i) => (
                                        <tr
                                            key={i}
                                            className="border-t transition-colors hover:bg-muted/25"
                                        >
                                            {row.map((cell, j) => (
                                                <td
                                                    key={j}
                                                    className="px-4 py-3"
                                                >
                                                    {fields[j] === 'Status' ? (
                                                        <DetailsStatus
                                                            tone={
                                                                /^(Completed|Active|Approved)$/.test(
                                                                    String(
                                                                        cell,
                                                                    ),
                                                                )
                                                                    ? 'positive'
                                                                    : /Pending|In progress|Partially/.test(
                                                                            String(
                                                                                cell,
                                                                            ),
                                                                        )
                                                                      ? 'warning'
                                                                      : /Rejected|Voided/.test(
                                                                              String(
                                                                                  cell,
                                                                              ),
                                                                          )
                                                                        ? 'danger'
                                                                        : 'neutral'
                                                            }
                                                        >
                                                            {cell}
                                                        </DetailsStatus>
                                                    ) : typeof cell ===
                                                          'number' &&
                                                      fields[j] === 'Amount' ? (
                                                        new Intl.NumberFormat(
                                                            'en-PH',
                                                            {
                                                                style: 'currency',
                                                                currency: 'PHP',
                                                            },
                                                        ).format(cell)
                                                    ) : (
                                                        cell
                                                    )}
                                                </td>
                                            ))}
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={fields.length}>
                                            <div className="flex min-h-48 flex-col items-center justify-center gap-2 text-center text-muted-foreground">
                                                <ClipboardList size={28} />
                                                <p className="font-medium text-foreground">
                                                    Module design pending
                                                </p>
                                                <p className="text-xs">
                                                    No records are stored or
                                                    simulated on this screen.
                                                </p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    {demo && (
                        <footer className="border-t px-4 py-3 text-xs text-muted-foreground">
                            Showing {demo.rows.length} records · Read-only
                        </footer>
                    )}
                </section>
            </main>
        </>
    );
}
