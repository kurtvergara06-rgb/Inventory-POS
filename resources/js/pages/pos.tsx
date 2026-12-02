import { Head } from '@inertiajs/react';
import { Barcode, Coffee, Cookie, CreditCard, Minus, Package, Plus, ShoppingCart, Trash2, Wallet, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type Product = { sku: string; name: string; category: string; price: number; stock: number; warehouse: string };
const products: Product[] = [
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

const categories = ['All products', 'Beverages', 'Snacks', 'Household'];

export default function Pos() {
    const scanner = useRef<HTMLInputElement>(null);
    const [query,setQuery] = useState('');
    const [category,setCategory] = useState('All products');
    const [cart,setCart] = useState<Record<string,number>>({});
    const [payment,setPayment] = useState(false);
    const [method,setMethod] = useState('Cash');
    const [cash,setCash] = useState('');
    const [notice,setNotice] = useState('');
    const [clear,setClear] = useState(false);
    const lines = products.filter(p=>cart[p.sku]>0);
    const count = lines.reduce((sum,p)=>sum+cart[p.sku],0);
    const total = lines.reduce((sum,p)=>sum+Math.round(p.price*100)*cart[p.sku],0)/100;
    const visible = products.filter(p=>(category==='All products'||category===p.category)&&(p.name+' '+p.sku).toLowerCase().includes(query.trim().toLowerCase()));
    function add(p:Product) {
        setCart(old=>({...old,[p.sku]:Math.min((old[p.sku]||0)+1,p.stock)}));
    }
    function decrease(p:Product) {
        setCart(old=>({...old,[p.sku]:Math.max((old[p.sku]||0)-1,0)}));
    }
    useEffect(()=>{
        const handler=(e:KeyboardEvent)=>{
            if(e.key==='F2'&&!payment&&!clear){e.preventDefault();scanner.current?.focus();}
        };
        window.addEventListener('keydown',handler);
        return ()=>window.removeEventListener('keydown',handler);
    },[payment,clear]);
    return (
        <>
            <Head title="Point of Sale"/>
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div><div className="mb-1 flex items-center gap-2"><span className="text-xs font-semibold tracking-wide text-primary uppercase">Commerce / Checkout</span><span className="rounded border border-amber-500/40 px-1.5 py-0.5 text-[10px] text-amber-700 dark:text-amber-300">Demo mode</span></div><h1 className="text-2xl font-semibold tracking-tight">Point of sale</h1><p className="mt-1 text-sm text-muted-foreground">Explore the cashier workflow with sample products.</p></div>
                    <span className="rounded-md border bg-card px-3 py-2 text-xs text-muted-foreground">Preview register · 01</span>
                </header>
                <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_370px]">
                    <section className="min-w-0 space-y-3">
                        <form onSubmit={e=>{e.preventDefault();const p=products.find(item=>item.sku.toLowerCase()===query.trim().toLowerCase());if(p&&p.stock>(cart[p.sku]||0)){add(p);setQuery('');setNotice(p.name+' added to preview cart');}else{setNotice('No available matching demo SKU.');}}} className="flex items-center gap-3 rounded-lg border bg-card p-3 focus-within:ring-2 focus-within:ring-ring"><Barcode size={22} className="text-primary"/><input ref={scanner} value={query} onChange={e=>{setQuery(e.target.value);setNotice('')}} aria-label="Search product or enter sample SKU" placeholder="Search products or enter SKU..." className="min-w-0 flex-1 bg-transparent text-sm outline-none"/>{query&&<button type="button" aria-label="Clear search" onClick={()=>setQuery('')}><X size={16}/></button>}<kbd className="rounded border px-2 py-1 text-xs text-muted-foreground">F2</kbd></form>
                        <div className="flex flex-wrap gap-2">{categories.map(c=><button key={c} aria-pressed={category===c} onClick={()=>setCategory(c)} className={'rounded-md border px-3 py-2 text-xs font-medium '+(category===c?'border-primary bg-primary/10 text-primary':'bg-card text-muted-foreground hover:text-foreground')}>{c}</button>)}</div>
                        <div className="flex items-center justify-between text-xs text-muted-foreground"><span>{visible.length} products</span><span>Sample SKU: SKU-001</span></div>
                        <p role="status" className="text-xs text-primary">{notice}</p>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
                            {visible.map(p=>{const available=p.stock-(cart[p.sku]||0);const Icon=p.category==='Beverages'?Coffee:p.category==='Snacks'?Cookie:Package;return <button key={p.sku} disabled={available<=0} onClick={()=>add(p)} className="group flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-3 text-left transition-colors hover:border-primary disabled:opacity-50"><div className="relative grid h-20 place-items-center rounded-md bg-muted/60 text-primary"><Icon size={32} strokeWidth={1.4}/><span className="absolute right-2 top-2 rounded bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground">{available} left</span></div><div className="flex-1"><p className="text-[10px] text-muted-foreground">{p.sku}</p><p className="mt-1 text-sm font-medium">{p.name}</p></div><div className="flex items-center justify-between gap-2"><span className="font-semibold tabular-nums">{currency.format(p.price)}</span><span className="rounded-md bg-primary/10 p-1.5 text-primary"><Plus size={16}/></span></div></button>})}
                            {!visible.length&&<div className="col-span-full rounded-lg border bg-card py-16 text-center text-sm text-muted-foreground">No matching products.</div>}
                        </div>
                    </section>
                    <aside className="flex min-h-[500px] flex-col rounded-lg border bg-card xl:sticky xl:top-4">
                        <div className="flex items-center justify-between border-b p-4"><div><h2 className="font-semibold">Current sale</h2><p className="mt-1 text-xs text-muted-foreground">Walk-in customer · {count} items</p></div><button disabled={!count} aria-label="Clear cart" onClick={()=>setClear(true)} className="rounded-md border p-2 text-muted-foreground hover:text-destructive disabled:opacity-30"><Trash2 size={16}/></button></div>
                        <div className="max-h-[380px] min-h-48 flex-1 overflow-y-auto px-4">
                            {!count&&<div className="flex min-h-48 flex-col items-center justify-center gap-2 text-center text-muted-foreground"><ShoppingCart size={30}/><p className="text-sm font-medium">Your cart is empty</p><p className="text-xs">Select a product to get started.</p></div>}
                            {lines.map(p=><div key={p.sku} className="space-y-2 border-b py-3"><div className="flex justify-between gap-2"><span className="text-sm font-medium">{p.name}</span><span className="whitespace-nowrap text-sm font-semibold tabular-nums">{currency.format(p.price*cart[p.sku])}</span></div><div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">{currency.format(p.price)} each</span><div className="flex items-center gap-2"><button aria-label={'Decrease '+p.name} onClick={()=>decrease(p)} className="grid size-8 place-items-center rounded border hover:bg-accent"><Minus size={14}/></button><span className="min-w-5 text-center text-sm tabular-nums">{cart[p.sku]}</span><button aria-label={'Increase '+p.name} disabled={cart[p.sku]>=p.stock} onClick={()=>add(p)} className="grid size-8 place-items-center rounded border hover:bg-accent disabled:opacity-30"><Plus size={14}/></button><button aria-label={'Remove '+p.name} onClick={()=>setCart(old=>({...old,[p.sku]:0}))} className="grid size-8 place-items-center rounded text-muted-foreground hover:text-destructive"><X size={15}/></button></div></div></div>)}
                        </div>
                        <div className="space-y-3 border-t p-4 text-sm"><div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{currency.format(total)}</span></div><div className="flex justify-between text-muted-foreground"><span>Tax / discounts</span><span>Not configured</span></div><div className="flex items-center justify-between border-t pt-3"><span className="font-semibold">Preview total</span><span className="text-2xl font-semibold tabular-nums">{currency.format(total)}</span></div><button disabled={!count} onClick={()=>{setCash('');setMethod('Cash');setPayment(true)}} className="flex w-full items-center justify-center gap-2 rounded-md bg-primary py-3 font-semibold text-primary-foreground disabled:opacity-40"><Wallet size={18}/>Preview payment</button><p className="text-center text-[11px] text-muted-foreground">No real payment or stock movement.</p></div>
                    </aside>
                </div>
                <p className="text-xs text-muted-foreground">Demo data only. Cart and catalog changes are not saved to PostgreSQL.</p>
            </main>
            <Dialog open={clear} onOpenChange={setClear}><DialogContent><DialogHeader><DialogTitle>Clear preview cart?</DialogTitle><DialogDescription>Remove all items from this temporary cart.</DialogDescription></DialogHeader><div className="flex justify-end gap-2"><button onClick={()=>setClear(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button><button onClick={()=>{setCart({});setClear(false)}} className="rounded-md bg-destructive px-4 py-2 text-sm text-white">Clear cart</button></div></DialogContent></Dialog>
            <Dialog open={payment} onOpenChange={setPayment}><DialogContent><DialogHeader><DialogTitle>Payment preview</DialogTitle><DialogDescription>Practice the payment interface. No transaction will be processed.</DialogDescription></DialogHeader><div className="space-y-4"><div className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Amount due</p><p className="mt-1 text-3xl font-semibold tabular-nums">{currency.format(total)}</p></div><div className="grid grid-cols-2 gap-2">{[{label:'Cash',Icon:Wallet},{label:'Card',Icon:CreditCard}].map(({label,Icon})=><button key={label} aria-pressed={method===label} onClick={()=>setMethod(label)} className={'flex items-center justify-center gap-2 rounded-md border p-3 text-sm '+(method===label?'border-primary text-primary':'text-muted-foreground')}><Icon size={18}/>{label}</button>)}</div>{method==='Cash'?<><label className="grid gap-2 text-sm">Sample cash received<input type="number" min="0" step="0.01" value={cash} onChange={e=>setCash(e.target.value)} className="rounded-md border bg-background p-3"/></label><div className="flex justify-between text-sm"><span>{Number(cash)>=total?'Change':'Remaining'}</span><strong>{currency.format(Math.abs(Number(cash)-total))}</strong></div></>:<p className="rounded-md border p-3 text-sm text-muted-foreground">Card terminal integration is not configured.</p>}<button onClick={()=>setPayment(false)} className="w-full rounded-md bg-primary py-3 text-sm font-semibold text-primary-foreground">Return to cart</button></div></DialogContent></Dialog>
        </>
    );
}
Pos.layout = { breadcrumbs: [{ title: 'Point of Sale', href: '/pos' }] };
