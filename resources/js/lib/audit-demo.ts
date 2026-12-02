export type AuditEvent={id:string;time:string;user:string;role:string;kind:'Account'|'Record';module:string;action:string;status:'Successful'|'Failed';reference:string;changes?:{field:string;before:string;after:string}[];note:string};
const seed:Omit<AuditEvent,'id'|'time'>[]=[
{user:'Alex Morgan',role:'Administrator',kind:'Account',module:'User Management',action:'Access changed',status:'Successful',reference:'Manager',changes:[{field:'Reports access',before:'Disabled',after:'Enabled'}],note:'Sample role permission update.'},
{user:'Sam Reyes',role:'Inventory Officer',kind:'Record',module:'Inventory',action:'Updated',status:'Successful',reference:'SKU-001',changes:[{field:'Stock quantity',before:'84 units',after:'96 units'}],note:'Sample stock count correction.'},
{user:'Taylor Santos',role:'Cashier',kind:'Account',module:'Authentication',action:'Sign-in',status:'Successful',reference:'EMP-0004',note:'Sample successful sign-in.'},
{user:'Jamie Cruz',role:'Manager',kind:'Record',module:'Purchasing',action:'Created',status:'Successful',reference:'PO-0008',changes:[{field:'Status',before:'Not created',after:'Draft'}],note:'Sample purchase order creation.'},
{user:'Sample account',role:'Unassigned',kind:'Account',module:'Authentication',action:'Sign-in',status:'Failed',reference:'—',note:'Sample unsuccessful sign-in; no credentials recorded.'},
{user:'Alex Morgan',role:'Administrator',kind:'Account',module:'User Management',action:'Registration approved',status:'Successful',reference:'EMP-0006',changes:[{field:'Status',before:'Pending',after:'Active'},{field:'Role',before:'Unassigned',after:'Cashier'}],note:'Sample registration review.'},
{user:'Sam Reyes',role:'Inventory Officer',kind:'Record',module:'Products',action:'Deleted',status:'Successful',reference:'SKU-011',changes:[{field:'Record',before:'Sample discontinued product',after:'Removed'}],note:'Fictional historical removal; no real record deleted.'},
{user:'Alex Morgan',role:'Administrator',kind:'Record',module:'Branches',action:'Updated',status:'Successful',reference:'BR-002',changes:[{field:'Status',before:'Inactive',after:'Active'}],note:'Sample branch update.'},
{user:'Taylor Santos',role:'Cashier',kind:'Account',module:'Authentication',action:'Sign-out',status:'Successful',reference:'EMP-0004',note:'Sample session ended.'},
{user:'Alex Morgan',role:'Administrator',kind:'Account',module:'User Management',action:'Account updated',status:'Successful',reference:'EMP-0005',changes:[{field:'Status',before:'Active',after:'Suspended'}],note:'Sample account status change.'},
{user:'Sam Reyes',role:'Inventory Officer',kind:'Record',module:'Products',action:'Created',status:'Successful',reference:'SKU-012',changes:[{field:'Record',before:'Not created',after:'Sample product'}],note:'Sample catalog creation.'},
{user:'Jamie Cruz',role:'Manager',kind:'Record',module:'Purchasing',action:'Updated',status:'Successful',reference:'PO-0007',changes:[{field:'Status',before:'Draft',after:'Approved'}],note:'Sample purchase approval.'}
];
export const auditDemo:AuditEvent[]=seed.map((e,i)=>({...e,id:'EVT-'+String(seed.length-i).padStart(6,'0'),time:'2026-12-'+(i<6?'02':'01')+'T'+String(10-Math.floor(i%6/3)).padStart(2,'0')+':'+String(50-(i%3)*15).padStart(2,'0')+':00+08:00'}));
export const auditSnapshot='2026-12-02';
