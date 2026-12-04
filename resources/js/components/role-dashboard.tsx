import KpiGrid from '@/components/kpi-grid';
import type { KpiMetric } from '@/components/kpi-grid';
import { Head, Link } from '@inertiajs/react';
import { ArrowUpRight, Boxes, ClipboardList, Package, Receipt, ShoppingCart, Wallet, TriangleAlert, PackageX } from 'lucide-react';
import type { PreviewRole } from '@/lib/workspace-preview';

export default function RoleDashboard({role}:{role: PreviewRole}) {
    const cashier=role==='Cashier';
    const metrics: KpiMetric[]=cashier?[
        {label:'My sample sales',value:'₱8,450',detail:'Illustrative shift revenue',icon:Wallet,tone:'positive',accent:true},
        {label:'My transactions',value:24,detail:'Illustrative shift transactions',icon:Receipt,tone:'info',accent:true},
        {label:'Average sale',value:'₱352.08',detail:'Sample revenue per transaction',icon:ShoppingCart,tone:'structure',accent:true},
        {label:'Register',value:'01',detail:'Demo register identifier',icon:ClipboardList,tone:'info',accent:true},
    ]:[
        {label:'Sample products',value:248,detail:'Illustrative product catalog',icon:Package,tone:'info',accent:true},
        {label:'Low stock',value:12,detail:'Below reorder level · demo',icon:TriangleAlert,tone:'warning',accent:true},
        {label:'Out of stock',value:8,detail:'Unavailable products · demo',icon:PackageX,tone:'danger',accent:true},
        {label:'Pending receiving',value:3,detail:'Illustrative inbound deliveries',icon:ClipboardList,tone:'warning',accent:true},
    ];
    const links=cashier?[{title:'Open cashier terminal',href:'/pos',Icon:ShoppingCart},{title:'Sales transactions preview',href:'/sales',Icon:Receipt},{title:'Returns preview',href:'/returns',Icon:ClipboardList}]:[{title:'Products',href:'/products',Icon:Package},{title:'Stock overview',href:'/inventory',Icon:Boxes},{title:'Stock movements',href:'/stock-movements',Icon:ClipboardList},{title:'Purchase requests',href:'/purchase-requests',Icon:ClipboardList},{title:'Receiving',href:'/receiving',Icon:Package}];
    return <><Head title={role+' workspace'}/><div className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6"><header><p className="mb-1 text-xs font-semibold tracking-wide text-primary uppercase">Workspace preview · Demo data</p><h1 className="text-2xl font-semibold tracking-tight">{role} workspace</h1><p className="mt-1 text-sm text-muted-foreground">{cashier?'Checkout and daily cashier activities.':'Stock availability and warehouse operations.'}</p></header><KpiGrid metrics={metrics}/><section className="rounded-lg border bg-card p-4"><h2 className="mb-3 text-sm font-semibold">Quick actions</h2><div className="grid gap-2 sm:grid-cols-2">{links.map(({title,href,Icon})=><Link key={href} href={href} className="flex items-center gap-3 rounded-md border p-4 text-sm font-medium hover:bg-accent"><Icon size={20} className="text-primary"/><span className="flex-1">{title}</span><ArrowUpRight size={15}/></Link>)}</div></section><p className="text-xs text-muted-foreground">Fictional figures. This workspace selector changes presentation only; it does not enforce permissions or change your account.</p></div></>;
}
