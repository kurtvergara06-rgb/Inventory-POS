import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Save, RotateCcw } from 'lucide-react';
export function SettingsSection({title,children}:{title:string;children:ReactNode}){
 return <section className="rounded-xl border bg-card"><h2 className="border-b px-4 py-3 text-sm font-semibold">{title}</h2><div className="grid gap-x-5 gap-y-3 p-4 sm:grid-cols-2">{children}</div></section>;
}
export function SettingsSwitch({checked,onChange,label}:{checked:boolean;onChange:(value:boolean)=>void;label:string}){
 return <button type="button" role="switch" aria-label={label} aria-checked={checked} onClick={()=>onChange(!checked)} className={'relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background '+(checked?'bg-emerald-600 dark:bg-emerald-500':'bg-zinc-400 dark:bg-zinc-700')}><span className={'absolute top-1 left-1 size-4 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none '+(checked?'translate-x-5':'')}/></button>;
}
export function SettingsActions({dirty,message,error,onReset,onDiscard}:{dirty:boolean;message:string;error:boolean;onReset:()=>void;onDiscard:()=>void}){
 return <div className="flex flex-wrap items-center justify-between gap-3 border-t py-3"><p role="status" className={'text-xs '+(error?'text-destructive':dirty?'text-amber-600 dark:text-amber-300':'text-muted-foreground')}>{message||(dirty?'Unsaved changes':'No unsaved changes')}</p><div className="flex flex-wrap gap-2"><Button type="button" variant="ghost" onClick={onReset}><RotateCcw size={15}/>Reset defaults</Button><Button type="button" variant="outline" disabled={!dirty} onClick={onDiscard}>Discard</Button><Button type="submit" disabled={!dirty}><Save size={15}/>Save changes</Button></div></div>;
}
