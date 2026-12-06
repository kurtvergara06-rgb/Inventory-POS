import type { LucideIcon } from 'lucide-react';

export type KpiMetric = {
    label: string;
    value: string | number;
    detail: string;
    icon: LucideIcon;
    accent?: boolean;
    tone?: 'neutral' | 'positive' | 'warning' | 'danger' | 'info' | 'structure';
};
const tones = {
    neutral: 'bg-muted text-muted-foreground',
    positive: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    warning: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
    info: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
    structure: 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
    danger: 'bg-red-500/10 text-red-700 dark:text-red-300',
};

const borders = {
    neutral: '',
    positive: 'border-emerald-500/25',
    warning: 'border-amber-500/25',
    danger: 'border-red-500/25',
    info: 'border-sky-500/25',
    structure: 'border-violet-500/25',
};
const dots = {
    neutral: 'bg-muted-foreground/60',
    positive: 'bg-emerald-500',
    warning: 'bg-amber-500',
    danger: 'bg-red-500',
    info: 'bg-sky-500',
    structure: 'bg-violet-500',
};

export default function KpiGrid({ metrics }: { metrics: KpiMetric[] }) {
    return (
        <section
            aria-label="Key performance indicators"
            className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4"
        >
            {metrics.map(
                ({
                    label,
                    value,
                    detail,
                    icon: Icon,
                    tone = 'info',
                    accent = true,
                }) => (
                    <article
                        key={label}
                        className={
                            'group relative min-w-0 overflow-hidden rounded-xl border bg-card p-4 transition-colors hover:border-primary/30 ' +
                            (accent ? borders[tone] : '')
                        }
                    >
                        <div className="flex items-start justify-between gap-2">
                            <p className="pt-1 text-xs font-medium text-muted-foreground">
                                {label}
                            </p>
                            <span
                                className={
                                    'grid size-9 shrink-0 place-items-center rounded-lg ' +
                                    tones[tone]
                                }
                            >
                                <Icon size={18} strokeWidth={1.8} />
                            </span>
                        </div>
                        <p className="mt-1 text-2xl font-semibold tracking-tight break-words tabular-nums sm:text-[28px]">
                            {typeof value === 'number'
                                ? value.toLocaleString('en-PH')
                                : value}
                        </p>
                        <div className="mt-3 flex items-center gap-1.5 border-t border-border/70 pt-2.5">
                            <span
                                className={
                                    'size-1.5 shrink-0 rounded-full ' +
                                    dots[tone]
                                }
                            />
                            <p className="text-[11px] leading-4 text-muted-foreground">
                                {detail}
                            </p>
                        </div>
                    </article>
                ),
            )}
        </section>
    );
}
