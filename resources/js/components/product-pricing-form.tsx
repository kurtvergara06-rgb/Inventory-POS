import { useRef, useState } from 'react';
import { Tags, Wallet, Boxes, Check, TriangleAlert } from 'lucide-react';
import type { Product } from '@/lib/catalog-product';
import ProductPhoto from '@/components/product-photo';
import { DetailsSection, DetailsGrid } from '@/components/details-dialog';
import ConfirmationDialog from '@/components/confirmation-dialog';
import { useFieldValidation } from '@/components/field-validation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/components/ui/dialog';
type Changes = Pick<
    Product,
    'price' | 'wholesalePrice' | 'wholesaleMinimum' | 'pricingHistory'
>;
const cash = (n: number) =>
    new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(n);
const valid = (s: string) =>
    /^\d+(\.\d{1,2})?$/.test(s) && Number(s) > 0 && Number(s) <= 1000000;
export default function ProductPricingForm({
    product: p,
    onClose,
    onSave,
}: {
    product: Product;
    onClose: () => void;
    onSave: (changes: Changes) => void;
}) {
    const [retail, setRetail] = useState(p.price > 0 ? String(p.price) : ''),
        [enabled, setEnabled] = useState(p.wholesalePrice !== undefined),
        [wholesale, setWholesale] = useState(
            p.wholesalePrice === undefined ? '' : String(p.wholesalePrice),
        ),
        [minimum, setMinimum] = useState(String(p.wholesaleMinimum ?? 10)),
        [reason, setReason] = useState(''),
        [confirm, setConfirm] = useState<'loss' | 'save' | 'discard' | null>(
            null,
        );
    const v = useFieldValidation(),
        heading = useRef<HTMLHeadingElement>(null);
    const below =
        p.cost !== undefined &&
        ((valid(retail) && Number(retail) < p.cost) ||
            (enabled && valid(wholesale) && Number(wholesale) < p.cost));
    function save() {
        onSave({
            price: Number(retail),
            wholesalePrice: enabled ? Number(wholesale) : undefined,
            wholesaleMinimum: enabled ? Number(minimum) : undefined,
            pricingHistory: [
                ...(p.pricingHistory ?? []),
                {
                    at: new Date().toISOString(),
                    reason: reason.trim(),
                    previousRetail: p.price,
                    retail: Number(retail),
                    previousWholesale: p.wholesalePrice,
                    wholesale: enabled ? Number(wholesale) : undefined,
                    previousMinimum: p.wholesaleMinimum,
                    minimum: enabled ? Number(minimum) : undefined,
                },
            ],
        });
    }
    function submit() {
        const errors: Record<string, string> = {};
        if (!valid(retail))
            errors.retail =
                'Enter a positive price up to ₱1,000,000 with at most two decimals.';
        if (
            enabled &&
            (!valid(wholesale) || Number(wholesale) > Number(retail))
        )
            errors.wholesale =
                'Enter a positive wholesale price not exceeding retail.';
        if (
            enabled &&
            (!Number.isSafeInteger(Number(minimum)) || Number(minimum) < 1)
        )
            errors.minimum = 'Enter a positive whole quantity.';
        if (!reason.trim())
            errors.reason = 'Document the reason for changing pricing.';
        if (Object.keys(errors).length) {
            v.fail(errors);
            return;
        }
        setConfirm(below ? 'loss' : 'save');
    }
    function margin(value: string) {
        return p.cost !== undefined && valid(value) ? (
            <DetailsGrid
                fields={[
                    ['Gross profit per unit', cash(Number(value) - p.cost)],
                    [
                        'Gross margin',
                        (
                            ((Number(value) - p.cost) / Number(value)) *
                            100
                        ).toFixed(2) + '%',
                    ],
                ]}
            />
        ) : (
            <p className="text-xs text-muted-foreground">
                Margin unavailable without a recorded cost and valid price.
            </p>
        );
    }
    return (
        <Dialog
            open
            onOpenChange={(o) => {
                if (!o) setConfirm('discard');
            }}
        >
            <DialogContent
                className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
                onOpenAutoFocus={(e) => {
                    e.preventDefault();
                    heading.current?.focus({ preventScroll: true });
                }}
            >
                <DialogHeader className="shrink-0 border-b px-4 py-3 pr-12">
                    <div className="flex items-center gap-3 text-left">
                        <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                            <Tags size={21} />
                        </span>
                        <div>
                            <DialogTitle
                                ref={heading}
                                tabIndex={-1}
                                className="outline-none"
                            >
                                Edit product pricing
                            </DialogTitle>
                            <DialogDescription>
                                {p.sku} · Product catalog
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                    <div className="flex items-center gap-3 rounded-lg border p-3">
                        <ProductPhoto
                            sku={p.sku}
                            name={p.name}
                            photo={p.photo}
                            className="size-12 border"
                        />
                        <div>
                            <p className="font-medium">{p.name}</p>
                            <p className="text-xs text-muted-foreground">
                                {p.sku} · {p.category}
                            </p>
                        </div>
                    </div>
                    <DetailsSection title="Retail pricing" icon={Wallet}>
                        <div className="space-y-3">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <p className="text-xs text-muted-foreground">
                                        Purchase cost (read-only)
                                    </p>
                                    <p className="mt-2 text-sm font-medium">
                                        {p.cost === undefined
                                            ? 'Not recorded'
                                            : cash(p.cost)}
                                    </p>
                                </div>
                                <label className="grid gap-1 text-sm">
                                    Retail selling price *
                                    <Input
                                        {...v.props('retail')}
                                        type="number"
                                        min="0.01"
                                        step="0.01"
                                        value={retail}
                                        onChange={(e) =>
                                            setRetail(e.target.value)
                                        }
                                    />
                                    {v.error('retail')}
                                </label>
                            </div>
                            {margin(retail)}
                        </div>
                    </DetailsSection>
                    <DetailsSection title="Wholesale pricing" icon={Boxes}>
                        <div className="space-y-3">
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={enabled}
                                    onChange={(e) =>
                                        setEnabled(e.target.checked)
                                    }
                                />
                                Enable wholesale pricing
                            </label>
                            {enabled && (
                                <>
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <label className="grid gap-1 text-sm">
                                            Wholesale price *
                                            <Input
                                                {...v.props('wholesale')}
                                                type="number"
                                                min="0.01"
                                                step="0.01"
                                                value={wholesale}
                                                onChange={(e) =>
                                                    setWholesale(e.target.value)
                                                }
                                            />
                                            {v.error('wholesale')}
                                        </label>
                                        <label className="grid gap-1 text-sm">
                                            Minimum quantity *
                                            <Input
                                                {...v.props('minimum')}
                                                type="number"
                                                min="1"
                                                step="1"
                                                value={minimum}
                                                onChange={(e) =>
                                                    setMinimum(e.target.value)
                                                }
                                            />
                                            {v.error('minimum')}
                                        </label>
                                    </div>
                                    {margin(wholesale)}
                                </>
                            )}
                        </div>
                    </DetailsSection>
                    <label className="grid gap-1 text-sm">
                        Reason for price change *
                        <textarea
                            {...v.props('reason')}
                            rows={2}
                            maxLength={500}
                            className="rounded-md border bg-background p-2"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                        />
                        {v.error('reason')}
                    </label>
                    {below && (
                        <p className="flex gap-2 text-sm text-amber-600 dark:text-amber-300">
                            <TriangleAlert size={16} />
                            Proposed price is below recorded cost.
                        </p>
                    )}
                    {p.pricingHistory?.length ? (
                        <DetailsSection
                            title="Price change history"
                            icon={Tags}
                        >
                            {[...p.pricingHistory].reverse().map((h, i) => (
                                <div
                                    key={i}
                                    className="border-b py-2 text-xs last:border-0"
                                >
                                    <p className="font-medium">
                                        {new Date(h.at).toLocaleString('en-PH')}{' '}
                                        · {cash(h.previousRetail)} →{' '}
                                        {cash(h.retail)}
                                    </p>
                                    <p className="text-muted-foreground">
                                        {h.reason}
                                    </p>
                                </div>
                            ))}
                        </DetailsSection>
                    ) : null}
                </div>
                <DialogFooter className="shrink-0 border-t bg-card p-3">
                    <Button
                        variant="outline"
                        onClick={() => setConfirm('discard')}
                    >
                        Cancel
                    </Button>
                    <Button onClick={submit}>
                        <Check size={16} />
                        Save pricing
                    </Button>
                </DialogFooter>
                <ConfirmationDialog
                    open={confirm !== null}
                    tone={confirm === 'save' ? 'positive' : 'destructive'}
                    title={
                        confirm === 'loss'
                            ? 'Confirm below-cost pricing?'
                            : confirm === 'save'
                              ? 'Confirm pricing changes?'
                              : 'Discard pricing changes?'
                    }
                    description={
                        confirm === 'loss'
                            ? 'The proposed price is below recorded cost. Confirm this intentional pricing decision.'
                            : confirm === 'save'
                              ? 'Apply the validated prices and record the reason for this change.'
                              : 'Unsaved pricing changes will be lost.'
                    }
                    cancelLabel="Keep editing"
                    confirmLabel={
                        confirm === 'loss'
                            ? 'Save below-cost pricing'
                            : confirm === 'save'
                              ? 'Confirm & save'
                              : 'Discard changes'
                    }
                    onCancel={() => setConfirm(null)}
                    onConfirm={() => {
                        if (confirm === 'loss' || confirm === 'save') {
                            setConfirm(null);
                            save();
                        } else onClose();
                    }}
                />
            </DialogContent>
        </Dialog>
    );
}
