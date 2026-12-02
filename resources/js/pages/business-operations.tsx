import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ArrowUpRight, Boxes, ClipboardCheck, Receipt, ShoppingBag, ShoppingCart } from 'lucide-react';
import { operationGroups } from '@/lib/admin-navigation';
import { previewIncludes, useWorkspacePreview } from '@/lib/workspace-preview';
const icons=[ShoppingCart,Receipt,Boxes,ShoppingBag];
export default function BusinessOperations() {
    const {role}=useWorkspacePreview();
    return <><Head title="Business Operations"/><main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
        <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-primary">Operations · UI preview</p><h1 className="text-2xl font-semibold tracking-tight">Business Operations</h1><p className="mt-1 text-sm text-muted-foreground">Access and oversee your business operations.</p></div><Link href="/dashboard" className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm hover:bg-accent"><ArrowLeft size={16}/>Dashboard</Link></header>
        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{operationGroups.map((group,index)=>{
            const Icon=icons[index];
            const links=group.links.filter(link=>previewIncludes(role,link.href));
            if(!links.length)return null;
            return <article key={group.title} className="flex min-w-0 flex-col rounded-xl border bg-card p-4"><span className="mb-3 grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"><Icon size={21}/></span><h2 className="font-semibold">{group.title}</h2><p className="mt-1 mb-4 text-xs leading-relaxed text-muted-foreground">{group.description}</p><div className="mt-auto space-y-1 border-t pt-3">{links.map(link=><Link key={link.href} href={link.href} className="flex items-center justify-between gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent">{link.label}<ArrowUpRight size={14} className="shrink-0 text-muted-foreground"/></Link>)}</div></article>;
        })}</section>
        {previewIncludes(role,'/approvals')&&<Link href="/approvals" className="flex items-center gap-3 rounded-lg border bg-card p-4 hover:bg-accent"><ClipboardCheck size={20} className="text-primary"/><div className="flex-1"><p className="text-sm font-semibold">Approval requests</p><p className="mt-1 text-xs text-muted-foreground">Review planned operational approval workflows.</p></div><ArrowUpRight size={16}/></Link>}
        <p className="text-xs text-muted-foreground">Navigation preview. Operational pages retain their current implementation status.</p>
    </main></>;
}
BusinessOperations.layout={breadcrumbs:[{title:'Business Operations',href:'/business-operations'}]};
