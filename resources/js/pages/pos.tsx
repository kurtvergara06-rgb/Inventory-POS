import { checkoutPaymentDefaults } from '@/lib/checkout-payment-defaults';
import CashierShift from '@/components/cashier-shift';
import type { ShiftSelection } from '@/components/cashier-shift';
import { checkoutShift, loadBranches } from '@/lib/branch-demo';
import { allocateDiscount, cashTenderCents, paymentReferenceError, recordSale, saleMoney } from '@/lib/sales-demo';
import type { Sale } from '@/lib/sales-demo';
import { loadCustomers, customerSnapshot, walkIn } from '@/lib/customers-demo';
import DetailsDialog from '@/components/details-dialog';
import ConfirmationDialog from '@/components/confirmation-dialog';
import { Head, Link } from '@inertiajs/react';
import { Barcode, CreditCard, Minus, Plus, Receipt, Search, UserRound, Trash2, Wallet, X, Maximize, Minimize } from 'lucide-react';
import { loadCheckoutCatalog } from '@/lib/demo-catalog';
import { sellingWarehouse } from '@/lib/warehouse-demo';
import ProductPhoto from '@/components/product-photo';
import { previewIncludes, useWorkspacePreview } from '@/lib/workspace-preview';
import { useCashierFocus } from '@/lib/cashier-focus';
import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

import type { Product } from '@/lib/catalog-product';
const currency = new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'});



export default function Pos() {
    const {role}=useWorkspacePreview();
    return previewIncludes(role,'/pos')?<Checkout/>:<main className="p-6"><Head title="Point of Sale"/><p className="text-sm text-muted-foreground">Select Cashier to access checkout.</p><Link href="/dashboard" className="text-primary">Dashboard</Link></main>;
}
function Checkout() {
    const [shift,setShift]=useState<ShiftSelection|null>(null);
    const [products,setProducts]=useState<Product[]>([]);
    function changeShift(selection: ShiftSelection | null) {
        if (!selection) {
            setShift(null);
            setProducts([]);
            setQuery('');
            return;
        }
        const { branch, register, session } = checkoutShift(loadBranches(), selection.sessionId, selection.cashierId);
        const warehouse = sellingWarehouse(branch.id, session.sellingWarehouseId ?? register.sellingWarehouseId);
        setProducts(warehouse ? loadCheckoutCatalog(new Set([warehouse.name])) : []);
        setShift(selection);
        setNotice(warehouse ? '' : 'The shift has no active selling warehouse. Close it and ask an Administrator to configure the register.');
    }
    const {focused,setFocused}=useCashierFocus();
    const scanner = useRef<HTMLInputElement>(null);
    const [query,setQuery] = useState('');
    const [lookup,setLookup]=useState(false);
    const [lookupQuery,setLookupQuery]=useState('');
    const lookupInput=useRef<HTMLInputElement>(null);
    const [cart,setCart] = useState<Record<string,number>>({});
    const [payment,setPayment] = useState(false);
    const [paymentError,setPaymentError]=useState('');
    const [confirmPayment,setConfirmPayment]=useState(false);
    const completing=useRef(false);
    const [method,setMethod] = useState('Cash');
    const [cash,setCash] = useState('');
    const [reference,setReference]=useState('');
    const [verified,setVerified]=useState(false);
    const [paymentSettings,setPaymentSettings]=useState<Record<string,unknown>>(checkoutPaymentDefaults);
    useEffect(()=>{try{setPaymentSettings({...checkoutPaymentDefaults,...JSON.parse(sessionStorage.getItem('commerce-business-settings-v1')??'{}').payments});}catch{setPaymentSettings(checkoutPaymentDefaults);}},[]);
    const enabled=(label:string)=>paymentSettings[label.toLowerCase()]===true;
    const qr=paymentSettings[method.toLowerCase()+'Qr'];
    function manualError(){try{customerSnapshot(customerId);}catch(e){return e instanceof Error?e.message:'Customer directory unavailable.';}try{if(!shift)return 'Open a register shift first.';checkoutShift(loadBranches(),shift.sessionId,shift.cashierId);}catch{return 'Register shift is no longer available.';}if(!enabled(method))return 'Payment method is disabled in demo settings.';try{return method==='Cash'?'':paymentReferenceError(method,reference,verified);}catch{return 'Demo sales storage is unavailable. Your cart has been retained.';}}
    const [notice,setNotice] = useState('');
    const [clear,setClear] = useState(false);
    const [pricing,setPricing] = useState<'Retail'|'Wholesale'>('Retail');
    const [customerId,setCustomerId] = useState<string|null>(null);
    const [customers,setCustomers]=useState(loadCustomers);
    const [customerQuery,setCustomerQuery]=useState('');
    const customer=customers.find(c=>c.id===customerId)?.name??walkIn;
    const [customerOpen,setCustomerOpen]=useState(false);
    const [receipt,setReceipt]=useState<Sale|null>(null);
    const discount=0;
    const [held,setHeld] = useState<{cart:Record<string,number>; pricing:'Retail'|'Wholesale'; customer:string; customerId:string|null}[]>([]);
    const [heldOpen,setHeldOpen] = useState(false);
    const unitPrice = (p:Product) => pricing==='Wholesale' && p.wholesalePrice!==undefined && (cart[p.sku]||0)>=(p.wholesaleMinimum??1) ? p.wholesalePrice : p.price;
    const lines = Object.keys(cart).flatMap(sku=>{const p=products.find(item=>item.sku===sku);return p&&cart[sku]>0?[p]:[];});
    const count = lines.reduce((sum,p)=>sum+cart[p.sku],0);
    const subtotal = lines.reduce((sum,p)=>sum+Math.round(unitPrice(p)*100)*cart[p.sku],0)/100;
    const discountAmount = Math.round(subtotal*discount)/100;
    const total = Math.max(0,Math.round((subtotal-discountAmount)*100)/100);
    function requestPaymentConfirmation(){
        if(completing.current||!payment||!count)return;
        const issue=manualError();if(issue){setPaymentError(issue);return;}
        const received=cashTenderCents(cash);
        if(method==='Cash'&&(received===null||received<Math.round(total*100))){setPaymentError('Enter sufficient cash received, with at most two decimal places.');return;}
        setPaymentError('');
        setConfirmPayment(true);
    }
    function completeSale(){
        if(!confirmPayment)return;
        setConfirmPayment(false);
        if(completing.current||!payment||!count)return;
        const issue=manualError();if(issue){setPaymentError(issue);return;}
        const totalCents=Math.round(total*100),received=method==='Cash'?cashTenderCents(cash):null;
        if(method==='Cash'&&(received===null||received<totalCents)){setPaymentError('Enter sufficient cash received, with at most two decimal places.');return;}
        completing.current=true;
        try{
            // getRandomValues is supported on local HTTP origins, unlike randomUUID.
            const bytes=window.crypto.getRandomValues(new Uint8Array(16));
            const id='SAL-DEMO-'+Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
            if(!shift)throw new Error('Open a register shift first.');
            const context=checkoutShift(loadBranches(),shift.sessionId,shift.cashierId);
            const warehouse = sellingWarehouse(context.branch.id, context.session.sellingWarehouseId ?? context.register.sellingWarehouseId);
            const sale:Sale={id,date:new Date().toISOString(),sessionId:shift.sessionId,cashierId:shift.cashierId,registerId:context.register.id,registerCode:context.register.code,branchId:context.branch.id,cashier:context.cashier.name,branch:context.branch.name,...customerSnapshot(customerId),method,pricing,status:'Completed',source:'checkout',paymentReference:method==='Cash'?undefined:reference.trim().toUpperCase(),paymentVerifiedAt:method==='Cash'?undefined:new Date().toISOString(),totalCents,subtotalCents:Math.round(subtotal*100),discountCents:Math.round(discountAmount*100),receivedCents:received,changeCents:received===null?null:received-totalCents,lines:allocateDiscount(lines.map(p=>({sku:p.sku,name:p.name,quantity:cart[p.sku],unitCents:Math.round(unitPrice(p)*100),grossCents:Math.round(unitPrice(p)*100)*cart[p.sku]})),Math.round(discountAmount*100))};
            recordSale(sale);
            setReceipt(sale);
            setCart({});setCustomerId(null);setPricing('Retail');setQuery('');setPayment(false);setNotice('Demo sale recorded: '+id);setProducts(warehouse ? loadCheckoutCatalog(new Set([warehouse.name])) : []);
        }catch(error){console.error('Demo sale completion failed:',error);setPaymentError((error instanceof Error?error.message:'Could not save demo sale.')+' Your cart has been retained.');completing.current=false;}
    }
    const visible = products.filter(p=>(p.name+' '+p.sku+' '+(p.barcode??'')).toLowerCase().includes(lookupQuery.trim().toLowerCase()));
    function add(p:Product) {
        setCart(old=>({...old,[p.sku]:Math.min((old[p.sku]||0)+1,p.stock)}));
    }
    function decrease(p:Product) {
        setCart(old=>({...old,[p.sku]:Math.max((old[p.sku]||0)-1,0)}));
    }
    useEffect(()=>{if(shift)scanner.current?.focus();},[shift]);
    useEffect(()=>{
        const handler=(e:KeyboardEvent)=>{
            if(e.key==='F2'&&!payment&&!clear&&!heldOpen&&!customerOpen&&!receipt&&!lookup){e.preventDefault();scanner.current?.focus();}
            if(e.key==='F9'&&shift&&count>0&&!payment&&!clear&&!heldOpen&&!customerOpen&&!receipt&&!lookup){e.preventDefault();completing.current=false;setConfirmPayment(false);setPaymentError('');setCash('');setReference('');setVerified(false);setMethod(['Cash','Card','GCash','Maya'].find(enabled)??'Cash');setPayment(true);}
        };
        window.addEventListener('keydown',handler);
        return ()=>window.removeEventListener('keydown',handler);
    },[payment,clear,heldOpen,lookup,customerOpen,receipt,count,paymentSettings,shift]);
    return (
        <>
            <Head title="Point of Sale"/>
            <main className="mx-auto w-full max-w-[1800px] space-y-3 p-3 md:p-5">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div><div className="mb-1 flex items-center gap-2"><span className="text-xs font-semibold tracking-wide text-primary uppercase">Commerce / Checkout</span><span className="rounded border border-amber-500/40 px-1.5 py-0.5 text-[10px] text-amber-700 dark:text-amber-300">Demo mode</span></div><h1 className="text-2xl font-semibold tracking-tight">Point of sale</h1><p className="mt-1 text-sm text-muted-foreground">Scan items and process customer payments.</p></div>
                    <div className="flex flex-wrap items-center gap-2"><button type="button" aria-pressed={focused} onClick={()=>setFocused(!focused)} className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-xs hover:bg-accent">{focused?<Minimize size={15}/>:<Maximize size={15}/>} {focused?'Exit cashier mode':'Cashier mode'}</button>{shift&&<button onClick={()=>setHeldOpen(true)} className="rounded-md border bg-card px-3 py-2 text-xs">Held orders ({held.length})</button>}</div>
                </header>
                <CashierShift selection={shift} onChange={changeShift} busy={count>0||held.length>0||payment||!!receipt}/>
                {shift&&<div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_380px]">
                    <section className="min-w-0 space-y-3">
                        <form onSubmit={e=>{e.preventDefault();const code=query.trim();if(!code)return;const product=products.find(item=>item.sku.toLowerCase()===code.toLowerCase()||item.barcode===code);if(!product){setNotice('No sellable stock in this branch matches this code. Use Product lookup.');return;}if(product.stock<=(cart[product.sku]||0)){setNotice('Insufficient available stock for '+product.name+'.');return;}add(product);setQuery('');setNotice(product.name+' scanned.');scanner.current?.focus();}} className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3 focus-within:border-primary">
                            <Barcode size={24} className="text-primary"/><input ref={scanner} value={query} onChange={e=>setQuery(e.target.value)} aria-label="Scan barcode or enter SKU" placeholder="Scan barcode or enter SKU..." autoComplete="off" className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none"/><kbd className="rounded border px-2 py-1 text-xs text-muted-foreground">F2</kbd><button type="submit" className="rounded-md border px-3 py-2 text-sm">Add</button><button type="button" onClick={()=>{setLookupQuery('');setLookup(true)}} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent"><Search size={16}/>Product lookup</button>
                        </form>
                        <p role="status" className="min-h-5 text-xs text-muted-foreground">{notice||'Ready to scan · Sample SKU: SKU-001'}</p>
                        <section className="overflow-hidden rounded-lg border bg-card">
                            <header className="flex items-center justify-between border-b p-3"><div><h2 className="font-semibold">Current transaction</h2><p className="text-xs text-muted-foreground">{count} units · {lines.length} product lines</p></div><button disabled={!count} onClick={()=>setClear(true)} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-xs text-muted-foreground hover:text-destructive disabled:opacity-40"><Trash2 size={15}/>Clear transaction</button></header>
                            <div className="min-h-[320px] max-h-[52vh] overflow-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead className="sticky top-0 z-10 bg-card text-xs text-muted-foreground"><tr>{['Product','Quantity','Unit price','Amount',''].map((h,i)=><th key={i} scope="col" className="border-b px-3 py-3 font-medium">{h}</th>)}</tr></thead><tbody>
                                {lines.map(product=><tr key={product.sku} className="border-b"><td className="px-3 py-3"><p className="font-medium">{product.name}</p><p className="text-xs text-muted-foreground">{product.sku} · {product.stock} in stock</p></td><td className="px-3 py-3"><div className="flex items-center gap-1"><button aria-label={'Decrease '+product.name} onClick={()=>decrease(product)} className="grid size-7 place-items-center rounded border"><Minus size={13}/></button><input aria-label={'Quantity '+product.name} type="number" min="1" max={product.stock} value={cart[product.sku]} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=1&&n<=product.stock)setCart(old=>({...old,[product.sku]:n}))}} className="h-8 w-14 rounded border bg-background text-center tabular-nums"/><button aria-label={'Increase '+product.name} disabled={cart[product.sku]>=product.stock} onClick={()=>add(product)} className="grid size-7 place-items-center rounded border disabled:opacity-30"><Plus size={13}/></button></div></td><td className="whitespace-nowrap px-3 py-3 tabular-nums">{currency.format(unitPrice(product))}</td><td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums">{currency.format(unitPrice(product)*cart[product.sku])}</td><td className="px-3 py-3"><button aria-label={'Remove '+product.name} onClick={()=>setCart(old=>({...old,[product.sku]:0}))} className="grid size-8 place-items-center rounded text-muted-foreground hover:text-destructive"><X size={16}/></button></td></tr>)}
                                {!count&&<tr><td colSpan={5} className="py-20 text-center text-muted-foreground"><Receipt size={32} className="mx-auto mb-2"/><p className="font-medium">No items scanned</p><p className="mt-1 text-xs">Scan a barcode or use Product lookup to begin.</p></td></tr>}
                            </tbody></table></div>
                            <footer className="flex justify-between border-t p-3 text-xs text-muted-foreground"><span>{lines.length} distinct products</span><span>{count} total units</span></footer>
                        </section>
                    </section>
                    <aside className="space-y-3 xl:sticky xl:top-4">
                        <section className="space-y-3 rounded-lg border bg-card p-4"><h2 className="font-semibold">Transaction options</h2><div className="flex items-center gap-2"><span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary"><UserRound size={18}/></span><div className="min-w-0 flex-1"><p className="text-xs text-muted-foreground">Customer (optional)</p><p className="truncate text-sm font-medium">{customer}</p></div><button type="button" onClick={()=>{try{setCustomers(loadCustomers());setCustomerQuery('');setCustomerOpen(true);}catch(e){setNotice(String(e));}}} className="rounded-md border px-2 py-2 text-xs">Select</button></div><div className="grid grid-cols-2 gap-1">{(['Retail','Wholesale'] as const).map(mode=><button key={mode} aria-pressed={pricing===mode} onClick={()=>setPricing(mode)} className={'rounded-md border py-2 text-sm '+(pricing===mode?'border-primary bg-primary/10 text-primary':'text-muted-foreground')}>{mode}</button>)}</div>{pricing==='Wholesale'&&<p className="text-xs text-muted-foreground">Manager-configured wholesale prices apply when the minimum quantity is met.</p>}</section>
                        <section className="space-y-3 rounded-lg border bg-card p-4 text-sm"><div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{currency.format(subtotal)}</span></div><div className="flex justify-between text-muted-foreground"><span>Discount</span><span>{currency.format(discountAmount)}</span></div><div className="border-t pt-3"><p className="text-xs font-medium uppercase text-muted-foreground">Total amount due</p><p className="mt-1 break-all text-4xl font-semibold tabular-nums text-primary">{currency.format(total)}</p></div><button disabled={!count} onClick={()=>{completing.current=false;setConfirmPayment(false);setPaymentError('');setCash('');setReference('');setVerified(false);setMethod(['Cash','Card','GCash','Maya'].find(enabled)??'Cash');setPayment(true)}} className="flex w-full items-center justify-center gap-2 rounded-md bg-primary py-3 font-semibold text-primary-foreground disabled:opacity-40"><Wallet size={18}/>Payment · F9</button><button disabled={!count} onClick={()=>{setHeld(old=>[...old,{cart,pricing,customer,customerId}]);setCart({});setCustomerId(null);setPricing('Retail');setQuery('');setNotice('Transaction held.');scanner.current?.focus()}} className="w-full rounded-md border py-2 text-sm disabled:opacity-40">Hold transaction</button><p className="text-xs text-muted-foreground">Demo stock changes only after confirmed payment.</p></section>
                    </aside>
                </div>}
                <p className="text-xs text-muted-foreground">Demo data only. Cart and catalog changes are not saved to PostgreSQL.</p>
            </main>
            <Dialog open={customerOpen} onOpenChange={setCustomerOpen}><DialogContent onInteractOutside={e=>e.preventDefault()} onEscapeKeyDown={e=>e.preventDefault()} onCloseAutoFocus={e=>{e.preventDefault();scanner.current?.focus()}}><DialogHeader><DialogTitle>Select customer</DialogTitle><DialogDescription>Optional receipt attribution. Customer selection does not change pricing.</DialogDescription></DialogHeader><input aria-label="Search customers" placeholder="Search customer name or ID..." className="rounded-md border bg-background p-2 text-sm" value={customerQuery} onChange={e=>setCustomerQuery(e.target.value)}/><div className="max-h-[45vh] space-y-2 overflow-auto"><button aria-pressed={customerId===null} onClick={()=>{setCustomerId(null);setCustomerOpen(false)}} className="block w-full rounded-md border p-3 text-left text-sm">Walk-in customer</button>{customers.filter(c=>c.status==='Active'&&(c.name+' '+c.id).toLowerCase().includes(customerQuery.trim().toLowerCase())).map(c=><button key={c.id} aria-pressed={customerId===c.id} onClick={()=>{setCustomerId(c.id);setCustomerOpen(false)}} className={'block w-full rounded-md border p-3 text-left text-sm '+(customerId===c.id?'border-primary text-primary':'')}>{c.name}<span className="block text-xs text-muted-foreground">{c.id} · {c.type}</span></button>)}</div><button onClick={()=>setCustomerOpen(false)} className="rounded-md border p-2 text-sm">Cancel</button></DialogContent></Dialog>
            {receipt&&<DetailsDialog open onClose={()=>{setReceipt(null);requestAnimationFrame(()=>scanner.current?.focus())}} title="Sale completed" description="Demo receipt — not an official invoice" icon={Receipt} actions={<button type="button" onClick={()=>{setReceipt(null);requestAnimationFrame(()=>scanner.current?.focus())}} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Next customer</button>}><div className="mx-auto max-w-sm space-y-3 rounded-lg border p-4 font-mono text-xs"><div className="text-center"><p className="text-base font-semibold">PRECISION COMMERCE</p><p>DEMO RECEIPT</p><p className="break-all">{receipt.id}</p><p>{receipt.date?new Date(receipt.date).toLocaleString('en-PH'):'—'}</p><p>{receipt.customer}</p><p>{receipt.cashier} · {receipt.branch}</p><p>{receipt.registerCode} · SHIFT-{receipt.sessionId}</p></div><div className="space-y-2 border-y border-dashed py-3">{receipt.lines?.map(line=><div key={line.sku}><p>{line.name}</p><div className="flex justify-between"><span>{line.quantity} × {saleMoney(line.unitCents)}</span><span>{saleMoney(line.netCents)}</span></div></div>)}</div><div className="flex justify-between"><span>Subtotal</span><span>{saleMoney(receipt.subtotalCents)}</span></div><div className="flex justify-between"><span>Discount</span><span>{saleMoney(receipt.discountCents)}</span></div><div className="flex justify-between border-t pt-2 text-base font-semibold"><span>TOTAL</span><span>{saleMoney(receipt.totalCents)}</span></div><p>Payment: {receipt.method}</p>{receipt.paymentReference&&<p className="break-all">Sample reference: {receipt.paymentReference}</p>}{receipt.paymentVerifiedAt&&<p>Simulated verification: {new Date(receipt.paymentVerifiedAt).toLocaleString('en-PH')}</p>}{receipt.method==='Cash'&&<><div className="flex justify-between"><span>Cash received</span><span>{saleMoney(receipt.receivedCents)}</span></div><div className="flex justify-between"><span>Change</span><span>{saleMoney(receipt.changeCents)}</span></div></>}<p className="text-center text-muted-foreground">Demo only. No real payment processed.</p></div></DetailsDialog>}
            <Dialog open={lookup} onOpenChange={setLookup}><DialogContent className="flex max-h-[85dvh] flex-col sm:max-w-2xl" onInteractOutside={e=>e.preventDefault()} onEscapeKeyDown={e=>e.preventDefault()} onOpenAutoFocus={e=>{e.preventDefault();lookupInput.current?.focus()}} onCloseAutoFocus={e=>{e.preventDefault();scanner.current?.focus()}}><DialogHeader><DialogTitle>Product lookup</DialogTitle><DialogDescription>Find an item when its barcode cannot be scanned.</DialogDescription></DialogHeader><input ref={lookupInput} value={lookupQuery} onChange={e=>setLookupQuery(e.target.value)} placeholder="Search name, SKU or barcode..." aria-label="Search product catalog" className="rounded-md border bg-background p-3 text-sm"/><div className="min-h-0 flex-1 overflow-y-auto"><table className="w-full text-left text-sm"><thead className="text-xs text-muted-foreground"><tr><th className="p-2">Product</th><th className="p-2">Stock</th><th className="p-2">Retail</th><th className="p-2">Action</th></tr></thead><tbody>{visible.map(product=><tr key={product.sku} className="border-t"><td className="p-2"><div className="flex items-center gap-2"><ProductPhoto sku={product.sku} name={product.name} photo={product.photo} className="size-9"/><div>{product.name}<p className="text-xs text-muted-foreground">{product.sku}</p></div></div></td><td className="p-2">{product.stock}</td><td className="p-2">{currency.format(product.price)}</td><td className="p-2"><button disabled={product.stock<=(cart[product.sku]||0)} onClick={()=>{add(product);setNotice(product.name+' added to transaction.');setLookup(false)}} className="rounded-md border px-3 py-2 text-xs disabled:opacity-30">Add</button></td></tr>)}{!visible.length&&<tr><td colSpan={4} className="p-6 text-center text-muted-foreground">No matching products.</td></tr>}</tbody></table></div><button onClick={()=>setLookup(false)} className="self-end rounded-md border px-4 py-2 text-sm">Close</button></DialogContent></Dialog>
            <Dialog open={heldOpen} onOpenChange={setHeldOpen}><DialogContent><DialogHeader><DialogTitle>Held orders</DialogTitle><DialogDescription>Temporary orders reset when the page reloads. Resume only with an empty cart.</DialogDescription></DialogHeader><div className="space-y-2">{held.length===0&&<p className="text-sm text-muted-foreground">No held orders.</p>}{held.map((order,index)=><div key={index} className="flex items-center justify-between gap-2 rounded-md border p-3 text-sm"><span>Order {index+1} · {order.customer}</span><button disabled={count>0} onClick={()=>{if(Object.entries(order.cart).some(([sku,qty])=>qty>0&&qty>(products.find(p=>p.sku===sku)?.stock??0))){setNotice('Held transaction exceeds current stock.');return;}setCart(order.cart);setPricing(order.pricing);setCustomerId(order.customerId);setHeld(old=>old.filter((_,i)=>i!==index));setHeldOpen(false)}} className="rounded-md bg-primary px-3 py-2 text-primary-foreground disabled:opacity-40">Resume</button></div>)}</div></DialogContent></Dialog>
            <ConfirmationDialog open={clear} title="Clear transaction?" description="Remove all scanned items from this transaction." cancelLabel="Cancel" confirmLabel="Clear transaction" onCancel={()=>setClear(false)} onConfirm={()=>{setCart({});setCustomerId(null);setPricing('Retail');setQuery('');setClear(false)}}/>
            <Dialog open={payment} onOpenChange={v=>{if(!v)setConfirmPayment(false);setPayment(v)}}><DialogContent className="max-h-[90dvh] overflow-y-auto" onInteractOutside={e=>e.preventDefault()} onEscapeKeyDown={e=>e.preventDefault()}><DialogHeader><DialogTitle>Payment</DialogTitle><DialogDescription>Record a simulated sale in this browser session. Demo stock updates only after confirmed payment. No real payment.</DialogDescription></DialogHeader><div className="space-y-4"><div className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Amount due</p><p className="mt-1 text-3xl font-semibold tabular-nums">{currency.format(total)}</p></div><div className="grid grid-cols-2 gap-2">{[{label:'Cash',Icon:Wallet},{label:'Card',Icon:CreditCard},{label:'GCash',Icon:Wallet},{label:'Maya',Icon:Wallet}].map(({label,Icon})=><button key={label} aria-pressed={method===label} disabled={!enabled(label)} onClick={()=>{setMethod(label);setReference('');setVerified(false);setPaymentError('');}} className={'flex items-center justify-center gap-2 rounded-md border p-3 text-sm disabled:opacity-40 '+(method===label?'border-primary text-primary':'text-muted-foreground')}><Icon size={18}/>{label}</button>)}</div>{!enabled(method)&&<p className="text-sm text-muted-foreground">Enable a payment method in Sales &amp; POS settings to continue.</p>}{method==='Cash'?<><label className="grid gap-2 text-sm">Sample cash received<input type="number" min="0" step="0.01" value={cash} onChange={e=>setCash(e.target.value)} className="rounded-md border bg-background p-3"/></label><div className="flex justify-between text-sm"><span>{Number(cash)>=total?'Change':'Remaining'}</span><strong>{currency.format(Math.abs(Number(cash)-total))}</strong></div></>:<div className="space-y-3 rounded-md border p-3 text-sm"><p className="font-medium">{method==='Card'?'External card terminal simulation':'Merchant QR simulation'}</p>{method!=='Card'&&<p className="text-muted-foreground">{typeof qr==='string'&&qr.trim()?'Sample QR label: '+qr:'No sample QR configured.'} Do not scan or transfer real funds.</p>}<label className="grid gap-2">{method==='Card'?'Sample terminal approval reference':'Sample wallet transaction reference'}<input autoComplete="off" maxLength={100} value={reference} onChange={e=>{setReference(e.target.value);setVerified(false)}} className="rounded-md border bg-background p-3"/></label><label className="flex items-center gap-2"><input type="checkbox" checked={verified} onChange={e=>setVerified(e.target.checked)}/>I verified that the simulated payment matches {currency.format(total)}.</label><p className="text-xs text-muted-foreground">No provider is connected. This does not verify real payments.</p></div>}{paymentError&&<p role="alert" className="text-sm text-destructive">{paymentError}</p>}<div className="grid grid-cols-2 gap-2"><button onClick={()=>setPayment(false)} className="rounded-md border py-3 text-sm">Return to transaction</button><button disabled={!enabled(method)} onClick={requestPaymentConfirmation} className="rounded-md bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-40">Review payment</button></div></div></DialogContent></Dialog>
            <ConfirmationDialog tone="positive" open={payment&&confirmPayment} title="Confirm payment?" description={`Complete this demo sale for ${currency.format(total)} via ${method}.${method==='Cash'?` Cash received: ${currency.format(Number(cash))}. Change: ${currency.format((Math.round(Number(cash)*100)-Math.round(total*100))/100)}.`:` Sample reference: ${reference.trim().toUpperCase()}.`} The sale and demo stock deduction will be recorded together. No real payment will be processed.`} cancelLabel="Cancel" confirmLabel="Confirm payment" onCancel={()=>setConfirmPayment(false)} onConfirm={completeSale}/>
        </>
    );
}
Pos.layout = { breadcrumbs: [{ title: 'Point of Sale', href: '/pos' }] };
