import { useRef } from 'react';
import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/components/ui/dialog';

export function DetailsField({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) {
    return (
        <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-sm font-medium break-words">{children}</dd>
        </div>
    );
}
export function DetailsSection({
    title,
    icon: Icon,
    children,
}: {
    title: string;
    icon?: LucideIcon;
    children: ReactNode;
}) {
    return (
        <section className="overflow-hidden rounded-lg border">
            <h3 className="flex items-center gap-2 border-b bg-muted/25 px-4 py-3 text-sm font-semibold">
                {Icon && <Icon size={16} className="text-primary" />}
                {title}
            </h3>
            <div className="p-4">{children}</div>
        </section>
    );
}
export function DetailsGrid({
    fields,
}: {
    fields: readonly (readonly [string, ReactNode])[];
}) {
    return (
        <dl className="grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-2">
            {fields.map(([label, value]) => (
                <DetailsField key={label} label={label}>
                    {value}
                </DetailsField>
            ))}
        </dl>
    );
}
export function DetailsStatus({
    children,
    tone = 'neutral',
}: {
    children: ReactNode;
    tone?: 'positive' | 'warning' | 'danger' | 'info' | 'neutral';
}) {
    const tones = {
        positive: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
        warning: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
        danger: 'bg-red-500/10 text-red-700 dark:text-red-300',
        info: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
        neutral: 'bg-muted text-muted-foreground',
    };
    return (
        <span
            className={
                'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs ' +
                tones[tone]
            }
        >
            <span className="size-1.5 rounded-full bg-current" />
            {children}
        </span>
    );
}
export default function DetailsDialog({
    open,
    onClose,
    title,
    description,
    icon: Icon,
    children,
    actions,
}: {
    open: boolean;
    onClose: () => void;
    title: string;
    description: string;
    icon: LucideIcon;
    children: ReactNode;
    actions?: ReactNode;
}) {
    const heading = useRef<HTMLHeadingElement>(null),
        body = useRef<HTMLDivElement>(null);
    return (
        <Dialog
            open={open}
            onOpenChange={(v) => {
                if (!v) onClose();
            }}
        >
            <DialogContent
                className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden rounded-xl p-0 sm:max-w-3xl"
                onOpenAutoFocus={(e) => {
                    e.preventDefault();
                    heading.current?.focus({ preventScroll: true });
                    if (body.current) body.current.scrollTop = 0;
                }}
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
            >
                <DialogHeader className="shrink-0 border-b px-4 py-3 pr-12">
                    <div className="flex items-center gap-3 text-left">
                        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                            <Icon size={22} />
                        </span>
                        <div className="min-w-0">
                            <DialogTitle
                                ref={heading}
                                tabIndex={-1}
                                className="outline-none"
                            >
                                {title}
                            </DialogTitle>
                            <DialogDescription className="mt-1">
                                {description}
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>
                <div
                    ref={body}
                    className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4"
                >
                    {children}
                </div>
                <DialogFooter className="shrink-0 border-t bg-card px-5 py-3">
                    <Button type="button" variant="outline" onClick={onClose}>
                        Close
                    </Button>
                    {actions}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
