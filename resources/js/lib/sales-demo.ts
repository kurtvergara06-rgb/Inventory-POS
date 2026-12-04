import { previewData } from './module-demo-data';

export type SaleLine = {sku:string;name:string;quantity:number;unitCents:number;grossCents:number;discountCents:number;netCents:number};
export type Sale = {id:string;date:string|null;cashier:string|null;branch:string|null;customer:string;method:string;pricing:string|null;status:'Completed'|'Voided';totalCents:number;subtotalCents:number|null;discountCents:number|null;receivedCents:number|null;changeCents:number|null;lines:SaleLine[]|null;source:'legacy'|'checkout'};
const key='commerce-sales-demo-v1';
const legacy:Sale[]=previewData['/sales'].rows.map(r=>({id:String(r[0]),customer:String(r[1]),method:String(r[2]),totalCents:Math.round(Number(r[3])*100),status:r[4]==='Voided'?'Voided':'Completed',date:null,cashier:null,branch:null,pricing:null,subtotalCents:null,discountCents:null,receivedCents:null,changeCents:null,lines:null,source:'legacy'}));
export function loadSales():Sale[]{
 if(typeof window==='undefined')return legacy;
 const raw=window.sessionStorage.getItem(key);
 if(raw===null)return legacy;
 const data:unknown=JSON.parse(raw);
 if(!Array.isArray(data))throw new Error('Invalid demo sales ledger.');
 return data as Sale[];
}
export function allocateDiscount(lines:Omit<SaleLine,'discountCents'|'netCents'>[],discount:number):SaleLine[]{
 const total=lines.reduce((s,l)=>s+l.grossCents,0);
 let cumulative=0,allocated=0;
 return lines.map(l=>{cumulative+=l.grossCents;const next=total?Math.round(discount*cumulative/total):0;const share=next-allocated;allocated=next;return {...l,discountCents:share,netCents:l.grossCents-share};});
}
export function recordSale(sale:Sale){
 const records=loadSales();
 if(records.some(r=>r.id===sale.id))throw new Error('Sale already recorded.');
 if(sale.source!=='checkout'||sale.status!=='Completed'||!sale.lines?.length||sale.totalCents<0||!Number.isSafeInteger(sale.totalCents)||sale.lines.some(l=>!Number.isSafeInteger(l.quantity)||l.quantity<=0||!Number.isSafeInteger(l.unitCents)||l.unitCents<0||l.grossCents!==l.quantity*l.unitCents||l.discountCents<0||l.netCents!==l.grossCents-l.discountCents||l.netCents<0)||sale.lines.reduce((s,l)=>s+l.netCents,0)!==sale.totalCents)throw new Error('Invalid sale totals.');
 if(sale.method==='Cash'&&(sale.receivedCents===null||!Number.isSafeInteger(sale.receivedCents)||sale.receivedCents<sale.totalCents||sale.changeCents!==sale.receivedCents-sale.totalCents))throw new Error('Invalid cash received.');
 window.sessionStorage.setItem(key,JSON.stringify([...records,sale]));
}
export const saleMoney=(cents:number|null)=>cents===null?'—':new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'}).format(cents/100);
