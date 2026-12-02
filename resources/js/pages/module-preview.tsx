import InventoryTabs from '@/components/inventory-tabs';
import { inventorySection } from '@/lib/inventory-navigation';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ClipboardList } from 'lucide-react';

const columns: Record<string, string[]> = {
    '/products/units': ["Unit","Abbreviation","Description","Status"],
    '/products/brands': ["Brand","Description","Products","Status"],
    '/inventory/expiration': ["Batch","Product","Expiry date","Quantity","Status"],
    '/stock-movements/in': ["Reference","Product","Quantity","Warehouse","Status"],
    '/stock-movements/out': ["Reference","Product","Quantity","Warehouse","Status"],
    '/stock-movements/transfers': ["Reference","Product","Quantity","Source","Destination","Status"],
    '/stock-movements/adjustments': ["Reference","Product","Previous stock","Adjusted stock","Reason","Status"],
    '/warehouses/stock': ["Warehouse","Product","SKU","Available","Status"],
    "/sales": [
        "Reference",
        "Customer",
        "Payment",
        "Amount",
        "Status"
    ],
    "/returns": [
        "Reference",
        "Original sale",
        "Reason",
        "Amount",
        "Status"
    ],
    "/customers": [
        "Customer",
        "Type",
        "Contact",
        "Pricing",
        "Status"
    ],
    "/categories": [
        "Category",
        "Unit",
        "Products",
        "Status"
    ],
    "/stock-movements": [
        "Reference",
        "Movement",
        "Product",
        "Quantity",
        "Location",
        "Status"
    ],
    "/warehouses": [
        "Warehouse",
        "Branch",
        "Location",
        "Status"
    ],
    "/stock-count": [
        "Reference",
        "Warehouse",
        "Count date",
        "Variance",
        "Status"
    ],
    "/batches": [
        "Batch",
        "Product",
        "Expiry date",
        "Available",
        "Status"
    ],
    "/purchase-orders": [
        "PO number",
        "Supplier",
        "Order date",
        "Amount",
        "Status"
    ],
    "/receiving": [
        "Receipt",
        "Purchase order",
        "Warehouse",
        "Quantity",
        "Status"
    ],
    "/suppliers": [
        "Supplier",
        "Contact",
        "Payment terms",
        "Status"
    ],
    "/sales-reports": [
        "Period",
        "Transactions",
        "Revenue",
        "Status"
    ],
    "/inventory-reports": [
        "Location",
        "Products",
        "Units",
        "Status"
    ],
    "/profit-reports": [
        "Period",
        "Revenue",
        "Cost",
        "Gross profit"
    ],
    "/branches": [
        "Branch",
        "Location",
        "Registers",
        "Status"
    ],
    "/team": [
        "Name",
        "Role",
        "Branch",
        "Status"
    ],
    "/audit-logs": [
        "Time",
        "User",
        "Action",
        "Module",
        "Status"
    ]
};

export default function ModulePreview({ title, path }: { title: string; path: string }) {
    const section=inventorySection(path);
    const fields = columns[path] ?? ['Reference', 'Status'];
    return (
        <>
            <Head title={section?.title ?? title} />
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div><p className="mb-1 text-xs font-semibold tracking-wide text-primary uppercase">Module planning · UI preview</p><h1 className="text-2xl font-semibold tracking-tight">{section?.title ?? title}</h1><p className="mt-1 text-sm text-muted-foreground">Proposed workspace. Detailed workflows and business logic are not implemented yet.</p></div>
                    <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm"><ArrowLeft size={16}/>Dashboard</Link>
                </header>
                {section && <InventoryTabs path={path}/>}
                <section className="overflow-hidden rounded-lg border bg-card">
                    <div className="border-b p-4 text-sm font-medium">{section ? section.tabs.find(tab=>tab.href===path)?.label : 'Planned records'}</div>
                    <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead className="bg-muted/40 text-xs text-muted-foreground"><tr>{fields.map(field=><th key={field} scope="col" className="px-4 py-3 font-medium">{field}</th>)}</tr></thead><tbody><tr><td colSpan={fields.length}><div className="flex min-h-48 flex-col items-center justify-center gap-2 text-center text-muted-foreground"><ClipboardList size={28}/><p className="font-medium text-foreground">Module design pending</p><p className="text-xs">No records are stored or simulated on this screen.</p></div></td></tr></tbody></table></div>
                </section>
            </main>
        </>
    );
}
