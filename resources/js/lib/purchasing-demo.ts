import { readDemo, writeDemo } from './connected-demo';
import { stockWrite } from './inventory-demo';
import type { StockEntry } from './inventory-demo';
import { demoCatalog, loadCatalog } from '@/lib/demo-catalog';
export type Line={sku:string;qty:number};
export type Request={id:string;warehouse:string;date:string;reason:string;status:'Pending approval'|'Approved'|'Returned'|'Rejected'|'Converted to PO';lines:Line[];review:string};
export type Order={id:string;pr:string;supplier:string;supplierId?:string;warehouse:string;date:string;lines:(Line&{cost:number})[];approved:boolean};
export type Receipt={id:string;po:string;date:string;reference:string;remarks:string;lines:{sku:string;delivered:number;rejected:number;batch:string;expiry:string}[]};
export type Supplier={id:string;code:string;name:string;tin:string;address:string;contact:string;phone:string;email:string;terms:string;leadTime:string;remarks:string;status:'Active'|'Inactive'};
export type Data={requests:Request[];orders:Order[];receipts:Receipt[];supplierRecords:Supplier[]};
export const suppliers=['Sample Beverage Supply','Sample Household Supply','Sample Snack Supply'];
export const warehouses=[...new Set(demoCatalog.map(p=>p.warehouse))];
export const product=(sku:string)=>loadCatalog().find(p=>p.sku===sku);
export const dateNow=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const total=(o:Order)=>o.lines.reduce((n,l)=>n+l.qty*l.cost,0);
export const accepted=(r:Receipt)=>r.lines.reduce((n,l)=>n+l.delivered-l.rejected,0);
export const remaining=(d:Data,o:Order,sku:string)=>(o.lines.find(l=>l.sku===sku)?.qty??0)-d.receipts.filter(r=>r.po===o.id).flatMap(r=>r.lines).filter(l=>l.sku===sku).reduce((n,l)=>n+l.delivered-l.rejected,0);
export const orderStatus=(d:Data,o:Order)=>!o.approved?'Pending approval':o.lines.every(l=>remaining(d,o,l.sku)===0)?'Completed':o.lines.some(l=>remaining(d,o,l.sku)<l.qty)?'Partially received':'Awaiting delivery';
export const openOrder=(d:Data,o:Order)=>o.approved&&o.lines.some(l=>remaining(d,o,l.sku)>0);
export const nextId=(prefix:string,rows:{id:string}[])=>prefix+'-'+String(Math.max(0,...rows.map(r=>Number(r.id.split('-')[1])||0))+1).padStart(3,'0');
const seedOrders:Order[]=[
 {id:'PO-001',pr:'PR-001',supplier:suppliers[0],warehouse:warehouses[0],date:'2026-11-25',approved:true,lines:[{sku:'SKU-007',qty:120,cost:40}]},
 {id:'PO-002',pr:'PR-002',supplier:suppliers[1],warehouse:warehouses[1],date:'2026-11-28',approved:true,lines:[{sku:'SKU-005',qty:40,cost:90}]},
 {id:'PO-003',pr:'PR-003',supplier:suppliers[2],warehouse:warehouses[0],date:'2026-12-01',approved:true,lines:[{sku:'SKU-003',qty:30,cost:75}]},
 {id:'PO-004',pr:'PR-004',supplier:suppliers[0],warehouse:warehouses[0],date:'2026-12-03',approved:false,lines:[{sku:'SKU-001',qty:30,cost:190}]}
];
export const paymentTerms=['Cash on delivery','Net 7 days','Net 15 days','Net 30 days','Net 60 days'];
const seedSuppliers:Supplier[]=[...suppliers,'Sample Former Supplier'].map((name,i)=>({id:'SUP-00'+(i+1),code:'SUP-00'+(i+1),name,tin:'',address:'',contact:'',phone:'',email:['beverages','household','snacks','former-supplier'][i]+'@example.test',terms:[paymentTerms[3],paymentTerms[2],paymentTerms[3],paymentTerms[0]][i],leadTime:'',remarks:'',status:i===3?'Inactive':'Active'}));
export const activeSuppliers=(d:Data)=>d.supplierRecords.filter(s=>s.status==='Active');
export const supplierOrders=(d:Data,s:Supplier)=>d.orders.filter(o=>o.supplierId===s.id);
const seed:Data={supplierRecords:seedSuppliers,orders:seedOrders,requests:[...seedOrders.map((o):Request=>({id:o.pr,warehouse:o.warehouse,date:o.date,reason:'Sample replenishment',status:'Converted to PO',lines:o.lines.map(l=>({sku:l.sku,qty:l.qty})),review:'Sample approved request'})),{id:'PR-005',warehouse:warehouses[0],date:'2026-12-04',reason:'Out of stock',status:'Pending approval',lines:[{sku:'SKU-006',qty:30}],review:''},{id:'PR-006',warehouse:warehouses[1],date:'2026-12-04',reason:'Low stock',status:'Approved',lines:[{sku:'SKU-004',qty:20}],review:'Sample approval'}],receipts:[{id:'RCV-001',po:'PO-001',date:'2026-11-26',reference:'DR-001',remarks:'Sample delivery',lines:[{sku:'SKU-007',delivered:120,rejected:0,batch:'',expiry:''}]},{id:'RCV-002',po:'PO-002',date:'2026-11-30',reference:'DR-002',remarks:'Sample partial delivery',lines:[{sku:'SKU-005',delivered:24,rejected:0,batch:'',expiry:''}]}]};
const key='commerce-purchasing-demo-v1';
export function load():Data{try{const raw=readDemo(key);if(raw){const d=JSON.parse(raw) as Data;if(Array.isArray(d.requests)&&Array.isArray(d.orders)&&Array.isArray(d.receipts))return normalizeSuppliers(d);}}catch{/* fallback */}return normalizeSuppliers(seed);}
export function persist(d:Data){
 const prior=load(),events:StockEntry[]=[];
 for(const r of d.receipts.filter(r=>!prior.receipts.some(old=>old.id===r.id))){
  const order=prior.orders.find(o=>o.id===r.po);
  if(!order?.approved)throw new Error('Receipt requires an authorized order.');
  const seen=new Set<string>();
  for(const l of r.lines){
   if(seen.has(l.sku)||!Number.isSafeInteger(l.delivered)||!Number.isSafeInteger(l.rejected)||l.delivered<0||l.rejected<0||l.rejected>l.delivered||l.delivered>remaining(prior,order,l.sku)||!product(l.sku))throw new Error('Invalid receipt quantity.');
   seen.add(l.sku);
   const qty=l.delivered-l.rejected;
   if(qty)events.push({reference:r.id,sku:l.sku,warehouse:order.warehouse,quantity:qty,at:r.date,kind:'Receiving',batch:l.batch,expiry:l.expiry});
  }
 }
 writeDemo({[key]:JSON.stringify(d),...stockWrite(events)});
}
export function covered(d:Data,warehouse:string,sku:string,exclude?:string){return d.requests.filter(p=>p.id!==exclude&&p.warehouse===warehouse&&['Pending approval','Approved'].includes(p.status)).some(p=>p.lines.some(l=>l.sku===sku))||d.orders.some(o=>o.warehouse===warehouse&&remaining(d,o,sku)>0);}

function normalizeSuppliers(d:Data):Data{
 const records=Array.isArray(d.supplierRecords)?[...d.supplierRecords]:[...seedSuppliers];
 const orders=d.orders.map(o=>{
 if(o.supplierId)return o;
 let match=records.find(s=>s.name.toLowerCase()===o.supplier.toLowerCase());
 if(!match){const id=nextId('SUP',records);match={id,code:id,name:o.supplier,tin:'',address:'',contact:'',phone:'',email:'',terms:paymentTerms[0],leadTime:'',remarks:'Imported legacy demo supplier',status:'Inactive'};records.push(match);}
 return {...o,supplierId:match.id};
 });
 return {...d,supplierRecords:records,orders};
}
