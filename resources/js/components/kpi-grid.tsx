import type { LucideIcon } from 'lucide-react';

export type KpiMetric = {
    label: string;
    value: string | number;
    detail: string;
    icon: LucideIcon;
    tone?: 'neutral' | 'positive' | 'warning' | 'danger';
};
const tones = {
    neutral: 'bg-muted text-muted-foreground',
    positive: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    warning: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
    danger: 'bg-red-500/10 text-red-700 dark:text-red-300',
};

export default function KpiGrid({metrics}:{metrics: KpiMetric[]}) {
    return <section aria-label="Key performance indicators" className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({label,value,detail,icon:Icon,tone='neutral'})=><article key={label} className="group relative min-w-0 overflow-hidden rounded-xl border bg-card p-4 transition-colors hover:border-primary/30">
            <div className="flex items-start justify-between gap-2"><p className="pt-1 text-xs font-medium text-muted-foreground">{label}</p><span className={'grid size-9 shrink-0 place-items-center rounded-lg '+tones[tone]}><Icon size={18} strokeWidth={1.8}/></span></div>
            <p className="mt-1 break-words text-2xl font-semibold tracking-tight tabular-nums sm:text-[28px]">{typeof value==='number'?value.toLocaleString('en-PH'):value}</p>
            <div className="mt-3 flex items-center gap-1.5 border-t border-border/70 pt-2.5"><span className={'size-1.5 shrink-0 rounded-full '+(tone==='warning'?'bg-amber-500':tone==='danger'?'bg-red-500':tone==='positive'?'bg-emerald-500':'bg-muted-foreground/60')}/><p className="text-[11px] leading-4 text-muted-foreground">{detail}</p></div>
        </article>)}
    </section>;
}
