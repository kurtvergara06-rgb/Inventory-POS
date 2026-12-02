import ProductPhoto from '@/components/product-photo';
import KpiGrid from '@/components/kpi-grid';
import InventoryTabs from '@/components/inventory-tabs';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Boxes, ChevronLeft, ChevronRight, Download, Eye, Package, Plus, Search, TriangleAlert, PackageX } from 'lucide-react';
import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type Product = { sku: string; name: string; category: string; price: number; stock: number; warehouse: string };
const initial: Product[] = [
    {sku:'SKU-001',name:'Premium Arabica Coffee',category:'Beverages',price:285,stock:84,warehouse:'Main warehouse'},
    {sku:'SKU-002',name:'Whole Milk 1L',category:'Beverages',price:95,stock:36,warehouse:'Main warehouse'},
    {sku:'SKU-003',name:'Classic Oat Biscuits',category:'Snacks',price:65,stock:120,warehouse:'Main warehouse'},
    {sku:'SKU-004',name:'Dark Chocolate 80g',category:'Snacks',price:125,stock:8,warehouse:'Retail stockroom'},
    {sku:'SKU-005',name:'Liquid Hand Soap 500ml',category:'Household',price:149,stock:42,warehouse:'Retail stockroom'},
    {sku:'SKU-006',name:'Paper Towels 2-pack',category:'Household',price:110,stock:0,warehouse:'Main warehouse'},
    {sku:'SKU-007',name:'Mineral Water 500ml',category:'Beverages',price:25,stock:156,warehouse:'Main warehouse'},
    {sku:'SKU-008',name:'Roasted Cashews 100g',category:'Snacks',price:155,stock:6,warehouse:'Retail stockroom'},
    {sku:'SKU-009',name:'Dishwashing Liquid 750ml',category:'Household',price:89,stock:25,warehouse:'Main warehouse'},
    {sku:'SKU-010',name:'Green Tea 20 bags',category:'Beverages',price:135,stock:48,warehouse:'Retail stockroom'},
];
const currency = new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'});
const status = (p: Product) => p.stock === 0 ? 'Out of stock' : p.stock <= 10 ? 'Low stock' : 'In stock';
const control = 'h-9 rounded-md border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring';
export default function CommerceCatalog({ inventory = false }: { inventory?: boolean }) {
    const [records,setRecords] = useState(initial);
    const [search,setSearch] = useState('');
    const [category,setCategory] = useState('All categories');
    const [availability,setAvailability] = useState('All statuses');
    const [page,setPage] = useState(1);
    const [selected,setSelected] = useState<Product|null>(null);
    const [adding,setAdding] = useState(false);
    const [name,setName] = useState('');
    const [price,setPrice] = useState('');
    const [newCategory,setNewCategory] = useState('Beverages');
    const [quantity,setQuantity] = useState('');
    const title = inventory ? 'Stock Management' : 'Products';
    const categories = [...new Set(records.map(p=>p.category))];
    const filtered = records.filter(p=>(p.name+' '+p.sku+' '+p.warehouse).toLowerCase().includes(search.toLowerCase()) && (category==='All categories'||p.category===category) && (availability==='All statuses'||status(p)===availability));
    const pageSize=8;
    const pages=Math.max(1,Math.ceil(filtered.length/pageSize));
    const current=Math.min(page,pages);
    const visible=filtered.slice((current-1)*pageSize,current*pageSize);
    function exportPreview() {
        const csv = ['SKU,Product,Category,Price,Stock,Warehouse,Status',...filtered.map(p=>[p.sku,p.name,p.category,p.price,p.stock,p.warehouse,status(p)].map(v=>'"'+String(v).replace(/"/g,'""').replace(/^[=+@-]/,"'$&")+'"').join(','))].join('\n');
        const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
        const link=document.createElement('a');link.href=url;link.download='demo-catalog.csv';link.click();URL.revokeObjectURL(url);
    }
    return (
        <>
            <Head title={title}/>
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div><div className="mb-1 flex items-center gap-2"><span className="text-xs font-semibold tracking-wide text-primary uppercase">Inventory</span><span className="rounded border border-amber-500/40 px-1.5 py-0.5 text-[10px] text-amber-700 dark:text-amber-300">Demo data</span></div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1><p className="mt-1 text-sm text-muted-foreground">{inventory?'Monitor stock levels across your locations.':'Manage products, pricing and availability.'}</p></div>
                    {inventory&&<Link href="/dashboard" className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm hover:bg-accent"><ArrowLeft size={16}/>Dashboard</Link>}
                    {!inventory&&<button onClick={()=>{setName('');setPrice('');setAdding(true)}} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"><Plus size={16}/>Add product</button>}
                </header>
                <InventoryTabs path={inventory?'/inventory':'/products'}/>
                <KpiGrid metrics={[
                    {label:'Total products',value:records.length,detail:'All catalog SKUs',icon:Package},
                    {label:inventory?'Units in stock':'Healthy stock',value:inventory?records.reduce((n,p)=>n+p.stock,0):records.filter(p=>p.stock>10).length,detail:inventory?'Across sample locations':'Products above 10 units',icon:Boxes,tone:'positive'},
                    {label:'Low stock',value:records.filter(p=>p.stock>0&&p.stock<=10).length,detail:'1–10 units remaining',icon:TriangleAlert,tone:'warning'},
                    {label:'Out of stock',value:records.filter(p=>p.stock===0).length,detail:'No units available',icon:PackageX,tone:'danger'},
                ]}/>
                <section className="overflow-hidden rounded-lg border bg-card">
                    <div className="flex flex-wrap items-center gap-2 border-b p-3">
                        <label className="flex h-9 min-w-[180px] flex-1 items-center gap-2 rounded-md border bg-background px-3 focus-within:ring-2 focus-within:ring-ring"><Search size={16} className="shrink-0 text-muted-foreground"/><input aria-label="Search products" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}} placeholder="Search products or SKU..." className="w-full bg-transparent text-sm outline-none"/></label>
                        <select aria-label="Category" value={category} onChange={e=>{setCategory(e.target.value);setPage(1)}} className={control}>{['All categories',...categories].map(c=><option key={c}>{c}</option>)}</select>
                        <select aria-label="Stock status" value={availability} onChange={e=>{setAvailability(e.target.value);setPage(1)}} className={control}>{['All statuses','In stock','Low stock','Out of stock'].map(s=><option key={s}>{s}</option>)}</select>
                        <button onClick={exportPreview} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-accent"><Download size={15}/>Export</button>
                    </div>
                    <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-muted/40 text-xs text-muted-foreground"><tr>{['Product','SKU',inventory?'Warehouse':'Category',inventory?'Available':'Price','Status','Action'].map(c=><th key={c} scope="col" className="px-4 py-3 font-medium">{c}</th>)}</tr></thead><tbody>
                        {visible.map(p=><tr key={p.sku} className="border-t transition-colors hover:bg-muted/25"><td className="px-4 py-3"><div className="flex items-center gap-3"><ProductPhoto sku={p.sku} name={p.name} className="size-10 border"/><div><p className="font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{inventory?p.category:'Sample catalog'}</p></div></div></td><td className="px-4 py-3 font-mono text-xs text-muted-foreground">{p.sku}</td><td className="px-4 py-3">{inventory?p.warehouse:p.category}</td><td className="px-4 py-3 font-medium tabular-nums">{inventory?p.stock:currency.format(p.price)}</td><td className="px-4 py-3"><span className={'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-xs '+(p.stock===0?'bg-red-500/10 text-red-700 dark:text-red-300':p.stock<=10?'bg-amber-500/10 text-amber-700 dark:text-amber-300':'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300')}><span className="size-1.5 rounded-full bg-current"/>{status(p)}</span></td><td className="px-4 py-3"><button aria-label={'View '+p.name} onClick={()=>{setSelected(p);setQuantity(String(p.stock))}} className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground"><Eye size={16}/></button></td></tr>)}
                        {!visible.length&&<tr><td colSpan={6} className="py-16 text-center text-muted-foreground">No products match your filters.</td></tr>}
                    </tbody></table></div>
                    <footer className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-xs text-muted-foreground"><span>Showing {filtered.length?(current-1)*pageSize+1:0}–{Math.min(current*pageSize,filtered.length)} of {filtered.length} products</span><div className="flex items-center gap-2"><button aria-label="Previous page" disabled={current===1} onClick={()=>setPage(current-1)} className="rounded border p-1.5 disabled:opacity-30"><ChevronLeft size={15}/></button><span>Page {current} of {pages}</span><button aria-label="Next page" disabled={current===pages} onClick={()=>setPage(current+1)} className="rounded border p-1.5 disabled:opacity-30"><ChevronRight size={15}/></button></div></footer>
                </section>
                <p className="text-xs text-muted-foreground">UI preview only. Changes are temporary and reset when the page reloads. No business database records are created.</p>
            </main>
            <Dialog open={selected!==null} onOpenChange={open=>{if(!open)setSelected(null)}}><DialogContent><DialogHeader><DialogTitle>{selected?.name}</DialogTitle><DialogDescription>Sample product details — preview only.</DialogDescription></DialogHeader>{selected&&<div className="space-y-3 text-sm"><ProductPhoto key={selected.sku} sku={selected.sku} name={selected.name} className="h-36 w-full"/><dl className="grid grid-cols-2 gap-3">{[['SKU',selected.sku],['Category',selected.category],['Price',currency.format(selected.price)],['Warehouse',selected.warehouse],['Available',String(selected.stock)],['Status',status(selected)]].map(([label,value])=><div key={label} className="rounded-md border p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 font-medium">{value}</dd></div>)}</dl>{inventory&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();const n=Number(quantity);if(!Number.isSafeInteger(n)||n<0)return;setRecords(old=>old.map(p=>p.sku===selected.sku?{...p,stock:n}:p));setSelected(null)}}><label className="grid gap-1">Preview stock adjustment<input required type="number" min="0" step="1" value={quantity} onChange={e=>setQuantity(e.target.value)} className={control}/></label><button className="w-full rounded-md bg-primary py-2 text-primary-foreground">Apply preview adjustment</button></form>}</div>}</DialogContent></Dialog>
            <Dialog open={adding} onOpenChange={setAdding}><DialogContent><DialogHeader><DialogTitle>Add sample product</DialogTitle><DialogDescription>Try the form without saving anything to the database.</DialogDescription></DialogHeader><form className="space-y-4 text-sm" onSubmit={e=>{e.preventDefault();if(!name.trim()||!Number.isFinite(Number(price))||Number(price)<0)return;setRecords(old=>[...old,{sku:'DEMO-'+String(old.length+1).padStart(3,'0'),name:name.trim(),category:newCategory,price:Number(price),stock:0,warehouse:'Main warehouse'}]);setSearch('');setCategory('All categories');setAvailability('All statuses');setPage(Math.ceil((records.length+1)/pageSize));setAdding(false)}}><label className="grid gap-1">Product name<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)} className={control}/></label><label className="grid gap-1">Category<select value={newCategory} onChange={e=>setNewCategory(e.target.value)} className={control}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label className="grid gap-1">Price (PHP)<input required type="number" min="0" step="0.01" value={price} onChange={e=>setPrice(e.target.value)} className={control}/></label><button className="w-full rounded-md bg-primary py-2 font-medium text-primary-foreground">Add to preview</button></form></DialogContent></Dialog>
        </>
    );
}
