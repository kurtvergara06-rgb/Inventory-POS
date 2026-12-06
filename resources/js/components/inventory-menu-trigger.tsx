import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

export default function InventoryMenuTrigger({
    icon: Icon,
    children,
}: {
    icon: LucideIcon;
    children: ReactNode;
}) {
    return (
        <DropdownMenuTrigger asChild>
            <button
                type="button"
                className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm hover:bg-accent"
            >
                <Icon size={16} />
                {children}
                <ChevronDown size={14} />
            </button>
        </DropdownMenuTrigger>
    );
}
