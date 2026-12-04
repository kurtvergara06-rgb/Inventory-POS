import TableRowActions from '@/components/table-row-actions';
import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import { Activity, ArrowLeft, Clock, Download, Eye, FilePlus, FilePen, FileX, History, LogIn, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import KpiGrid from '@/components/kpi-grid';
import type { KpiMetric } from '@/components/kpi-grid';
import TableToolbar from '@/components/table-toolbar';
import type { ToolbarField } from '@/components/table-toolbar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { auditDemo, auditSnapshot } from '@/lib/audit-demo';
import type { AuditEvent } from '@/lib/audit-demo';
import { previewIncludes, useWorkspacePreview } from '@/lib/workspace-preview';

const defaults={from:'',to:'',user:'all',module:'all',action:'all',status:'all'};
const dateLabel=(time:string)=>new Intl.DateTimeFormat('en-PH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Manila'}).format(new Date(time));
const statusStyle=(e:AuditEvent)=>e.status==='Failed'||e.action==='Deleted'?'bg-red-500/10 text-red-700 dark:text-red-300':e.action==='Updated'?'bg-amber-500/10 text-amber-700 dark:text-amber-300':'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
const options=(items:string[])=>[{value:'all',label:'All'},...Array.from(new Set(items)).sort().map(value=>({value,label:value}))];

export default function AuditLogs({path='/audit-logs'}:{path?:string}){
 const {role}=useWorkspacePreview();
 const account=path==='/audit-logs/accounts',record=path==='/audit-logs/records';
 const title=account?'Account Activity':record?'Record Changes':'All Activity';
 return previewIncludes(role,path)?<AuditWorkspace key={path} title={title} account={account} record={record}/>:<main className="p-6"><p>This page is not available in the selected workspace preview.</p><Link href="/dashboard" className="text-primary">Dashboard</Link></main>;
}

function AuditWorkspace({title,account,record}:{title:string;account:boolean;record:boolean}){
 const [query,setQuery]=useState(''),[filters,setFilters]=useState<Record<string,string>>(defaults),[sort,setSort]=useState('newest'),[selected,setSelected]=useState<AuditEvent|null>(null),[page,setPage]=useState(1);
 const scope=auditDemo.filter(e=>account?e.kind==='Account':record?e.kind==='Record':true);
 const rows=scope.filter(e=>(!filters.from||e.time.slice(0,10)>=filters.from)&&(!filters.to||e.time.slice(0,10)<=filters.to)&&(['user','module','action','status'] as const).every(k=>filters[k]==='all'||filters[k]===e[k])&&[e.id,e.user,e.role,e.module,e.action,e.reference,e.status].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>sort==='oldest'?a.time.localeCompare(b.time):sort==='user'?a.user.localeCompare(b.user)||b.time.localeCompare(a.time):b.time.localeCompare(a.time));
 const count=(fn:(e:AuditEvent)=>boolean)=>rows.filter(fn).length;
 const metrics:KpiMetric[]=account?[
 {label:'Account events',value:rows.length,detail:'Filtered sample events',icon:Users,tone:'info',accent:true},
 {label:'Successful sign-ins',value:count(e=>e.action==='Sign-in'&&e.status==='Successful'),detail:'Successful authentication',icon:LogIn,tone:'positive',accent:true},
 {label:'Failed sign-ins',value:count(e=>e.action==='Sign-in'&&e.status==='Failed'),detail:'Unsuccessful authentication',icon:ShieldAlert,tone:'danger',accent:true},
 {label:'Access changes',value:count(e=>e.action==='Access changed'),detail:'Role permission updates',icon:ShieldCheck,tone:'structure',accent:true}
 ]:record?[
 {label:'Record events',value:rows.length,detail:'Filtered sample changes',icon:History,tone:'info',accent:true},
 {label:'Created records',value:count(e=>e.action==='Created'),detail:'New sample records',icon:FilePlus,tone:'positive',accent:true},
 {label:'Updated records',value:count(e=>e.action==='Updated'),detail:'Modified sample records',icon:FilePen,tone:'warning',accent:true},
 {label:'Deleted records',value:count(e=>e.action==='Deleted'),detail:'Historical sample removals',icon:FileX,tone:'danger',accent:true}
 ]:[
 {label:'Total events',value:rows.length,detail:'Filtered sample events',icon:Activity,tone:'info',accent:true},
 {label:'Snapshot-day events',value:count(e=>e.time.startsWith(auditSnapshot)),detail:'Dec 2, 2026 · demo',icon:Clock,tone:'positive',accent:true},
 {label:'Account activity',value:count(e=>e.kind==='Account'),detail:'Authentication and access',icon:Users,tone:'structure',accent:true},
 {label:'Record changes',value:count(e=>e.kind==='Record'),detail:'Business record history',icon:FilePen,tone:'warning',accent:true}
 ];
 const fields:ToolbarField[]=[{name:'from',label:'From date',type:'date'},{name:'to',label:'To date',type:'date'},...(['user','module','action','status'] as const).map(k=>({name:k,label:k[0].toUpperCase()+k.slice(1),type:'select' as const,options:options(scope.map(e=>e[k]))}))];
 const pageSize=8,pages=Math.max(1,Math.ceil(rows.length/pageSize)),current=Math.min(page,pages);
 function exportCsv(){const quote=(v:string)=>'"'+v.replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';const csv=[['DEMO — fictional audit events'],['Event ID','Timestamp (ISO)','User','Role','Category','Module','Action','Reference','Status'],...rows.map(e=>[e.id,e.time,e.user,e.role,e.kind,e.module,e.action,e.reference,e.status])].map(row=>row.map(quote).join(',')).join('\r\n');const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='demo-audit-'+(account?'accounts':record?'records':'all')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <><Head title={title}/><main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
 <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-primary">Administration · Demo data</p><h1 className="text-2xl font-semibold tracking-tight">{title}</h1><p className="mt-1 text-sm text-muted-foreground">{account?'Review authentication and access events.':record?'Inspect business record changes and previous values.':'Monitor account and business record activity.'}</p></div><Link href="/dashboard" className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm hover:bg-accent"><ArrowLeft size={16}/>Dashboard</Link></header>
 <KpiGrid metrics={metrics}/>
 <section className="rounded-xl border bg-card"><header className="border-b p-3" aria-label="Activity filters"><TableToolbar search={query} onSearch={v=>{setQuery(v);setPage(1)}} searchPlaceholder="Event, user, module or reference..." fields={fields} filters={filters} defaults={defaults} onFilter={v=>{setFilters(v);setPage(1)}} validate={v=>v.from&&v.to&&v.from>v.to?'Choose a valid date range.':''} sort={sort} defaultSort="newest" onSort={v=>{setSort(v);setPage(1)}} sortOptions={[{value:'newest',label:'Newest first'},{value:'oldest',label:'Oldest first'},{value:'user',label:'User name (A–Z)'}]} actions={<Button variant="outline" className="h-9 px-3 text-xs" onClick={exportCsv}><Download size={15}/>Export CSV</Button>}/></header>
 <div className="overflow-x-auto"><table aria-label={title+' — fictional records, Philippine time'} className="w-full min-w-[850px] text-left text-sm"><thead className="bg-muted/60 text-xs text-muted-foreground"><tr>{['Time / Event','User','Action','Module','Reference','Status','Details'].map(h=><th key={h} scope="col" className="whitespace-nowrap px-4 py-3 font-medium">{h}</th>)}</tr></thead><tbody>{rows.slice((current-1)*pageSize,current*pageSize).map(e=><tr key={e.id} className="border-t hover:bg-muted/20"><td className="whitespace-nowrap px-4 py-3"><p className="text-xs font-medium">{dateLabel(e.time)}</p><p className="mt-1 text-xs text-muted-foreground">{e.id}</p></td><td className="px-4 py-3"><p className="font-medium">{e.user}</p><p className="text-xs text-muted-foreground">{e.role}</p></td><td className="px-4 py-3">{e.action}</td><td className="px-4 py-3">{e.module}</td><td className="whitespace-nowrap px-4 py-3 text-xs">{e.reference}</td><td className="px-4 py-3"><span className={'rounded-md px-2 py-1 text-xs '+(e.status==='Failed'?'bg-red-500/10 text-red-700 dark:text-red-300':'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300')}>{e.status}</span></td><td className="px-4 py-3"><TableRowActions actions={[{label:'View',icon:Eye,description:'View '+e.id,onClick:()=>setSelected(e)}]}/></td></tr>)}{!rows.length&&<tr><td colSpan={7} className="py-12 text-center"><History size={28} className="mx-auto mb-3 text-muted-foreground"/><p className="font-medium">No matching events</p><p className="mt-1 text-xs text-muted-foreground">Adjust search or filters.</p></td></tr>}</tbody></table></div>
 <footer className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs text-muted-foreground"><span>{rows.length} records · Page {current} of {pages}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={current===1} onClick={()=>setPage(current-1)}>Previous</Button><Button size="sm" variant="outline" disabled={current===pages} onClick={()=>setPage(current+1)}>Next</Button></div></footer></section>
 <p className="text-xs text-muted-foreground">Demo only. These fixed fictional events are not collected from real logins, POS transactions or account edits. No sensitive credentials are included.</p>
 {selected&&<Dialog open onOpenChange={v=>{if(!v)setSelected(null)}}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" onInteractOutside={e=>e.preventDefault()} onEscapeKeyDown={e=>e.preventDefault()}><DialogHeader><DialogTitle>Activity details</DialogTitle><DialogDescription>{selected.id} · Fictional read-only record</DialogDescription></DialogHeader><div className="grid grid-cols-2 gap-3 rounded-lg border bg-card p-4">{[['Performed by',selected.user],['Role',selected.role],['Timestamp',dateLabel(selected.time)],['Module',selected.module],['Reference',selected.reference],['Action',selected.action]].map(([k,v])=><div key={k}><p className="text-xs text-muted-foreground">{k}</p><p className="mt-1 break-words text-sm font-medium">{v}</p></div>)}<div><p className="text-xs text-muted-foreground">Event outcome</p><p className="mt-1 text-sm">{selected.status}</p></div><div><p className="text-xs text-muted-foreground">Event type</p><span className={'mt-1 inline-flex rounded-md px-2 py-1 text-xs '+statusStyle(selected)}>{selected.kind}</span></div></div><div className="space-y-3 rounded-lg border p-4"><h3 className="text-sm font-semibold">Changes made</h3>{selected.changes?.length?selected.changes.map(c=><div key={c.field}><p className="mb-2 text-xs font-medium">{c.field}</p><div className="grid grid-cols-2 gap-2"><div className="rounded-md border border-red-500/20 bg-red-500/5 p-3"><p className="text-xs text-red-700 dark:text-red-300">Previous value</p><p className="mt-1 break-words text-sm">{c.before}</p></div><div className="rounded-md border border-emerald-500/20 bg-emerald-500/5 p-3"><p className="text-xs text-emerald-700 dark:text-emerald-300">New value</p><p className="mt-1 break-words text-sm">{c.after}</p></div></div></div>):<p className="text-xs text-muted-foreground">No record field changes for this event.</p>}</div><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Event note</p><p className="mt-1 text-sm">{selected.note}</p></div><div className="flex justify-end"><Button variant="outline" onClick={()=>setSelected(null)}>Close</Button></div></DialogContent></Dialog>}</main></>;
}
