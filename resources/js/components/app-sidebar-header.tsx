import { Link, router, usePage } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { previewIncludes, roles, useWorkspacePreview } from '@/lib/workspace-preview';
import type { PreviewRole } from '@/lib/workspace-preview';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const {role,setRole} = useWorkspacePreview();
    const page = usePage();
    const fallbackTitle = typeof page.props.title === 'string' ? page.props.title : '';

    return (
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-sidebar-border/50 px-6 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 md:px-4">
            <div className="flex items-center gap-2">
                <SidebarTrigger className="-ml-1" />
                {breadcrumbs.length ? <Breadcrumbs breadcrumbs={breadcrumbs} /> : <span className="text-sm font-medium">{fallbackTitle}</span>}
            </div>
            <div className="flex items-center gap-2"><label className="flex items-center gap-2 text-xs text-muted-foreground"><span className="hidden sm:inline">UI preview</span><select aria-label="Preview workspace role (not actual permissions)" value={role} onChange={event=>{setRole(event.target.value as PreviewRole);router.visit('/dashboard')}} className="max-w-[160px] rounded-md border bg-card px-2 py-1.5 text-xs text-foreground">{roles.map(option=><option key={option}>{option}</option>)}</select></label>{previewIncludes(role,'/pos')&&<Link href="/pos" className="hidden items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent sm:inline-flex">Point of sale <ArrowUpRight size={14}/></Link>}</div>
        </header>
    );
}
