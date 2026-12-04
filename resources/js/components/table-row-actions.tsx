import { Link } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Action = {label:string;icon:LucideIcon;description?:string;destructive?:boolean;disabled?:boolean} & ({onClick:()=>void;href?:never}|{href:string;onClick?:never});
export default function TableRowActions({actions}:{actions:Action[]}){
 const single=actions.length===1;
 if(!actions.length)return null;
 return <div className="inline-flex items-center gap-1 whitespace-nowrap">{actions.map(({label,icon:Icon,description,destructive,disabled,href,onClick})=>{
 const name=description??label;
 const style=destructive?'text-destructive-foreground hover:text-destructive-foreground':'text-muted-foreground hover:text-foreground';
 const content=<><Icon size={15} aria-hidden="true"/>{single&&<span>{label}</span>}</>;
 return href&&!disabled?<Button key={label} asChild size={single?'sm':'icon'} variant={single?'outline':'ghost'} className={style}><Link href={href} title={name} aria-label={name}>{content}</Link></Button>:<Button key={label} type="button" size={single?'sm':'icon'} variant={single?'outline':'ghost'} className={style} title={name} aria-label={name} disabled={disabled} onClick={onClick}>{content}</Button>;
 })}</div>;
}
