import { readDemo, writeDemo } from './connected-demo';
import type { Account } from '@/lib/team-account';
export type Branch={id:number;code:string;name:string;address:string;phone:string;email:string;managerId:number|null;status:'Active'|'Inactive';opening:string;closing:string;main:boolean};
export type Register={id:number;code:string;name:string;branchId:number;sellingWarehouseId?:number;cashierId:number|null;status:'Active'|'Inactive';description?:string;allowCashMovements?:boolean};
export type CashMovement={kind:'Cash in'|'Cash out'|'Sample cash sale'|'POS cash sale'|'POS cash refund';amount:number;reason:string;at:string};
export type RegisterSession={id:number;branchId?:number;branchName?:string;registerCode?:string;sellingWarehouseId?:number;registerId:number;cashierId:number;cashierName:string;openedAt:string;opening:number;openingRemarks?:string;closingRemarks?:string;reviewRemarks?:string;reviewedBy?:string;movements:CashMovement[];closedAt?:string;counted?:number;reviewedAt?:string};
export type BranchDemo={branches:Branch[];registers:Register[];sessions:RegisterSession[]};
export const expectedCash=(s:RegisterSession)=>s.opening+s.movements.reduce((total,m)=>total+((m.kind==='Cash out'||m.kind==='POS cash refund')?-m.amount:m.amount),0);
export const openSession=(data:BranchDemo,id:number)=>data.sessions.find(s=>s.registerId===id&&!s.closedAt);
const initial:Account[]=[
{id:1,name:'Alex Morgan',email:'alex@example.test',role:'Administrator',branch:'All branches',status:'Active'},
{id:2,name:'Jamie Cruz',email:'jamie@example.test',role:'Manager',branch:'Main branch',status:'Active'},
{id:3,name:'Sam Reyes',email:'sam@example.test',role:'Inventory Officer',branch:'Main branch',status:'Active'},
{id:4,name:'Taylor Santos',email:'taylor@example.test',role:'Cashier',branch:'Main branch',status:'Active'},
{id:5,name:'Jordan Lim',email:'jordan@example.test',role:'Cashier',branch:'Main branch',status:'Inactive'},
{id:6,name:'Casey Garcia',email:'casey@example.test',role:'',branch:'',status:'Pending'},
{id:7,name:'Robin Tan',email:'robin@example.test',role:'',branch:'',status:'Pending'},
];
// Fictional historical fixtures. Active shifts require distinct eligible demo accounts.
function sampleSessions(data:BranchDemo,accounts:Account[]):RegisterSession[]{
 const main=data.registers.filter(r=>r.status==='Active'&&data.branches.some(b=>b.id===r.branchId&&b.status==='Active'&&b.main));
 const activeAccounts=accounts.filter(a=>a.role==='Cashier'&&a.status==='Active');
 const pairs:{register:Register;cashier:Account}[]=[];
 const used=new Set<number>();
 for(const r of main){const cashier=activeAccounts.find(a=>!used.has(a.id)&&a.branch===data.branches.find(b=>b.id===r.branchId)?.name);if(cashier){pairs.push({register:r,cashier});used.add(cashier.id);}if(pairs.length===2)break;}
 if(!pairs.length)return [];
 const now=new Date();
 const at=(days:number,hour:number)=>{const d=new Date(now);d.setDate(d.getDate()-days);d.setHours(hour,0,0,0);return d.toISOString();};
 const movement=(amount:number,at:string):CashMovement=>({kind:'Sample cash sale',amount,at,reason:'Illustrative cash sales'});
 const history=[{opening:150000,sales:670000,counted:820000},{opening:200000,sales:1040000,counted:1240000},{opening:150000,sales:525000,counted:675000},{opening:200000,sales:750000,counted:945000}].map((row,i):RegisterSession=>{
 const {register,cashier}=pairs[i%pairs.length];const days=4-i;
 return {id:i+1,registerId:register.id,cashierId:cashier.id,cashierName:cashier.name,openedAt:at(days,8),opening:row.opening,openingRemarks:'Illustrative opening float',movements:[movement(row.sales,at(days,14))],closedAt:at(days,17),counted:row.counted,closingRemarks:i===3?'Illustrative cash shortage':'Illustrative balanced count',...(i<2?{reviewedAt:at(days,18),reviewRemarks:'Sample reconciliation reviewed'}:{})};
 });
 return [...history,...pairs.map(({register,cashier},i):RegisterSession=>{
 const openedAt=new Date(now.getTime()-2*60*60*1000).toISOString();
 return {id:5+i,registerId:register.id,cashierId:cashier.id,cashierName:cashier.name,openedAt,opening:i===0?200000:150000,openingRemarks:'Illustrative active shift',movements:[movement(i===0?845000:425000,new Date(now.getTime()-60*60*1000).toISOString())]};
 })];
}
const key='commerce-branches-demo-v1';
export function loadAccounts():Account[]{try{const raw=sessionStorage.getItem('commerce-team-demo-v1');if(raw){const data=JSON.parse(raw);if(Array.isArray(data.accounts))return data.accounts;}}catch{/* demo fallback */}return initial;}
export function loadBranches():BranchDemo{const raw=readDemo(key);if(raw!==null){const data=JSON.parse(raw);if(!Array.isArray(data.branches)||!Array.isArray(data.registers))throw new Error('Invalid demo branch storage.');return {...data,sessions:Array.isArray(data.sessions)?data.sessions:[]};}
const data:BranchDemo={sessions:[],branches:[
{id:1,code:'BR-001',name:'Main branch',address:'Sample city center',phone:'',email:'',managerId:2,status:'Active',opening:'08:00',closing:'20:00',main:true},
{id:2,code:'BR-002',name:'North branch',address:'Sample north district',phone:'',email:'',managerId:null,status:'Active',opening:'08:00',closing:'20:00',main:false},
{id:3,code:'BR-003',name:'South branch',address:'Sample south district',phone:'',email:'',managerId:null,status:'Inactive',opening:'08:00',closing:'20:00',main:false}
],registers:[{id:1,code:'REG-001',name:'Checkout 01',branchId:1,cashierId:4,status:'Active'},{id:2,code:'REG-002',name:'Checkout 02',branchId:1,cashierId:null,status:'Active'},{id:3,code:'REG-003',name:'Checkout 01',branchId:2,cashierId:null,status:'Active'}]};
return {...data,sessions:sampleSessions(data,loadAccounts())};}
export function branchWrite(data:BranchDemo){return {[key]:JSON.stringify(data)};}
export function saveBranches(data:BranchDemo){writeDemo(branchWrite(data));}
export function checkoutShift(data:BranchDemo,id:number,cashierId:number){
 const session=data.sessions.find(s=>s.id===id&&s.cashierId===cashierId&&!s.closedAt);
 const register=data.registers.find(r=>r.id===session?.registerId&&r.status==='Active');
 const branch=data.branches.find(b=>b.id===register?.branchId&&b.status==='Active');
 const cashier=loadAccounts().find(a=>a.id===cashierId&&a.role==='Cashier'&&a.status==='Active'&&a.branch===branch?.name);
 if(!session||!register||!branch||!cashier||data.sessions.filter(s=>!s.closedAt&&(s.cashierId===cashierId||s.registerId===register.id)).length!==1)throw new Error('An eligible open register shift is required.');
 return {session,register,branch,cashier};
}
export function activeBranchNames(){return loadBranches().branches.filter(b=>b.status==='Active').map(b=>b.name);}

const cashierKey='commerce-demo-cashier-id';
export function selectedCashierId():number|null{try{const id=Number(sessionStorage.getItem(cashierKey));return loadAccounts().some(a=>a.id===id&&a.role==='Cashier'&&a.status==='Active')?id:null;}catch{return null;}}
export function selectCashier(id:number){sessionStorage.setItem(cashierKey,String(id));}
