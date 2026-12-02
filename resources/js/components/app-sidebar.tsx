import { Link } from '@inertiajs/react';
import { useState } from 'react';
import { ArrowLeftRight, Boxes, Building2, ChartNoAxesCombined, ChartPie, ChevronDown, History, LayoutGrid, Package, PackageCheck, Receipt, RotateCcw, ShoppingBag, ShoppingCart, Truck, Users, Wallet, Warehouse, Settings, BriefcaseBusiness, ClipboardCheck } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavUser } from '@/components/nav-user';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, useSidebar } from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { adminSection, isOperation } from '@/lib/admin-navigation';
import { inventorySection } from '@/lib/inventory-navigation';
import { previewIncludes, useWorkspacePreview } from '@/lib/workspace-preview';

type Item = { title: string; href: string; icon: LucideIcon };
type Group = { title: string; icon: LucideIcon; items: Item[] };
const home = { title: 'Dashboard', href: '/dashboard', icon: LayoutGrid };
const pos = { title: 'Point of Sale', href: '/pos', icon: ShoppingCart };
const sales: Group = { title:'Sales', icon:Receipt, items:[{title:'Transactions',href:'/sales',icon:Receipt},{title:'Returns & Refunds',href:'/returns',icon:RotateCcw},{title:'Customers',href:'/customers',icon:Users}] };
const inventory: Group = {title:'Inventory',icon:Boxes,items:[{title:'Products',href:'/products',icon:Package},{title:'Stock Management',href:'/inventory',icon:Boxes},{title:'Stock Movements',href:'/stock-movements',icon:ArrowLeftRight},{title:'Warehouses',href:'/warehouses',icon:Warehouse}]};
const purchasing: Group = {title:'Purchasing',icon:ShoppingBag,items:[{title:'Purchase Orders',href:'/purchase-orders',icon:ShoppingBag},{title:'Receiving',href:'/receiving',icon:PackageCheck},{title:'Suppliers',href:'/suppliers',icon:Truck}]};
const reports: Group = {title:'Reports',icon:ChartPie,items:[{title:'Sales Reports',href:'/sales-reports',icon:ChartNoAxesCombined},{title:'Inventory Reports',href:'/inventory-reports',icon:ChartPie},{title:'Profit Reports',href:'/profit-reports',icon:Wallet}]};
const adminItems:Item[]=[home,{title:'User Management',href:'/team',icon:Users},{title:'Branches',href:'/branches',icon:Building2},{title:'Business Operations',href:'/business-operations',icon:BriefcaseBusiness},{title:'Reports',href:'/sales-reports',icon:ChartPie},{title:'Audit Logs',href:'/audit-logs',icon:History},{title:'Settings',href:'/business-settings',icon:Settings}];

export function AppSidebar() {
    const {role}=useWorkspacePreview();
    const {isCurrentUrl,currentUrl}=useCurrentUrl();
    const currentSection=inventorySection(currentUrl);
    const currentAdminSection=adminSection(currentUrl);
    const isActive=(href:string)=>isCurrentUrl(href)||currentSection?.href===href||(role==='Administrator'&&(currentAdminSection?.href===href||(href==='/business-operations'&&isOperation(currentSection?.href??currentUrl))||(href==='/business-settings'&&currentUrl.startsWith('/settings/'))));
    const {state,setOpen}=useSidebar();
    const [expanded,setExpanded]=useState<{role:string;group:string;path:string}|null>(null);
    const admin=role==='Administrator';
    const officer=role==='Inventory Officer';
    const cashier=role==='Cashier';
    const direct:Item[]=admin?adminItems:cashier?[home,pos,...sales.items.map(item=>({...item,title:item.href==='/sales'?'My Transactions':item.href==='/returns'?'Returns & Refunds':item.title}))]:officer?[home]:[home,pos];
    const groups=(cashier?[]:officer?[inventory,{...purchasing,items:[purchasing.items[1]]},reports]:admin?[]:[sales,inventory,purchasing,{title:'Approvals',icon:ClipboardCheck,items:[{title:'Approval Requests',href:'/approvals',icon:ClipboardCheck}]},reports]).map(group=>({...group,items:group.items.filter(item=>previewIncludes(role,item.href))})).filter(group=>group.items.length);
    const current=groups.find(group=>group.items.some(item=>isActive(item.href)))?.title;
    const opened=expanded?.role===role&&expanded.path===currentUrl?expanded.group:current;
    const directItem=(item:Item)=><SidebarMenuItem key={item.href}><SidebarMenuButton asChild isActive={isActive(item.href)} tooltip={item.title}><Link href={item.href} aria-current={isActive(item.href)?'page':undefined}><item.icon/><span>{item.title}</span></Link></SidebarMenuButton></SidebarMenuItem>;
    return <Sidebar collapsible="icon" variant="inset">
        <SidebarHeader><SidebarMenu><SidebarMenuItem><SidebarMenuButton size="lg" asChild><Link href="/dashboard"><AppLogo/></Link></SidebarMenuButton></SidebarMenuItem></SidebarMenu></SidebarHeader>
        <SidebarContent className="commerce-sidebar-scroll gap-2 px-2">
            <div className="mx-1 mb-1 rounded-md border border-sidebar-border px-3 py-2 group-data-[collapsible=icon]:hidden"><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Workspace preview</p><p className="mt-0.5 text-xs font-semibold">{role}</p></div>
            <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground group-data-[collapsible=icon]:hidden">Navigation</p>
            <SidebarMenu>
                {direct.filter(item=>previewIncludes(role,item.href)).map(directItem)}
                {groups.map(group=>{
                    const active=group.title===current;
                    const open=group.title===opened;
                    return <SidebarMenuItem key={group.title}>
                        <SidebarMenuButton type="button" isActive={active} tooltip={group.title} aria-expanded={open&&state!=='collapsed'} onClick={()=>{if(state==='collapsed'){setOpen(true);setExpanded({role,group:group.title,path:currentUrl});return;}setExpanded({role,group:open?'':group.title,path:currentUrl});}}>
                            <group.icon/><span>{group.title}</span><ChevronDown className={'ml-auto size-3 transition-transform group-data-[collapsible=icon]:hidden '+(open?'':'-rotate-90')}/>
                        </SidebarMenuButton>
                        {open&&<SidebarMenuSub>{group.items.map(item=><SidebarMenuSubItem key={item.href}><SidebarMenuSubButton asChild isActive={isActive(item.href)}><Link href={item.href} aria-current={isActive(item.href)?'page':undefined}><item.icon/><span>{item.title}</span></Link></SidebarMenuSubButton></SidebarMenuSubItem>)}</SidebarMenuSub>}
                    </SidebarMenuItem>;
                })}
            </SidebarMenu>
        </SidebarContent>
        <SidebarFooter><NavUser/></SidebarFooter>
    </Sidebar>;
}
