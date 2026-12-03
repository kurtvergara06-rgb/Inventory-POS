import { AttributeManager, attributeLabels, attributeIcons } from '@/components/catalog-attributes';
import type { AttributeKind, Attributes } from '@/components/catalog-attributes';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import TableToolbar from '@/components/table-toolbar';
import { demoCatalog } from '@/lib/demo-catalog';
import ProductForm from '@/components/product-form';
import type { Product } from '@/lib/catalog-product';
import { stockStatus as status } from '@/lib/catalog-product';
import ProductPhoto from '@/components/product-photo';
import { loadWarehouses } from '@/lib/warehouse-demo';
import KpiGrid from '@/components/kpi-grid';
import StockTools from '@/components/stock-tools';
import { Head } from '@inertiajs/react';
import { Boxes, ChevronLeft, ChevronRight, Download, Eye, Pencil, Package, Plus, TriangleAlert, PackageX, Settings2, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';


const currency = new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'});
export default function CommerceCatalog({ inventory = false }: { inventory?: boolean }) {
    const [records,setRecords] = useState(demoCatalog);
    const [attributes,setAttributes]=useState<Attributes>(()=>({category:[...new Set(demoCatalog.map(p=>p.category))],unit:[...new Set(['Piece','Pack','Box','Case','Kilogram','Liter',...demoCatalog.map(p=>p.unit||'Piece')])],brand:[...new Set(demoCatalog.flatMap(p=>p.brand?[p.brand]:[]))]}));
    const [managing,setManaging]=useState<AttributeKind|null>(()=>{const value=typeof window==='undefined'?null:new URLSearchParams(window.location.search).get('catalog');return value==='category'||value==='unit'||value==='brand'?value:null;});
    const [brand,setBrand]=useState('All brands');
    const [unit,setUnit]=useState('All units');
    const [warehouse,setWarehouse]=useState(()=>{if(!inventory||typeof window==='undefined')return 'All warehouses';const value=new URLSearchParams(window.location.search).get('warehouse');return value&&[...demoCatalog.map(p=>p.warehouse),...loadWarehouses().map(w=>w.name)].includes(value)?value:'All warehouses';});
    const [batchTracking,setBatchTracking]=useState('All products');
    const [expiryTracking,setExpiryTracking]=useState('All products');
    function saveAttribute(kind:AttributeKind,name:string,previous?:string){
        setAttributes(old=>({...old,[kind]:previous?old[kind].map(v=>v===previous?name:v):[...old[kind],name]}));
        if(previous){setRecords(old=>old.map(p=>(kind==='unit'?(p.unit||'Piece'):p[kind])===previous?{...p,[kind]:name}:p));
        if(kind==='category'&&category===previous)setCategory(name);
        if(kind==='brand'&&brand===previous)setBrand(name);
        if(kind==='unit'&&unit===previous)setUnit(name);}
    }
    const [search,setSearch] = useState('');
    const [category,setCategory] = useState('All categories');
    const [availability,setAvailability] = useState('All statuses');

 const [sort,setSort]=useState('default');
    const [page,setPage] = useState(1);
    const [selected,setSelected] = useState<Product|null>(null);
    const [adding,setAdding] = useState(false);
    const [editing,setEditing] = useState<Product|null>(null);
    const [quantity,setQuantity] = useState('');
    const title = inventory ? 'Stock Management' : 'Products';
    const categories = attributes.category;
    const warehouses = [...new Set([...records.map(p=>p.warehouse),...loadWarehouses().map(w=>w.name)])];
    const trackingMatches=(filter:string,value:boolean|undefined)=>filter==='All products'||(filter==='Tracked'?value===true:!value);
    const filtered = records.filter(p=>(p.name+' '+p.sku+' '+p.warehouse+' '+(p.barcode??'')).toLowerCase().includes(search.toLowerCase()) && (category==='All categories'||p.category===category) && (brand==='All brands'||(brand==='Unbranded'?!p.brand:p.brand===brand)) && (unit==='All units'||(p.unit||'Piece')===unit) && (availability==='All statuses'||status(p)===availability) && (!inventory||((warehouse==='All warehouses'||p.warehouse===warehouse)&&trackingMatches(batchTracking,p.batchTracking)&&trackingMatches(expiryTracking,p.expirationTracking)))).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):sort==='reverse'?b.name.localeCompare(a.name):sort==='high'?(inventory?b.stock-a.stock:b.price-a.price):sort==='low'?(inventory?a.stock-b.stock:a.price-b.price):0);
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
                    {inventory&&<StockTools/>}
                    {!inventory&&<div className="flex flex-wrap gap-2"><DropdownMenu><DropdownMenuTrigger asChild><button className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm hover:bg-accent"><Settings2 size={16}/>Catalog settings<ChevronDown size={14}/></button></DropdownMenuTrigger><DropdownMenuContent align="end">{(Object.keys(attributeLabels) as AttributeKind[]).map(kind=>{const Icon=attributeIcons[kind];return <DropdownMenuItem key={kind} onSelect={()=>setManaging(kind)}><Icon size={16}/>{attributeLabels[kind]}</DropdownMenuItem>})}</DropdownMenuContent></DropdownMenu><button onClick={()=>{setEditing(null);setAdding(true)}} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"><Plus size={16}/>Add product</button></div>}
                </header>
                
                <KpiGrid metrics={[
                    {label:'Total products',value:records.length,detail:'All catalog SKUs',icon:Package,tone:'info',accent:true},
                    {label:inventory?'Units in stock':'Healthy stock',value:inventory?records.reduce((n,p)=>n+p.stock,0):records.filter(p=>status(p)==='In stock').length,detail:inventory?'Across sample locations':'Products above reorder level',icon:Boxes,tone:'positive'},
                    {label:'Low stock',value:records.filter(p=>status(p)==='Low stock').length,detail:'At or below reorder level',icon:TriangleAlert,tone:'warning',accent:true},
                    {label:'Out of stock',value:records.filter(p=>p.stock===0).length,detail:'No units available',icon:PackageX,tone:'danger',accent:true},
                ]}/>
                <section className="rounded-lg border bg-card">
                    <div className="border-b p-3"><TableToolbar search={search} onSearch={v=>{setSearch(v);setPage(1)}} searchPlaceholder="Search products or SKU..." fields={[...(inventory?[{name:'warehouse',label:'Warehouse',type:'select' as const,options:['All warehouses',...warehouses].map(v=>({value:v,label:v}))},{name:'batchTracking',label:'Batch tracking',type:'select' as const,options:['All products','Tracked','Not tracked'].map(v=>({value:v,label:v}))},{name:'expiryTracking',label:'Expiration tracking',type:'select' as const,options:['All products','Tracked','Not tracked'].map(v=>({value:v,label:v}))}]:[]),{name:'category',label:'Category',type:'select',options:['All categories',...categories].map(v=>({value:v,label:v}))},...(!inventory?[{name:'brand',label:'Brand',type:'select' as const,options:['All brands','Unbranded',...attributes.brand].map(v=>({value:v,label:v}))},{name:'unit',label:'Unit',type:'select' as const,options:['All units',...attributes.unit].map(v=>({value:v,label:v}))}]:[]),{name:'status',label:'Stock status',type:'select',options:['All statuses','In stock','Low stock','Out of stock'].map(v=>({value:v,label:v}))}]} filters={{category,status:availability,...(inventory?{warehouse,batchTracking,expiryTracking}:{brand,unit})}} defaults={{category:'All categories',status:'All statuses',...(inventory?{warehouse:'All warehouses',batchTracking:'All products',expiryTracking:'All products'}:{brand:'All brands',unit:'All units'})}} onFilter={v=>{setCategory(v.category);setAvailability(v.status);setBrand(v.brand??'All brands');setUnit(v.unit??'All units');setWarehouse(v.warehouse??'All warehouses');setBatchTracking(v.batchTracking??'All products');setExpiryTracking(v.expiryTracking??'All products');setPage(1)}} sort={sort} defaultSort="default" onSort={v=>{setSort(v);setPage(1)}} sortOptions={[{value:'default',label:'Default order'},{value:'name',label:'Name (A–Z)'},{value:'reverse',label:'Name (Z–A)'},{value:'high',label:inventory?'Highest stock':'Highest price'},{value:'low',label:inventory?'Lowest stock':'Lowest price'}]} actions={<button onClick={exportPreview} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-accent"><Download size={15}/>Export</button>}/></div>
                    <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-muted/40 text-xs text-muted-foreground"><tr>{['Product','SKU',inventory?'Warehouse':'Category',inventory?'Available':'Price','Status','Action'].map(c=><th key={c} scope="col" className="px-4 py-3 font-medium">{c}</th>)}</tr></thead><tbody>
                        {visible.map(p=><tr key={p.sku} className="border-t transition-colors hover:bg-muted/25"><td className="px-4 py-3"><div className="flex items-center gap-3"><ProductPhoto sku={p.sku} name={p.name} photo={p.photo} className="size-10 border"/><div><p className="font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{inventory?p.category:(p.active===false?'Inactive product':'Sample catalog')}</p></div></div></td><td className="px-4 py-3 font-mono text-xs text-muted-foreground">{p.sku}</td><td className="px-4 py-3">{inventory?p.warehouse:p.category}</td><td className="px-4 py-3 font-medium tabular-nums">{inventory?p.stock:currency.format(p.price)}</td><td className="px-4 py-3"><span className={'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-xs '+(p.stock===0?'bg-red-500/10 text-red-700 dark:text-red-300':status(p)==='Low stock'?'bg-amber-500/10 text-amber-700 dark:text-amber-300':'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300')}><span className="size-1.5 rounded-full bg-current"/>{status(p)}</span></td><td className="px-4 py-3"><button aria-label={'View '+p.name} onClick={()=>{setSelected(p);setQuantity(String(p.stock))}} className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground"><Eye size={16}/></button>{!inventory&&<button aria-label={'Edit '+p.name} onClick={()=>{setEditing(p);setAdding(true)}} className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground"><Pencil size={16}/></button>}</td></tr>)}
                        {!visible.length&&<tr><td colSpan={6} className="py-16 text-center text-muted-foreground">No products match your filters.</td></tr>}
                    </tbody></table></div>
                    <footer className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-xs text-muted-foreground"><span>Showing {filtered.length?(current-1)*pageSize+1:0}–{Math.min(current*pageSize,filtered.length)} of {filtered.length} products</span><div className="flex items-center gap-2"><button aria-label="Previous page" disabled={current===1} onClick={()=>setPage(current-1)} className="rounded border p-1.5 disabled:opacity-30"><ChevronLeft size={15}/></button><span>Page {current} of {pages}</span><button aria-label="Next page" disabled={current===pages} onClick={()=>setPage(current+1)} className="rounded border p-1.5 disabled:opacity-30"><ChevronRight size={15}/></button></div></footer>
                </section>
                <p className="text-xs text-muted-foreground">UI preview only. Changes are temporary and reset when the page reloads. No business database records are created.</p>
            </main>
            <Dialog open={selected!==null} onOpenChange={open=>{if(!open)setSelected(null)}}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{selected?.name}</DialogTitle><DialogDescription>Sample product details — preview only.</DialogDescription></DialogHeader>{selected&&<div className="space-y-3 text-sm"><ProductPhoto key={selected.sku} sku={selected.sku} name={selected.name} photo={selected.photo} className="h-36 w-full"/><dl className="grid grid-cols-2 gap-3">{[['SKU',selected.sku],['Category',selected.category],['Price',currency.format(selected.price)],['Warehouse',selected.warehouse],['Available',String(selected.stock)],['Status',status(selected)],['Product status',selected.active===false?'Inactive':'Active'],['Barcode',selected.barcode||'—'],['Brand',selected.brand||'—'],['Unit',selected.unit||'Piece'],['Reorder level',String(selected.reorderLevel??10)],['Wholesale price',selected.wholesalePrice===undefined?'—':currency.format(selected.wholesalePrice)],['Minimum wholesale quantity',String(selected.wholesaleMinimum??'—')],['Cost',selected.cost===undefined?'—':currency.format(selected.cost)],['Preferred supplier',selected.supplier||'—'],['Batch tracking',selected.batchTracking?'Yes':'No'],['Expiration tracking',selected.expirationTracking?'Yes':'No'],['Description',selected.description||'—']].map(([label,value])=><div key={label} className="rounded-md border p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 font-medium">{value}</dd></div>)}</dl>{inventory&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();const n=Number(quantity);if(!Number.isSafeInteger(n)||n<0)return;setRecords(old=>old.map(p=>p.sku===selected.sku?{...p,stock:n}:p));setSelected(null)}}><label className="grid gap-1">Preview stock adjustment<input required type="number" min="0" step="1" value={quantity} onChange={e=>setQuantity(e.target.value)} className="h-9 w-full rounded-md border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"/></label><button className="w-full rounded-md bg-primary py-2 text-primary-foreground">Apply preview adjustment</button></form>}</div>}</DialogContent></Dialog>
            {managing&&<AttributeManager key={managing} kind={managing} values={attributes[managing]} onClose={()=>setManaging(null)} onSave={(name,previous)=>saveAttribute(managing,name,previous)}/>}
            {adding&&<ProductForm product={editing??undefined} records={records} categories={categories} attributes={attributes} onCreateAttribute={(kind,name)=>saveAttribute(kind,name)} onCancel={()=>{setAdding(false);setEditing(null)}} onSave={product=>{setRecords(old=>editing?old.map(p=>p===editing?product:p):[...old,product]);setSearch('');setCategory('All categories');setAvailability('All statuses');setBrand('All brands');setUnit('All units');if(!editing)setPage(Math.ceil((records.length+1)/pageSize));setAdding(false);setEditing(null)}}/>}
        </>
    );
}
