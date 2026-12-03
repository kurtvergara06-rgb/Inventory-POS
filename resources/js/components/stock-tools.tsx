import { Link } from '@inertiajs/react';
import { Package, ChevronDown, ClipboardCheck, Layers, CalendarClock } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

export const stockTools = [
    { href: '/stock-count', label: 'Stock count', icon: ClipboardCheck },
    { href: '/batches', label: 'Batch management', icon: Layers },
    { href: '/inventory/expiration', label: 'Expiration monitoring', icon: CalendarClock },
];
export default function StockTools({path='/inventory'}:{path?:string}){
    return <DropdownMenu><DropdownMenuTrigger asChild><button type="button" className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm hover:bg-accent"><Package size={16}/>Stock tools<ChevronDown size={14}/></button></DropdownMenuTrigger><DropdownMenuContent align="end" className="min-w-52">{stockTools.map(({href,label,icon:Icon})=><DropdownMenuItem key={href} asChild><Link href={href} aria-current={path===href?'page':undefined} className={path===href?'bg-accent text-primary':''}><Icon size={16}/>{label}</Link></DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>;
}
