import { demoCatalog } from '@/lib/demo-catalog';
export const reportCategories=[...new Set(demoCatalog.map(p=>p.category))];
export const snapshotDate='2026-11-30';
const costs=[180,65,40,80,95,70,15,100,55,85];
export const inventorySnapshot=demoCatalog.map((p,i)=>({...p,branch:i%3===0?'North branch':'Main branch',costCents:costs[i]*100}));
export const demoSales=Array.from({length:30},(_,day)=>inventorySnapshot.map((p,i)=>{
 const quantity=3+(day*7+i*3)%17;
 const returned=(day+i)%13===0?1:0;
 return {date:'2026-11-'+String(day+1).padStart(2,'0'),branch:p.branch,category:p.category,sku:p.sku,name:p.name,transactions:quantity,units:quantity-returned,gross:quantity*p.price*100,refund:returned*p.price*100,cost:(quantity-returned)*p.costCents};
})).flat();
export const php=(cents:number)=>new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'}).format(cents/100);
export const sum=<T,>(rows:T[],fn:(row:T)=>number)=>rows.reduce((n,r)=>n+fn(r),0);
