import { Link } from '@inertiajs/react';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import type { NavItem } from '@/types';

export function NavMain({
    items,
    label = 'Workspace',
}: {
    items: NavItem[];
    label?: string;
}) {
    const { isCurrentUrl } = useCurrentUrl();

    const [expanded, setExpanded] = useState(true);
    return (
        <SidebarGroup className="px-2 py-0">
            <SidebarGroupLabel asChild>
                <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpanded((value) => !value)}
                    className="flex w-full items-center justify-between text-left"
                >
                    {label}
                    <ChevronDown
                        size={12}
                        className={expanded ? '' : '-rotate-90'}
                    />
                </button>
            </SidebarGroupLabel>
            <SidebarMenu
                className={
                    expanded || items.some((item) => isCurrentUrl(item.href))
                        ? ''
                        : 'hidden group-data-[collapsible=icon]:flex'
                }
            >
                {items.map((item) => (
                    <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                            asChild
                            isActive={isCurrentUrl(item.href)}
                            tooltip={{ children: item.title }}
                        >
                            <Link href={item.href} prefetch>
                                {item.icon && <item.icon />}
                                <span>{item.title}</span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                ))}
            </SidebarMenu>
        </SidebarGroup>
    );
}
