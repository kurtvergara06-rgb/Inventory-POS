import ConfirmationDialog from '@/components/confirmation-dialog';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { Save, RotateCcw, Pencil, SlidersHorizontal } from 'lucide-react';
export function SettingsSection({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    return (
        <section className="rounded-xl border bg-card">
            <h2 className="border-b px-4 py-3 text-sm font-semibold">
                {title}
            </h2>
            <div className="grid gap-x-5 gap-y-3 p-4 sm:grid-cols-2">
                {children}
            </div>
        </section>
    );
}
export function SettingsSwitch({
    checked,
    onChange,
    label,
}: {
    checked: boolean;
    onChange: (value: boolean) => void;
    label: string;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-label={label}
            aria-checked={checked}
            onClick={() => onChange(!checked)}
            className={
                'relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none ' +
                (checked
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : 'bg-zinc-400 dark:bg-zinc-700')
            }
        >
            <span
                className={
                    'absolute top-1 left-1 size-4 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none ' +
                    (checked ? 'translate-x-5' : '')
                }
            />
        </button>
    );
}
export function SettingsActions({
    dirty,
    message,
    error,
    onReset,
    onDiscard,
}: {
    dirty: boolean;
    message: string;
    error: boolean;
    onReset: () => void;
    onDiscard: () => void;
}) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t py-3">
            <p
                role="status"
                className={
                    'text-xs ' +
                    (error
                        ? 'text-destructive'
                        : dirty
                          ? 'text-amber-600 dark:text-amber-300'
                          : 'text-muted-foreground')
                }
            >
                {message || (dirty ? 'Unsaved changes' : 'No unsaved changes')}
            </p>
            <div className="flex flex-wrap gap-2">
                <Button type="button" variant="ghost" onClick={onReset}>
                    <RotateCcw size={15} />
                    Reset defaults
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    disabled={!dirty}
                    onClick={onDiscard}
                >
                    Discard
                </Button>
                <Button type="submit" disabled={!dirty}>
                    <Save size={15} />
                    Save changes
                </Button>
            </div>
        </div>
    );
}

const tones = {
    info: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
    positive: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    structure: 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
    warning: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
};
export function SettingsOverview({
    title,
    icon: Icon,
    tone,
    onEdit,
    children,
}: {
    title: string;
    icon: typeof SlidersHorizontal;
    tone: keyof typeof tones;
    onEdit: () => void;
    children: ReactNode;
}) {
    return (
        <section className="rounded-xl border bg-card">
            <header className="flex items-center gap-3 border-b px-4 py-3">
                <div
                    className={
                        'flex size-9 shrink-0 items-center justify-center rounded-lg ' +
                        tones[tone]
                    }
                >
                    <Icon size={19} />
                </div>
                <h2 className="flex-1 text-sm font-semibold">{title}</h2>
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={onEdit}
                    aria-label={'Edit ' + title}
                >
                    <Pencil size={15} />
                </Button>
            </header>
            <div className="p-4">{children}</div>
        </section>
    );
}
export function SettingsEditModal({
    open,
    processing = false,
    title,
    description,
    dirty,
    message,
    error,
    confirmClose,
    onRequestClose,
    onKeepEditing,
    onDiscard,
    onReset,
    onSave,
    children,
}: {
    open: boolean;
    processing?: boolean;
    title: string;
    description: string;
    dirty: boolean;
    message: string;
    error: boolean;
    confirmClose: boolean;
    onRequestClose: () => void;
    onKeepEditing: () => void;
    onDiscard: () => void;
    onReset: () => void;
    onSave: () => void;
    children: ReactNode;
}) {
    return (
        <Dialog
            open={open}
            onOpenChange={(v) => {
                if (!v && !processing) onRequestClose();
            }}
        >
            <DialogContent
                className="max-h-[90dvh] gap-0 overflow-hidden rounded-xl p-0 motion-reduce:animate-none sm:max-w-4xl"
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
            >
                <form
                    className="flex max-h-[90dvh] min-h-0 flex-col"
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (!confirmClose && !processing) onSave();
                    }}
                >
                    <DialogHeader className="shrink-0 border-b px-5 py-4 pr-12">
                        <div className="flex items-center gap-3">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <SlidersHorizontal size={21} />
                            </div>
                            <div>
                                <DialogTitle>{title}</DialogTitle>
                                <DialogDescription className="mt-1">
                                    {description}
                                </DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>
                    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 md:p-5">
                        <fieldset
                            disabled={processing}
                            className="min-w-0 space-y-3"
                        >
                            {children}
                        </fieldset>
                    </div>
                    <footer className="shrink-0 border-t bg-card px-4 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p
                                role="status"
                                className={
                                    'text-xs ' +
                                    (error
                                        ? 'text-destructive'
                                        : dirty
                                          ? 'text-amber-600 dark:text-amber-300'
                                          : 'text-muted-foreground')
                                }
                            >
                                {message ||
                                    (dirty
                                        ? 'Unsaved changes'
                                        : 'No unsaved changes')}
                            </p>
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    disabled={processing}
                                    onClick={onReset}
                                >
                                    <RotateCcw size={15} />
                                    Reset defaults
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={processing}
                                    onClick={onRequestClose}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={!dirty || error || processing}
                                >
                                    <Save size={15} />
                                    Save changes
                                </Button>
                            </div>
                        </div>
                    </footer>
                </form>
                <ConfirmationDialog
                    open={confirmClose}
                    title="Discard unsaved changes?"
                    description="Your unsaved settings will be lost. Previously saved preferences will not change."
                    onCancel={onKeepEditing}
                    onConfirm={onDiscard}
                />
            </DialogContent>
        </Dialog>
    );
}
