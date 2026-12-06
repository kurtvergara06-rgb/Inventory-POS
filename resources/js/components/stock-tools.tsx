import { Link } from '@inertiajs/react';
import { Package, ClipboardCheck, Layers } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
} from '@/components/ui/dropdown-menu';

import InventoryMenuTrigger from '@/components/inventory-menu-trigger';

export const stockTools = [
    { href: '/stock-count', label: 'Stock count', icon: ClipboardCheck },
    { href: '/batches', label: 'Batches & Expiration', icon: Layers },
];
export default function StockTools({ path = '/inventory' }: { path?: string }) {
    return (
        <DropdownMenu>
            <InventoryMenuTrigger icon={Package}>
                Stock tools
            </InventoryMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52">
                {stockTools.map(({ href, label, icon: Icon }) => (
                    <DropdownMenuItem key={href} asChild>
                        <Link
                            href={href}
                            aria-current={path === href ? 'page' : undefined}
                            className={
                                path === href ? 'bg-accent text-primary' : ''
                            }
                        >
                            <Icon size={16} />
                            {label}
                        </Link>
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
