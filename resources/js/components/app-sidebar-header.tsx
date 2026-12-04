import { router, usePage } from '@inertiajs/react';
import { ArrowUpRight, Bell, CheckCheck, CircleAlert, CircleHelp, Package, Truck, Zap, BookOpen, Keyboard, ShoppingCart, ClipboardList, ArrowLeftRight, Users, ShieldCheck, Building2, History, Settings } from 'lucide-react';
import { useState } from 'react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { previewIncludes, roles, useWorkspacePreview } from '@/lib/workspace-preview';
import type { PreviewRole } from '@/lib/workspace-preview';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

const quickActions = [
    {label:'Open cashier terminal',href:'/pos',Icon:ShoppingCart},
    {label:'Manage products',href:'/products',Icon:Package},
    {label:'Receive stock',href:'/receiving',Icon:Truck},
    {label:'Stock transfers',href:'/stock-movements/transfers',permission:'/stock-movements',Icon:ArrowLeftRight},
    {label:'Stock adjustments',href:'/stock-movements/adjustments',permission:'/stock-movements',Icon:ClipboardList},
    {label:'Purchase requests',href:'/purchase-requests',Icon:ClipboardList},
    {label:'Purchase orders',href:'/purchase-orders',Icon:ClipboardList},
    {label:'Manage users',href:'/team',Icon:Users},
    {label:'Sales transactions',href:'/sales',Icon:ClipboardList},
];
const sampleAlerts = [
    {id:'low-stock',title:'Low stock reminder',detail:'Sample items have reached their reorder threshold.',href:'/inventory',Icon:CircleAlert,tone:'text-amber-500'},
    {id:'receiving',title:'Receiving reminder',detail:'A sample inbound delivery is awaiting review.',href:'/receiving',Icon:Truck,tone:'text-primary'},
    {id:'catalog',title:'Catalog review',detail:'Review sample product information.',href:'/products',Icon:Package,tone:'text-primary'},
    {id:'sales',title:'Sales review',detail:'Review the sample transaction workspace.',href:'/sales',Icon:Package,tone:'text-primary'},
];
const adminAlerts = [
    {id:'registration',title:'Registration review',detail:'Review sample employee registration requests.',href:'/team/pending',Icon:Users,tone:'text-amber-500'},
    {id:'access-review',title:'Access review',detail:'Review demo role permissions.',href:'/team/roles',Icon:ShieldCheck,tone:'text-primary'},
    {id:'register-review',title:'Register reconciliation',detail:'Review sample register sessions.',href:'/branches/sessions',Icon:Building2,tone:'text-primary'},
];
const iconButton='relative grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring';

export function AppSidebarHeader({breadcrumbs=[]}:{breadcrumbs?:BreadcrumbItemType[]}) {
    const {role,setRole}=useWorkspacePreview();
    const page=usePage();
    const fallbackTitle=typeof page.props.title==='string'?page.props.title:'';
    const [help,setHelp]=useState<'guide'|'shortcuts'|null>(null);
    const [read,setRead]=useState<string[]>([]);
    const alerts=(role==='Administrator'?adminAlerts:sampleAlerts).filter(alert=>previewIncludes(role,alert.href));
    const unread=alerts.some(alert=>!read.includes(alert.id));
    const adminActions=[{label:'Manage users',href:'/team',Icon:Users},{label:'Manage branches',href:'/branches',Icon:Building2},{label:'Review register sessions',href:'/branches/sessions',Icon:ClipboardList},{label:'View audit logs',href:'/audit-logs',Icon:History},{label:'Business settings',href:'/business-settings',Icon:Settings}];
    const actions=role==='Administrator'?adminActions:quickActions.filter(action=>previewIncludes(role,action.permission??action.href)).map(action=>({...action,label:role==='Manager'&&action.href==='/products'?'View products':role==='Manager'&&action.href==='/stock-movements/transfers'?'Review stock transfers':role==='Manager'&&action.href==='/stock-movements/adjustments'?'Review stock adjustments':role==='Cashier'&&action.href==='/sales'?'My transactions preview':action.label}));
    return <>
        <header className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-sidebar-border/50 px-3 py-2 md:px-4">
            <div className="flex min-w-0 items-center gap-2">
                <SidebarTrigger className="-ml-1 shrink-0"/>
                <div className="min-w-0 truncate">{breadcrumbs.length?<Breadcrumbs breadcrumbs={breadcrumbs}/>:<span className="text-sm font-medium">{fallbackTitle}</span>}</div>
            </div>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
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
                    <DropdownMenuTrigger asChild><button type="button" className={iconButton} aria-label="Quick actions" title="Quick actions"><Zap size={18}/></button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end" sideOffset={10} className="w-60"><DropdownMenuLabel>Quick actions</DropdownMenuLabel><DropdownMenuSeparator/>{actions.map(({label,href,Icon})=><DropdownMenuItem key={href} onSelect={()=>router.visit(href)}><Icon size={16}/>{label}<ArrowUpRight className="ml-auto" size={13}/></DropdownMenuItem>)}</DropdownMenuContent>
                </DropdownMenu>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild><button type="button" className={iconButton} aria-label="Help and shortcuts" title="Help and shortcuts"><CircleHelp size={18}/></button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end" sideOffset={10} className="w-56"><DropdownMenuLabel>Help & shortcuts</DropdownMenuLabel><DropdownMenuSeparator/><DropdownMenuItem onSelect={()=>setHelp('guide')}><BookOpen size={16}/>User guide</DropdownMenuItem><DropdownMenuItem onSelect={()=>setHelp('shortcuts')}><Keyboard size={16}/>Keyboard shortcuts</DropdownMenuItem></DropdownMenuContent>
                </DropdownMenu>
                <span className="mx-1 h-6 w-px bg-border"/>
                <label className="flex items-center gap-2 text-xs text-muted-foreground"><span className="hidden xl:inline">UI preview</span><select aria-label="Preview workspace role (not actual permissions)" value={role} onChange={event=>{setRole(event.target.value as PreviewRole);router.visit('/dashboard')}} className="max-w-[116px] rounded-md border bg-card px-2 py-1.5 text-xs text-foreground sm:max-w-[160px]">{roles.map(option=><option key={option}>{option}</option>)}</select></label>
            </div>
        </header>
        <Dialog open={help!==null} onOpenChange={open=>{if(!open)setHelp(null)}}><DialogContent><DialogHeader><DialogTitle>{help==='guide'?'User guide':'Keyboard shortcuts'}</DialogTitle><DialogDescription>Precision Commerce · UI preview</DialogDescription></DialogHeader>{help==='guide'?<div className="space-y-3 text-sm text-muted-foreground"><p>Use the sidebar to open the modules available in your selected workspace preview.</p><p>Quick actions open frequently used pages. Notifications link to relevant workspaces and currently contain demo alerts only.</p><p>Business records and payments are not connected yet. Appearance preferences remain in account settings.</p></div>:<div className="space-y-3 text-sm"><div className="flex justify-between"><span>Close dialog</span><kbd className="rounded border px-2">Esc</kbd></div><div className="flex justify-between"><span>Navigate controls</span><kbd className="rounded border px-2">Tab</kbd></div>{role!=='Administrator'&&previewIncludes(role,'/pos')&&<><div className="flex justify-between"><span>POS product search</span><kbd className="rounded border px-2">F2</kbd></div><div className="flex justify-between"><span>POS payment preview</span><kbd className="rounded border px-2">F9</kbd></div></>}</div>}</DialogContent></Dialog>
    </>;
}
