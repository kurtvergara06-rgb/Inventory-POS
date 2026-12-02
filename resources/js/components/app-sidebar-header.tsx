import { Link, router, usePage } from '@inertiajs/react';
import { ArrowUpRight, Bell, Check, CheckCheck, CircleAlert, Monitor, Moon, Package, Search, Sun, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useAppearance } from '@/hooks/use-appearance';
import { previewIncludes, roles, useWorkspacePreview } from '@/lib/workspace-preview';
import type { PreviewRole } from '@/lib/workspace-preview';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

const destinations = [
    ['Dashboard','/dashboard'],['Point of Sale','/pos'],['Sales Transactions','/sales'],['Returns & Refunds','/returns'],['Customers','/customers'],
    ['Products','/products'],['Categories','/categories'],['Stock Management','/inventory'],['Stock Count','/stock-count'],['Batches','/batches'],['Stock Movements','/stock-movements'],['Warehouses','/warehouses'],
    ['Purchase Orders','/purchase-orders'],['Receiving','/receiving'],['Suppliers','/suppliers'],['Sales Reports','/sales-reports'],['Inventory Reports','/inventory-reports'],['Profit Reports','/profit-reports'],['Branches','/branches'],['Users & Permissions','/team'],['Audit Logs','/audit-logs'],
];
const sampleAlerts = [
    {id:'low-stock',title:'Low stock reminder',detail:'Sample items have reached their reorder threshold.',href:'/inventory',Icon:CircleAlert,tone:'text-amber-500'},
    {id:'receiving',title:'Receiving reminder',detail:'A sample inbound delivery is awaiting review.',href:'/receiving',Icon:Truck,tone:'text-primary'},
    {id:'catalog',title:'Catalog review',detail:'Review sample product information.',href:'/products',Icon:Package,tone:'text-primary'},
    {id:'sales',title:'Sales review',detail:'Review the sample transaction workspace.',href:'/sales',Icon:Package,tone:'text-primary'},
];
const iconButton='relative grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring';

export function AppSidebarHeader({breadcrumbs=[]}:{breadcrumbs?:BreadcrumbItemType[]}) {
    const {role,setRole}=useWorkspacePreview();
    const {appearance,updateAppearance,resolvedAppearance}=useAppearance();
    const page=usePage();
    const fallbackTitle=typeof page.props.title==='string'?page.props.title:'';
    const [searchOpen,setSearchOpen]=useState(false);
    const [query,setQuery]=useState('');
    const [read,setRead]=useState<string[]>([]);
    const alerts=sampleAlerts.filter(alert=>previewIncludes(role,alert.href));
    const unread=alerts.some(alert=>!read.includes(alert.id));
    const results=destinations.filter(([label,path])=>previewIncludes(role,path)&&label.toLowerCase().includes(query.trim().toLowerCase()));
    useEffect(()=>{
        const handler=(event:KeyboardEvent)=>{
            if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();setQuery('');setSearchOpen(open=>!open);}
        };
        window.addEventListener('keydown',handler);
        return ()=>window.removeEventListener('keydown',handler);
    },[]);
    const ThemeIcon=resolvedAppearance==='dark'?Moon:Sun;
    return <>
        <header className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-sidebar-border/50 px-3 py-2 md:px-4">
            <div className="flex min-w-0 items-center gap-2">
                <SidebarTrigger className="-ml-1 shrink-0"/>
                <div className="min-w-0 truncate">{breadcrumbs.length?<Breadcrumbs breadcrumbs={breadcrumbs}/>:<span className="text-sm font-medium">{fallbackTitle}</span>}</div>
            </div>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                <button type="button" aria-label="Quick search" title="Quick search (Ctrl+K)" onClick={()=>{setQuery('');setSearchOpen(true)}} className="flex h-9 items-center gap-2 rounded-md px-2 text-muted-foreground hover:bg-accent hover:text-foreground lg:border lg:bg-card lg:px-3"><Search size={17}/><span className="hidden text-xs lg:inline">Search</span><kbd className="hidden rounded border px-1 text-[10px] xl:inline">Ctrl K</kbd></button>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild><button type="button" aria-label={unread?'Notifications, unread demo alerts':'Notifications'} title="Notifications" className={iconButton}><Bell size={18}/>{unread&&<span className="absolute right-1.5 top-1.5 size-2 rounded-full border border-background bg-emerald-500"/>}</button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end" sideOffset={10} className="w-[min(340px,calc(100vw-24px))] p-0">
                        <div className="flex items-center justify-between gap-2 p-3"><div><p className="text-sm font-semibold">Notifications</p><p className="text-[11px] text-muted-foreground">Demo alerts · not live</p></div><button type="button" disabled={!unread} onClick={()=>setRead(old=>[...new Set([...old,...alerts.map(a=>a.id)])])} className="flex items-center gap-1 text-xs text-primary disabled:opacity-40"><CheckCheck size={14}/>Mark all read</button></div>
                        <DropdownMenuSeparator className="m-0"/>
                        {alerts.map(({id,title,detail,href,Icon,tone})=><DropdownMenuItem key={id} onSelect={()=>{setRead(old=>[...new Set([...old,id])]);router.visit(href)}} className="items-start gap-3 rounded-none p-3"><span className={'rounded-md bg-muted p-2 '+tone}><Icon size={16}/></span><span className="min-w-0 flex-1"><span className="block text-xs font-medium">{title}</span><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{detail}</span></span>{!read.includes(id)&&<span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"/>}</DropdownMenuItem>)}
                        {!alerts.length&&<p className="p-6 text-center text-sm text-muted-foreground">No demo alerts for this workspace.</p>}
                    </DropdownMenuContent>
                </DropdownMenu>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild><button type="button" className={iconButton} aria-label="Appearance" title="Appearance"><ThemeIcon size={18}/></button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end"><DropdownMenuLabel>Appearance</DropdownMenuLabel><DropdownMenuSeparator/>{([{mode:'light',label:'Light',Icon:Sun},{mode:'dark',label:'Dark',Icon:Moon},{mode:'system',label:'System',Icon:Monitor}] as const).map(({mode,label,Icon})=><DropdownMenuItem key={mode} onSelect={()=>updateAppearance(mode)}><Icon size={16}/>{label}{appearance===mode&&<Check className="ml-auto" size={14}/>}</DropdownMenuItem>)}</DropdownMenuContent>
                </DropdownMenu>
                <span className="mx-1 h-6 w-px bg-border"/>
                <label className="flex items-center gap-2 text-xs text-muted-foreground"><span className="hidden xl:inline">UI preview</span><select aria-label="Preview workspace role (not actual permissions)" value={role} onChange={event=>{setRole(event.target.value as PreviewRole);router.visit('/dashboard')}} className="max-w-[116px] rounded-md border bg-card px-2 py-1.5 text-xs text-foreground sm:max-w-[160px]">{roles.map(option=><option key={option}>{option}</option>)}</select></label>
                {previewIncludes(role,'/pos')&&<Link href="/pos" className="hidden items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent xl:inline-flex">Point of sale <ArrowUpRight size={14}/></Link>}
            </div>
        </header>
        <Dialog open={searchOpen} onOpenChange={setSearchOpen}><DialogContent className="gap-3"><DialogHeader><DialogTitle>Quick search</DialogTitle><DialogDescription>Find pages available in the selected preview workspace.</DialogDescription></DialogHeader><label className="flex items-center gap-2 rounded-md border bg-card px-3"><Search size={17} className="text-muted-foreground"/><input autoFocus aria-label="Search pages" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search modules..." className="h-10 w-full bg-transparent text-sm outline-none"/></label><div className="max-h-72 overflow-y-auto">{results.map(([label,href])=><Link key={href} href={href} onClick={()=>setSearchOpen(false)} className="flex items-center justify-between rounded-md px-3 py-2.5 text-sm hover:bg-accent">{label}<ArrowUpRight size={14} className="text-muted-foreground"/></Link>)}{!results.length&&<p className="py-6 text-center text-sm text-muted-foreground">No matching pages.</p>}</div><p className="text-[11px] text-muted-foreground">Ctrl / Cmd + K to open · Esc to close</p></DialogContent></Dialog>
    </>;
}
