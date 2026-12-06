import { useRef } from 'react';
import { TriangleAlert, Wallet } from 'lucide-react';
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

type Props = {
    tone?: 'destructive' | 'positive';
    icon?: LucideIcon;
    processing?: boolean;
    open: boolean;
    title: string;
    description: string;
    cancelLabel?: string;
    confirmLabel?: string;
    onCancel: () => void;
    onConfirm: () => void;
};
export default function ConfirmationDialog({
    tone = 'destructive',
    icon,
    processing = false,
    open,
    title,
    description,
    cancelLabel = 'Keep editing',
    confirmLabel = 'Discard changes',
    onCancel,
    onConfirm,
}: Props) {
    const Icon = icon ?? (tone === 'positive' ? Wallet : TriangleAlert);
    const cancelRef = useRef<HTMLButtonElement>(null);
    return (
        <Dialog
            open={open}
            onOpenChange={(v) => {
                if (!v && !processing) onCancel();
            }}
        >
            <DialogContent
                role="alertdialog"
                className="gap-0 overflow-hidden rounded-xl p-0 sm:max-w-md"
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
                onOpenAutoFocus={(e) => {
                    e.preventDefault();
                    cancelRef.current?.focus();
                }}
            >
                <DialogHeader className="px-5 py-5 pr-12 text-left">
                    <div className="flex items-start gap-3">
                        <span
                            className={
                                'grid size-11 shrink-0 place-items-center rounded-lg ' +
                                (tone === 'positive'
                                    ? 'bg-primary/10 text-primary'
                                    : 'bg-red-500/10 text-red-700 dark:text-red-300')
                            }
                        >
                            <Icon size={22} aria-hidden="true" />
                        </span>
                        <div className="space-y-2">
                            <DialogTitle>{title}</DialogTitle>
                            <DialogDescription>{description}</DialogDescription>
                        </div>
                    </div>
                </DialogHeader>
                <DialogFooter className="border-t bg-card px-5 py-3">
                    <Button
                        ref={cancelRef}
                        type="button"
                        variant="outline"
                        disabled={processing}
                        onClick={onCancel}
                    >
                        {cancelLabel}
                    </Button>
                    <Button
                        type="button"
                        variant={
                            tone === 'positive' ? 'default' : 'destructive'
                        }
                        disabled={processing}
                        onClick={onConfirm}
                    >
                        {confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
