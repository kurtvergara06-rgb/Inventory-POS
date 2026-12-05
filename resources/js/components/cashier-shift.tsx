import { sellingWarehouse } from '@/lib/warehouse-demo';
import { useState } from 'react';
import { Monitor, Wallet, CheckCircle2, Circle, ScanBarcode, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { loadAccounts, loadBranches, saveBranches, checkoutShift, expectedCash, selectCashier, selectedCashierId } from '@/lib/branch-demo';
import { cashTenderCents, saleMoney } from '@/lib/sales-demo';

export type ShiftSelection={sessionId:number;cashierId:number};
export default function CashierShift({selection,onChange,busy}:{selection:ShiftSelection|null;onChange:(value:ShiftSelection|null)=>void;busy:boolean}){
 const [data,setData]=useState(loadBranches);
 const [cashier,setCashier]=useState(()=>String(selectedCashierId()??'')),[register,setRegister]=useState(''),[amount,setAmount]=useState(''),[remarks,setRemarks]=useState(''),[error,setError]=useState(''),[closing,setClosing]=useState(false),[movement,setMovement]=useState<'Cash in'|'Cash out'|null>(null);
 const accounts=loadAccounts().filter(a=>a.role==='Cashier'&&a.status==='Active');
 const user=accounts.find(a=>a.id===Number(cashier));
 const existing=data.sessions.find(s=>s.cashierId===user?.id&&!s.closedAt);
 const branchRegisters=data.registers.filter(r=>r.status==='Active'&&data.branches.some(b=>b.id===r.branchId&&b.status==='Active'&&b.name===user?.branch)&&!data.sessions.some(s=>s.registerId===r.id&&!s.closedAt));
 const available = branchRegisters.filter(terminal => sellingWarehouse(terminal.branchId, terminal.sellingWarehouseId));
 const active=selection?data.sessions.find(s=>s.id===selection.sessionId&&!s.closedAt):undefined;
 function start(){
  try{
   const latest=loadBranches(),account=loadAccounts().find(a=>a.id===Number(cashier)&&a.role==='Cashier'&&a.status==='Active');
   if(!account)throw new Error('Select an active demo cashier.');
   const current=latest.sessions.find(s=>s.cashierId===account.id&&!s.closedAt);
   if (current) {
       const { branch, register: terminal } = checkoutShift(latest, current.id, account.id);
       const warehouse = sellingWarehouse(branch.id, current.sellingWarehouseId ?? terminal.sellingWarehouseId);
       const next = current.sellingWarehouseId === undefined && warehouse
           ? { ...latest, sessions: latest.sessions.map(session => session.id === current.id ? { ...session, sellingWarehouseId: warehouse.id } : session) }
           : latest;
       saveBranches(next);
       selectCashier(account.id);
       setData(next);
       onChange({sessionId:current.id,cashierId:account.id});
       setError('');
       return;
   }
   const terminal=latest.registers.find(r=>r.id===Number(register)&&r.status==='Active');
   const branch=latest.branches.find(b=>b.id===terminal?.branchId&&b.status==='Active'&&b.name===account.branch);
   const opening=cashTenderCents(amount);
   if(!terminal||!branch||latest.sessions.some(s=>s.registerId===terminal.id&&!s.closedAt)||opening===null)throw new Error('Choose an available register and enter valid opening cash.');
   const warehouse = sellingWarehouse(branch.id, terminal.sellingWarehouseId);
   if (!warehouse) throw new Error('Ask an Administrator to configure a selling warehouse for this register.');
   const session={sellingWarehouseId:warehouse.id,id:Math.max(0,...latest.sessions.map(s=>s.id))+1,registerId:terminal.id,registerCode:terminal.code,branchId:branch.id,branchName:branch.name,cashierId:account.id,cashierName:account.name,openedAt:new Date().toISOString(),opening,openingRemarks:remarks.trim(),movements:[]};
   const next={...latest,sessions:[...latest.sessions,session]};saveBranches(next);selectCashier(account.id);setData(next);onChange({sessionId:session.id,cashierId:account.id});setError('');
  }catch(e){setError(e instanceof Error?e.message:'Unable to open shift.');}
 }
 function close(){
  try{
   if(!selection||busy)throw new Error('Clear or complete all current and held transactions first.');
   const latest=loadBranches(),{session}=checkoutShift(latest,selection.sessionId,selection.cashierId),counted=cashTenderCents(amount);
   if(counted===null)throw new Error('Enter valid counted cash.');
   if(counted!==expectedCash(session)&&!remarks.trim())throw new Error('Enter remarks explaining the discrepancy.');
   const next={...latest,sessions:latest.sessions.map(s=>s.id===session.id?{...s,closedAt:new Date().toISOString(),counted,closingRemarks:remarks.trim()}:s)};
   saveBranches(next);setData(next);setClosing(false);onChange(null);setCashier('');setRegister('');setAmount('');setRemarks('');setError('');
  }catch(e){setError(e instanceof Error?e.message:'Unable to close shift.');}
 }
 function recordMovement(){
 try{if(!selection||!movement||busy)throw new Error('Finish the current transaction first.');
 const latest=loadBranches(),{session,register}=checkoutShift(latest,selection.sessionId,selection.cashierId),value=cashTenderCents(amount);
 if(register.allowCashMovements===false||value===null||value<=0||!remarks.trim()||(movement==='Cash out'&&value>expectedCash(session)))throw new Error('Enter a positive amount and reason; cash out cannot exceed expected cash.');
 const next={...latest,sessions:latest.sessions.map(s=>s.id===session.id?{...s,movements:[...s.movements,{kind:movement,amount:value,reason:remarks.trim(),at:new Date().toISOString()}]}:s)};
 saveBranches(next);setData(next);setMovement(null);setError('');
 }catch(e){setError(e instanceof Error?e.message:'Unable to record movement.');}}
 const control='h-10 w-full rounded-md border bg-background px-3 text-sm';
 return <section className={active?"rounded-lg border bg-card p-4 space-y-3":"mx-auto mt-8 w-full max-w-4xl overflow-hidden rounded-xl border bg-card p-5 md:p-7 space-y-5"}><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><div className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Monitor size={24}/></div><div><h2 className="font-semibold">{active?'Register shift open':existing?'Welcome back, '+user?.name:'Ready to start selling?'}</h2><p className="text-xs text-muted-foreground">{active?active.cashierName+' · '+(data.registers.find(r=>r.id===active.registerId)?.code??'Register'):existing?'Your register shift is still open.':'Set up your demo register to begin checkout.'}</p></div></div>{active&&data.registers.find(r=>r.id===active.registerId)?.allowCashMovements!==false&&<div className="flex gap-2">{(['Cash in','Cash out'] as const).map(kind=><Button key={kind} variant="outline" disabled={busy} onClick={()=>{setAmount('');setRemarks('');setError('');setMovement(kind)}}>{kind}</Button>)}</div>}{active&&<Button variant="outline" disabled={busy} onClick={()=>{try{setData(loadBranches());setAmount('');setRemarks('');setError('');setClosing(true);}catch(e){setError(String(e));}}}>Close shift</Button>}</div>
 {!active&&<div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]"><div className="grid content-start gap-4"><h3 className="text-sm font-semibold">{existing?"Resume your session":"Register setup"}</h3><label className="grid gap-1 text-sm">Demo cashier<select className={control} value={cashier} onChange={e=>{setCashier(e.target.value);setRegister('');setError('');}}><option value="">Select cashier</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name} · {a.branch}</option>)}</select></label>{!existing&&<><label className="grid gap-1 text-sm">Register<select className={control} value={register} onChange={e=>setRegister(e.target.value)}><option value="">Select register</option>{available.map(r=><option key={r.id} value={r.id}>{r.code} · {r.name}</option>)}</select></label>{branchRegisters.length>0&&!available.length&&<p className="text-sm text-muted-foreground">Ask an Administrator to configure a selling warehouse for a register in your branch.</p>}<label className="grid gap-1 text-sm">Opening cash (PHP)<input className={control} inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0.00"/></label><label className="grid gap-1 text-sm">Opening remarks (optional)<input className={control} maxLength={120} value={remarks} onChange={e=>setRemarks(e.target.value)}/></label></>}{existing&&<div className="rounded-lg border bg-background p-4"><p className="text-xs font-medium text-primary">Existing open shift</p><p className="mt-2 text-xl font-semibold">{data.registers.find(r=>r.id===existing.registerId)?.code??"Register"}</p><p className="mt-1 text-xs text-muted-foreground">{user?.branch}</p><dl className="mt-4 space-y-2 text-sm"><div className="flex justify-between gap-2"><dt className="text-muted-foreground">Opening cash</dt><dd className="font-medium tabular-nums">{saleMoney(existing.opening)}</dd></div><div className="flex justify-between gap-2"><dt className="text-muted-foreground">Opened at</dt><dd>{new Date(existing.openedAt).toLocaleString("en-PH",{timeZone:"Asia/Manila",dateStyle:"medium",timeStyle:"short"})}</dd></div></dl></div>}<Button className="h-11 w-full" disabled={!user||(!existing&&(!register||cashTenderCents(amount)===null))} onClick={start}>{existing?'Resume existing shift':'Open register shift'}<ArrowRight size={16}/></Button></div><aside className="rounded-lg border bg-background p-5"><div className="mb-5 flex h-24 items-center justify-center gap-4 rounded-lg border border-primary/15 bg-primary/5 text-primary"><Monitor size={64} strokeWidth={1.25}/><ScanBarcode size={40} strokeWidth={1.25}/></div><h3 className="text-sm font-semibold">{existing?"Session ready":"Shift readiness"}</h3><div className="mt-4 space-y-4">{[{label:"Cashier assignment",ready:!!user},{label:"Register availability",ready:!!existing||available.some(r=>r.id===Number(register))},{label:"Opening cash count",ready:!!existing||cashTenderCents(amount)!==null}].map(item=><div key={item.label} className="flex items-center gap-3 text-sm">{item.ready?<CheckCircle2 size={18} className="text-primary"/>:<Circle size={18} className="text-muted-foreground"/>}<span>{item.label}</span></div>)}</div><p className="mt-5 border-t pt-4 text-xs leading-relaxed text-muted-foreground">{existing?"Resume your existing shift without creating a duplicate register session.":"Opening a shift enables barcode scanning, checkout and simulated payment recording."}</p></aside></div>}
 {error&&!closing&&!movement&&<p role="alert" className="text-sm text-destructive">{error}</p>}
 {busy&&active&&<p className="text-xs text-muted-foreground">Complete or clear current and held transactions before closing.</p>}
 <Dialog open={movement!==null} onOpenChange={v=>{if(!v)setMovement(null)}}><DialogContent onInteractOutside={e=>e.preventDefault()} onEscapeKeyDown={e=>e.preventDefault()}><DialogHeader><DialogTitle>{movement}</DialogTitle><DialogDescription>Record a demo physical cash drawer movement.</DialogDescription></DialogHeader><label className="grid gap-1 text-sm">Amount (PHP)<input className={control} inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></label><label className="grid gap-1 text-sm">Reason<textarea className="rounded-md border bg-background p-2" maxLength={120} value={remarks} onChange={e=>setRemarks(e.target.value)}/></label>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}<div className="flex justify-end gap-2"><Button variant="outline" onClick={()=>setMovement(null)}>Cancel</Button><Button onClick={recordMovement}>Record movement</Button></div></DialogContent></Dialog>
 <Dialog open={closing} onOpenChange={setClosing}><DialogContent onInteractOutside={e=>e.preventDefault()} onEscapeKeyDown={e=>e.preventDefault()}><DialogHeader><DialogTitle className="flex items-center gap-2"><Wallet size={18}/>Close register shift</DialogTitle><DialogDescription>Count physical cash. Card and wallet payments do not increase the drawer balance.</DialogDescription></DialogHeader>{active&&<div className="space-y-3"><div className="rounded-md border p-3"><p className="text-xs text-muted-foreground">Expected cash</p><p className="text-xl font-semibold">{saleMoney(expectedCash(active))}</p><p className="text-xs text-muted-foreground">Opening cash: {saleMoney(active.opening)}</p></div><label className="grid gap-1 text-sm">Actual counted cash (PHP)<input className={control} inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></label>{cashTenderCents(amount)!==null&&<p className="text-sm">Variance: {saleMoney((cashTenderCents(amount)??0)-expectedCash(active))}</p>}<label className="grid gap-1 text-sm">Closing remarks<textarea className="rounded-md border bg-background p-2" maxLength={120} value={remarks} onChange={e=>setRemarks(e.target.value)}/></label></div>}{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}<div className="flex justify-end gap-2"><Button variant="outline" onClick={()=>setClosing(false)}>Cancel</Button><Button onClick={close}>Confirm close shift</Button></div></DialogContent></Dialog>
 </section>;
}
