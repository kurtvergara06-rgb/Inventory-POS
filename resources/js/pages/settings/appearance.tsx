import { Head, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { CheckCircle2, Monitor, Moon, Sun, Palette, SlidersHorizontal } from 'lucide-react';
import { useAppearance } from '@/hooks/use-appearance';
import type { Appearance as ThemeMode } from '@/hooks/use-appearance';
import { Button } from '@/components/ui/button';
import { edit as editAppearance } from '@/routes/appearance';

type Preferences = { density: string; records: string };
const defaults: Preferences = {density:'Business default',records:'Business default'};
const densities=['Business default','Compact','Comfortable'];
const counts=['Business default','10','25','50','100'];
function readPreferences(key:string):Preferences {
    try {
        const p=JSON.parse(localStorage.getItem(key)??'{}');
        return {density:densities.includes(p.density)?p.density:defaults.density,records:counts.includes(p.records)?p.records:defaults.records};
    } catch {return {...defaults};}
}
const modes: {value:ThemeMode;label:string;icon:typeof Sun;bg:string;side:string;card:string;line:string}[]=[
    {value:'light',label:'Light',icon:Sun,bg:'#f4f4f5',side:'#e4e4e7',card:'#ffffff',line:'#a1a1aa'},
    {value:'dark',label:'Dark',icon:Moon,bg:'#101012',side:'#27272a',card:'#18181b',line:'#52525b'},
    {value:'system',label:'System',icon:Monitor,bg:'#18181b',side:'#d4d4d8',card:'#3f3f46',line:'#a1a1aa'}
];
export default function Appearance() {
    const {auth}=usePage().props;
    const key='commerce-personal-preferences-'+String(auth.user?.id??'guest');
    return <PreferencesForm key={key} storageKey={key}/>;
}
function PreferencesForm({storageKey}:{storageKey:string}){
    const {appearance,updateAppearance}=useAppearance();
    const [saved,setSaved]=useState(()=>readPreferences(storageKey));
    const [draft,setDraft]=useState(()=>readPreferences(storageKey));
    const [message,setMessage]=useState('');
    const dirty=saved.density!==draft.density||saved.records!==draft.records;
    function save(){try{localStorage.setItem(storageKey,JSON.stringify(draft));setSaved({...draft});setMessage('Demo workspace preferences saved on this browser.');}catch{setMessage('Unable to save preferences on this browser.');}}
    return <><Head title="Personal preferences"/><div className="space-y-4"><div><h1 className="text-xl font-semibold">Personal preferences</h1><p className="mt-1 text-sm text-muted-foreground">Customize your individual workspace experience.</p></div>
    <section className="rounded-xl border bg-card"><header className="flex items-center gap-2 border-b p-3"><Palette size={18} className="text-violet-500"/><h2 className="text-sm font-semibold">Appearance</h2></header><div className="grid grid-cols-3 gap-2 p-3 sm:gap-3">{modes.map(m=><button type="button" key={m.value} aria-pressed={appearance===m.value} onClick={()=>updateAppearance(m.value)} className={'min-w-0 rounded-lg border p-2 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring '+(appearance===m.value?'border-primary bg-primary/5':'hover:bg-muted')}><svg viewBox="0 0 120 80" className="w-full rounded" aria-hidden="true"><rect width="120" height="80" rx="4" fill={m.bg}/><rect width="30" height="80" fill={m.side}/><rect x="5" y="8" width="20" height="5" rx="2" fill="#059669"/>{[22,30,38,46].map(y=><rect key={y} x="5" y={y} width="19" height="3" rx="1" fill={m.line}/>)}<rect x="36" y="7" width="77" height="6" rx="2" fill={m.line}/>{[36,76].map(x=><rect key={x} x={x} y="20" width="37" height="19" rx="3" fill={m.card}/>)}<rect x="36" y="44" width="77" height="29" rx="3" fill={m.card}/><path d="M42 65 L53 56 L65 60 L79 50 L93 55 L107 49" fill="none" stroke="#10b981" strokeWidth="2"/></svg><span className="mt-2 flex items-center gap-1.5 text-xs sm:text-sm"><m.icon size={15}/>{m.label}{appearance===m.value&&<CheckCircle2 size={14} className="ml-auto text-primary"/>}</span></button>)}</div><p className="px-3 pb-3 text-xs text-muted-foreground">Appearance applies immediately in this browser.</p></section>
    <section className="rounded-xl border bg-card"><header className="flex items-center gap-2 border-b p-3"><SlidersHorizontal size={18} className="text-sky-500"/><h2 className="text-sm font-semibold">Workspace preferences</h2></header><div className="divide-y px-3">{[{label:'Table density',help:'Preferred row spacing.',value:draft.density,options:densities,field:'density' as const},{label:'Records per page',help:'Preferred page size.',value:draft.records,options:counts,field:'records' as const}].map(f=><label key={f.field} className="flex flex-wrap items-center justify-between gap-2 py-3"><span><span className="block text-sm font-medium">{f.label}</span><span className="text-xs text-muted-foreground">{f.help}</span></span><select className="h-9 rounded-md border bg-background px-2 text-sm" value={f.value} onChange={e=>{setDraft(v=>({...v,[f.field]:e.target.value}));setMessage('');}}>{f.options.map(v=><option key={v}>{v}</option>)}</select></label>)}</div><footer className="flex flex-wrap items-center justify-between gap-2 border-t p-3"><p role="status" className="text-xs text-muted-foreground">{message||(dirty?'Unsaved changes':'No unsaved changes')}</p><div className="flex gap-2"><Button variant="ghost" size="sm" onClick={()=>{setDraft({...defaults});setMessage('');}}>Reset defaults</Button><Button size="sm" disabled={!dirty} onClick={save}>Save changes</Button></div></footer></section><p className="text-xs text-muted-foreground">Workspace preferences are demo-only and saved per account in this browser. Table layout and pagination are not yet controlled by these preferences.</p></div></>;
}
Appearance.layout={breadcrumbs:[{title:'Personal preferences',href:editAppearance()}]};
