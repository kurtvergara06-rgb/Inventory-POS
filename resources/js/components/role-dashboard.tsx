import KpiGrid from '@/components/kpi-grid';
import type { KpiMetric } from '@/components/kpi-grid';
import { Head, Link } from '@inertiajs/react';
import { ArrowUpRight, Boxes, ClipboardList, Package, Receipt, ShoppingCart, Wallet, TriangleAlert, PackageX } from 'lucide-react';
import {reportData,cashierOverview,money,sum} from '@/lib/connected-reports';
import {expectedCash} from '@/lib/branch-demo';
import {load as loadPurchasing,openOrder} from '@/lib/purchasing-demo';
import type { PreviewRole } from '@/lib/workspace-preview';

export default function RoleDashboard({role}:{role: PreviewRole}) {
    const cashier=role==='Cashier';
    const data=reportData(),shift=cashier?cashierOverview():null;
    const sales=shift?data.sales.filter(s=>s.sessionId===shift.session.id&&s.cashierId===shift.cashier.id):[];
    const gross=sum(sales,s=>s.totalCents),purchasing=loadPurchasing(),products=data.products.filter(p=>p.active!==false);
    const metrics:KpiMetric[]=cashier?[
        {label:'Shift sales',value:money(gross),detail:'Completed sales before refunds',icon:Wallet,tone:'positive'},
        {label:'Shift transactions',value:sales.length,detail:'Selected cashier and register shift',icon:Receipt,tone:'info'},
        {label:'Expected drawer cash',value:shift?money(expectedCash(shift.session)):'—',detail:'Includes recorded cash movements and refunds',icon:ShoppingCart,tone:'structure'},
        {label:'Register',value:shift?shift.register.code:'No open shift',detail:shift?shift.cashier.name:'Open or resume a shift in POS',icon:ClipboardList,tone:'info'},
    ]:[
        {label:'Active products',value:products.length,detail:'Current catalog',icon:Package,tone:'info'},
        {label:'Low stock',value:products.filter(p=>p.stock>0&&p.stock<=(p.reorderLevel??10)).length,detail:'At configured reorder level',icon:TriangleAlert,tone:'warning'},
        {label:'Out of stock',value:products.filter(p=>p.stock===0).length,detail:'Current recorded availability',icon:PackageX,tone:'danger'},
        {label:'Pending receiving',value:purchasing.orders.filter(o=>openOrder(purchasing,o)).length,detail:'Approved orders awaiting units (includes sample orders)',icon:ClipboardList,tone:'warning'},
    ];
    const links=cashier?[{title:'Open cashier terminal',href:'/pos',Icon:ShoppingCart},{title:'Sales transactions preview',href:'/sales',Icon:Receipt},{title:'Returns preview',href:'/returns',Icon:ClipboardList}]:[{title:'Products',href:'/products',Icon:Package},{title:'Stock overview',href:'/inventory',Icon:Boxes},{title:'Stock movements',href:'/stock-movements',Icon:ClipboardList},{title:'Purchase requests',href:'/purchase-requests',Icon:ClipboardList},{title:'Receiving',href:'/receiving',Icon:Package}];
    return <><Head title={role+' workspace'}/><div className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6"><header><p className="mb-1 text-xs font-semibold tracking-wide text-primary uppercase">Workspace preview · Demo data</p><h1 className="text-2xl font-semibold tracking-tight">{role} workspace</h1><p className="mt-1 text-sm text-muted-foreground">{cashier?'Checkout and daily cashier activities.':'Stock availability and warehouse operations.'}</p></header><KpiGrid metrics={metrics}/><section className="rounded-lg border bg-card p-4"><h2 className="mb-3 text-sm font-semibold">Quick actions</h2><div className="grid gap-2 sm:grid-cols-2">{links.map(({title,href,Icon})=><Link key={href} href={href} className="flex items-center gap-3 rounded-md border p-4 text-sm font-medium hover:bg-accent"><Icon size={20} className="text-primary"/><span className="flex-1">{title}</span><ArrowUpRight size={15}/></Link>)}</div></section><p className="text-xs text-muted-foreground">Connected demo records. This workspace selector changes presentation only; it does not enforce permissions or change your account.</p></div></>;
}
