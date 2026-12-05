import { Head, Link } from '@inertiajs/react';
import { ArrowUpRight, Building2, ClipboardCheck, History, Settings, ShieldCheck, UserPlus, Users } from 'lucide-react';
import KpiGrid from '@/components/kpi-grid';
import {loadAccounts,loadBranches} from '@/lib/branch-demo';
import type { KpiMetric } from '@/components/kpi-grid';

const activities = [
    {title:'User account created',detail:'Administrator · Users & Permissions',time:'10:30 AM',Icon:UserPlus},
    {title:'Role permissions updated',detail:'Administrator · Access Control',time:'9:45 AM',Icon:ShieldCheck},
    {title:'Branch configuration updated',detail:'Administrator · Branches',time:'9:15 AM',Icon:Building2},
];
const actions=[
    {label:'Users & permissions',href:'/team',Icon:ShieldCheck},
    {label:'Branches',href:'/branches',Icon:Building2},
    {label:'Audit logs',href:'/audit-logs',Icon:History},
    {label:'Account settings',href:'/settings/profile',Icon:Settings},
];

export default function AdminDashboard() {
    const accounts=loadAccounts(),branches=loadBranches().branches;
    const metrics:KpiMetric[]=[{label:'Active users',value:accounts.filter(a=>a.status==='Active').length,detail:'Demo team accounts',icon:Users,tone:'info'},{label:'Default roles',value:4,detail:'Business role templates',icon:ShieldCheck,tone:'structure'},{label:'Active branches',value:branches.filter(b=>b.status==='Active').length,detail:'Configured demo locations',icon:Building2,tone:'positive'},{label:'Pending registrations',value:accounts.filter(a=>a.status==='Pending').length,detail:'Demo account requests',icon:ClipboardCheck,tone:'warning'}];
    return <>
        <Head title="Administration overview"/>
        <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div><div className="mb-1 flex items-center gap-2"><span className="text-xs font-semibold tracking-wide text-primary uppercase">Administration</span><span className="rounded border border-amber-500/40 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">Demo data</span></div><h1 className="text-2xl font-semibold tracking-tight">Administration overview</h1><p className="mt-1 text-sm text-muted-foreground">Manage business access, configuration and system activity.</p></div>
                <Link href="/team" className="inline-flex items-center gap-2 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground"><Users size={16}/>Manage users<ArrowUpRight size={15}/></Link>
            </header>
            <KpiGrid metrics={metrics}/>
            <section className="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
                <article className="rounded-lg border bg-card">
                    <header className="flex items-center justify-between gap-2 border-b p-4"><div><h2 className="text-sm font-semibold">Recent system activity</h2><p className="mt-1 text-xs text-muted-foreground">Illustrative audit events</p></div><Link href="/audit-logs" className="inline-flex items-center gap-1 text-xs font-medium text-primary">View audit logs<ArrowUpRight size={14}/></Link></header>
                    <div className="divide-y">{activities.map(({title,detail,time,Icon})=><div key={title} className="flex items-center gap-3 px-4 py-3"><span className="grid size-9 shrink-0 place-items-center rounded-md bg-muted text-primary"><Icon size={17}/></span><div className="min-w-0 flex-1"><p className="text-sm font-medium">{title}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div><span className="shrink-0 text-xs tabular-nums text-muted-foreground">{time}</span></div>)}</div>
                </article>
                <article className="rounded-lg border bg-card p-4"><h2 className="mb-1 text-sm font-semibold">Quick actions</h2><p className="mb-3 text-xs text-muted-foreground">Administration workspaces</p><div className="space-y-2">{actions.map(({label,href,Icon})=><Link key={href} href={href} className="flex items-center gap-3 rounded-md border px-3 py-2.5 text-xs font-medium hover:bg-accent"><Icon size={16} className="text-primary"/><span className="flex-1">{label}</span><ArrowUpRight size={14} className="text-muted-foreground"/></Link>)}</div></article>
            </section>
            <section className="rounded-lg border bg-card p-4"><h2 className="text-sm font-semibold">Access overview</h2><p className="mt-1 text-xs text-muted-foreground">Four default role templates · permissions are not enforced by this preview</p><div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{[{name:'Administrator',detail:'Business administration'},{name:'Manager',detail:'Operations and approvals'},{name:'Inventory Officer',detail:'Stock and receiving'},{name:'Cashier',detail:'Checkout and sales'}].map(item=><div key={item.name} className="rounded-md border p-3"><p className="text-sm font-medium">{item.name}</p><p className="mt-1 text-xs text-muted-foreground">{item.detail}</p></div>)}</div></section>
            <p className="text-xs text-muted-foreground">Design preview only. Users, branches, registrations and audit events shown here are fictional. Actual account administration and RBAC are not implemented.</p>
        </main>
    </>;
}
