import { Head } from '@inertiajs/react';
import { Package, Search } from 'lucide-react';

export default function CommerceCatalog({ inventory = false }: { inventory?: boolean }) {
    const title = inventory ? 'Inventory' : 'Products';
    const columns = inventory ? ['SKU', 'Product', 'Warehouse', 'Available', 'Status'] : ['SKU', 'Product', 'Category', 'Price', 'Status'];
    return (
        <>
            <Head title={title} />
            <main className="mx-auto w-full max-w-[1600px] space-y-5 p-4 md:p-8">
                <header><p className="text-xs font-semibold tracking-widest text-primary uppercase">Commerce / Catalog</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">{title}</h1><p className="mt-1 text-sm text-muted-foreground">{inventory ? 'Monitor stock across locations.' : 'Organize your product catalog.'}</p></header>
                <div className="rounded-lg border border-dashed bg-card p-3 text-sm text-muted-foreground">Preview only — catalog and stock records are not connected.</div>
                <section className="overflow-hidden rounded-xl border bg-card">
                    <div className="flex flex-wrap items-center gap-3 border-b p-4"><label className="flex min-w-0 flex-1 items-center gap-2 rounded-md border px-3 py-2"><Search size={16} className="text-muted-foreground"/><input aria-label="Search catalog" disabled placeholder="Search unavailable until catalog is connected" className="w-full bg-transparent text-sm outline-none"/></label><button disabled className="rounded-md border px-3 py-2 text-sm opacity-50"> {inventory ? 'Adjust stock' : 'Add product'} </button></div>
                    <div className="overflow-x-auto"><table className="w-full min-w-[580px] text-left text-sm"><thead className="bg-muted/50 text-muted-foreground"><tr>{columns.map(column => <th key={column} scope="col" className="px-4 py-3 font-medium">{column}</th>)}</tr></thead><tbody><tr><td colSpan={columns.length}><div className="flex min-h-64 flex-col items-center justify-center gap-3 text-center"><Package size={32} className="text-muted-foreground"/><p className="font-medium">No connected records</p><p className="text-sm text-muted-foreground">Catalog integration is planned for a later phase.</p></div></td></tr></tbody></table></div>
                </section>
            </main>
        </>
    );
}
