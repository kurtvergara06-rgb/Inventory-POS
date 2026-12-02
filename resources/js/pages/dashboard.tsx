import { Head, Link } from '@inertiajs/react';
import { animate } from 'animejs';
import { ArrowDownRight, ArrowUpRight, Boxes, CircleAlert, Package, ShoppingCart, Wallet } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useWorkspacePreview } from '@/lib/workspace-preview';
import RoleDashboard from '@/components/role-dashboard';
import { dashboard } from '@/routes';

const metrics = [
    { label: 'Total revenue', value: '₱128,450', change: '+12.8%', icon: Wallet, alert: false },
    { label: 'Transactions', value: '1,284', change: '+8.2%', icon: ShoppingCart, alert: false },
    { label: 'Active products', value: '248', change: '+6 items', icon: Package, alert: false },
    { label: 'Low stock', value: '12', change: 'Needs attention', icon: CircleAlert, alert: true },
];
const week = [{day:'Mon',sales:12400},{day:'Tue',sales:18800},{day:'Wed',sales:15250},{day:'Thu',sales:22500},{day:'Fri',sales:19300},{day:'Sat',sales:24800},{day:'Sun',sales:15400}];
const prior = [{day:'Mon',sales:11200},{day:'Tue',sales:14500},{day:'Wed',sales:13900},{day:'Thu',sales:18100},{day:'Fri',sales:16800},{day:'Sat',sales:20800},{day:'Sun',sales:14300}];
const transactions = [
    {id:'POS-01284',customer:'Walk-in customer',time:'10:42 AM',payment:'Cash',amount:'₱1,250.00'},
    {id:'POS-01283',customer:'Sample customer A',time:'10:35 AM',payment:'Card',amount:'₱845.00'},
    {id:'POS-01282',customer:'Walk-in customer',time:'10:18 AM',payment:'Cash',amount:'₱2,380.00'},
];
const stock = [{name:'In stock',count:228,color:'#059669'},{name:'Low stock',count:12,color:'#f59e0b'},{name:'Out of stock',count:8,color:'#f87171'}];

function BusinessDashboard() {
    const panel = useRef<HTMLDivElement>(null);
    const [period,setPeriod] = useState('current');
    useEffect(() => {
        if (!panel.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const motion = animate(panel.current, { opacity: [0,1], y:[8,0], duration:280 });
        return () => { motion.revert(); };
    }, []);
    const data = period === 'current' ? week : prior;
    return (
        <>
            <Head title="Dashboard" />
            <main ref={panel} className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div><div className="mb-1 flex items-center gap-2"><span className="text-xs font-semibold tracking-wide text-primary uppercase">Overview</span><span className="rounded border border-amber-500/40 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">Demo data</span></div><h1 className="text-2xl font-semibold tracking-tight">Business overview</h1><p className="mt-1 text-sm text-muted-foreground">Monitor sales, inventory and daily operations.</p></div>
                    <Link href="/pos" className="inline-flex items-center gap-2 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground">New sale <ArrowUpRight size={15}/></Link>
                </header>
                <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Illustrative business metrics">
                    {metrics.map(({label,value,change,icon:Icon,alert}) => <article key={label} className="rounded-lg border bg-card p-4"><div className="flex items-center justify-between gap-2 text-sm text-muted-foreground"><span>{label}</span><span className="rounded-md bg-muted p-1.5"><Icon size={16}/></span></div><div className="mt-3 text-2xl font-semibold tracking-tight tabular-nums">{value}</div><p className={'mt-2 flex items-center gap-1 text-xs '+(alert?'text-amber-700 dark:text-amber-300':'text-primary')}>{alert?<ArrowDownRight size={13}/>:<ArrowUpRight size={13}/>} {change}</p></article>)}
                </section>
                <section className="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
                    <article className="min-w-0 rounded-lg border bg-card p-4">
                        <div className="mb-4 flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-sm font-semibold">Revenue trend</h2><p className="mt-1 text-xs text-muted-foreground">Illustrative weekly sales</p></div><select aria-label="Revenue period" value={period} onChange={e=>setPeriod(e.target.value)} className="rounded-md border bg-background px-2 py-1.5 text-xs"><option value="current">This week</option><option value="prior">Last week</option></select></div>
                        <div className="h-48 w-full"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{top:8,right:8,left:0,bottom:0}}><defs><linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#059669" stopOpacity={0.28}/><stop offset="100%" stopColor="#059669" stopOpacity={0.02}/></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3"/><XAxis dataKey="day" tick={{fill:'var(--muted-foreground)',fontSize:11}} axisLine={false} tickLine={false}/><YAxis width={42} tickFormatter={v=>'₱'+Math.round(Number(v)/1000)+'k'} tick={{fill:'var(--muted-foreground)',fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:'var(--card)',border:'1px solid var(--border)',borderRadius:8,color:'var(--foreground)',fontSize:12}} labelStyle={{color:'var(--foreground)'}}/><Area type="monotone" dataKey="sales" name="Revenue" stroke="#059669" strokeWidth={2} fill="url(#revenueFill)" isAnimationActive={false}/></AreaChart></ResponsiveContainer></div>
                    </article>
                    <article className="rounded-lg border bg-card p-4"><h2 className="text-sm font-semibold">Inventory health</h2><p className="mt-1 text-xs text-muted-foreground">Sample product availability</p><div className="my-4 flex items-center gap-4"><div className="grid size-24 shrink-0 place-items-center rounded-full" style={{background:'conic-gradient(#059669 0 91.94%, #f59e0b 91.94% 96.77%, #f87171 96.77% 100%)'}}><div className="grid size-[76px] place-content-center rounded-full bg-card text-center"><span className="text-xl font-semibold">248</span><span className="text-[10px] text-muted-foreground">Products</span></div></div><div className="flex-1 space-y-3">{stock.map(item=><div key={item.name} className="flex items-center justify-between gap-2 text-xs"><span className="flex items-center gap-2 text-muted-foreground"><span className="size-2 rounded-full" style={{background:item.color}}/>{item.name}</span><span className="font-medium tabular-nums">{item.count}</span></div>)}</div></div><Link href="/inventory" className="flex items-center justify-between border-t pt-3 text-xs font-medium text-primary">View inventory <ArrowUpRight size={14}/></Link></article>
                </section>
                <section className="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
                    <article className="min-w-0 overflow-hidden rounded-lg border bg-card"><div className="border-b px-4 py-3"><h2 className="text-sm font-semibold">Recent transactions</h2><p className="mt-1 text-xs text-muted-foreground">Example records — no actual payments</p></div><div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-xs"><thead className="bg-muted/40 text-muted-foreground"><tr>{['Reference','Customer','Time','Payment','Amount'].map(label=><th key={label} scope="col" className="px-4 py-2.5 font-medium">{label}</th>)}</tr></thead><tbody>{transactions.map(t=><tr key={t.id} className="border-t"><td className="px-4 py-3 font-medium">{t.id}</td><td className="px-4 py-3">{t.customer}</td><td className="px-4 py-3 text-muted-foreground">{t.time}</td><td className="px-4 py-3">{t.payment}</td><td className="px-4 py-3 font-medium tabular-nums">{t.amount}</td></tr>)}</tbody></table></div></article>
                    <article className="rounded-lg border bg-card p-4"><h2 className="mb-3 text-sm font-semibold">Quick actions</h2>{[{label:'Browse products',href:'/products',Icon:Package},{label:'Review inventory',href:'/inventory',Icon:Boxes},{label:'Open checkout',href:'/pos',Icon:ShoppingCart}].map(({label,href,Icon})=><Link key={href} href={href} className="mb-2 flex items-center gap-3 rounded-md border px-3 py-2.5 text-xs font-medium hover:bg-accent"><Icon size={16} className="text-primary"/><span className="flex-1">{label}</span><ArrowUpRight size={13} className="text-muted-foreground"/></Link>)}</article>
                </section>
                <p className="text-xs text-muted-foreground">Design preview only. All metrics and transactions shown are fictional and are not stored in the database.</p>
            </main>
        </>
    );
}
export default function Dashboard() {
    const { role } = useWorkspacePreview();
    return role === 'Administrator' || role === 'Manager' ? <BusinessDashboard /> : <RoleDashboard role={role} />;
}
Dashboard.layout = { breadcrumbs: [{ title: 'Dashboard', href: dashboard() }] };
