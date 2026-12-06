import { useFieldValidation } from '@/components/field-validation';
import ConfirmationDialog from '@/components/confirmation-dialog';
import { ImagePlus, X, Plus } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import ProductPhoto from '@/components/product-photo';
import type {
    Attributes,
    AttributeKind,
} from '@/components/catalog-attributes';
import type { Product } from '@/lib/catalog-product';

const field = 'grid min-w-0 gap-1.5 text-sm';
const control = 'h-9 w-full rounded-md border bg-background px-3 text-sm';
const section = 'space-y-3 rounded-lg border bg-card p-4';
type Props = {
    product?: Product;
    records: Product[];
    categories: string[];
    attributes?: Attributes;
    onCreateAttribute?: (kind: AttributeKind, name: string) => Promise<void>;
    onCancel: () => void;
    onSave: (product: Product) => void;
};
function nextSku(records: Product[]) {
    let index = 1;
    while (
        records.some(
            (p) =>
                p.sku.toUpperCase() === 'SKU-' + String(index).padStart(3, '0'),
        )
    )
        index++;
    return 'SKU-' + String(index).padStart(3, '0');
}
export default function ProductForm({
    product,
    records,
    categories,
    attributes,
    onCreateAttribute,
    onCancel,
    onSave,
}: Props) {
    const validation = useFieldValidation();
    const [confirmDiscard, setConfirmDiscard] = useState(false);
    const [pendingSave, setPendingSave] = useState<Product | null>(null);
    const [draft, setDraft] = useState({
        name: product?.name ?? '',
        sku: product?.sku ?? nextSku(records),
        barcode: product?.barcode ?? '',
        description: product?.description ?? '',
        category: product?.category ?? categories[0] ?? '',
        brand: product?.brand ?? '',
        unit: product?.unit ?? 'Piece',
        active: product?.active ?? true,
        reorder: String(product?.reorderLevel ?? 10),
        supplier: product?.supplier ?? '',
        batch: product?.batchTracking ?? false,
        expiry: product?.expirationTracking ?? false,
        photo: product?.photo,
    });
    const [error, setError] = useState('');
    const [reading, setReading] = useState(false);
    const [creating, setCreating] = useState<AttributeKind | null>(null);
    const [newName, setNewName] = useState('');
    const [attributeError, setAttributeError] = useState('');
    async function createAttribute(kind: AttributeKind) {
        const name = newName.trim();
        if (!name || name.length > 80) {
            setAttributeError('Enter a name of up to 80 characters.');
            return;
        }
        if (
            ['all categories', 'all brands', 'all units', 'unbranded'].includes(
                name.toLowerCase(),
            ) ||
            attributes?.[kind].some(
                (v) => v.toLowerCase() === name.toLowerCase(),
            )
        ) {
            setAttributeError('Choose a unique name.');
            return;
        }
        try {
            await onCreateAttribute?.(kind, name);
        } catch (error) {
            setAttributeError(
                error instanceof Error
                    ? error.message
                    : 'Unable to create attribute.',
            );
            return;
        }
        update(kind, name);
        setCreating(null);
        setNewName('');
        setAttributeError('');
    }
    function attributeField(
        kind: AttributeKind,
        label: string,
        options: string[],
        required = false,
    ) {
        return (
            <div className={field}>
                <label htmlFor={'product-' + kind}>{label}</label>
                <div className="flex gap-2">
                    <select
                        id={'product-' + kind}
                        required={required}
                        className={control}
                        value={draft[kind]}
                        onChange={(e) => update(kind, e.target.value)}
                    >
                        {!required && <option value="">No brand</option>}
                        {[
                            ...new Set([
                                ...options,
                                ...(draft[kind] ? [draft[kind]] : []),
                            ]),
                        ].map((v) => (
                            <option key={v}>{v}</option>
                        ))}
                    </select>
                    {onCreateAttribute && (
                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label={'Add ' + kind}
                            onClick={() => {
                                setCreating(creating === kind ? null : kind);
                                setNewName('');
                                setAttributeError('');
                            }}
                        >
                            <Plus size={16} />
                        </Button>
                    )}
                </div>
                {creating === kind && (
                    <div className="space-y-1 rounded-md border p-2">
                        <div className="flex gap-1">
                            <Input
                                aria-label={'New ' + kind}
                                maxLength={80}
                                value={newName}
                                onChange={(e) => {
                                    setNewName(e.target.value);
                                    setAttributeError('');
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        void createAttribute(kind);
                                    }
                                }}
                                placeholder={'New ' + kind}
                            />
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => createAttribute(kind)}
                            >
                                Add
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Cancel new attribute"
                                onClick={() => setCreating(null)}
                            >
                                <X size={14} />
                            </Button>
                        </div>
                        {attributeError && (
                            <p
                                role="alert"
                                className="text-xs text-destructive"
                            >
                                {attributeError}
                            </p>
                        )}
                    </div>
                )}
            </div>
        );
    }
    function update<K extends keyof typeof draft>(
        key: K,
        value: (typeof draft)[K],
    ) {
        setDraft((old) => ({ ...old, [key]: value }));
        setError('');
    }
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (reading) return;
        const sku = draft.sku.trim().toUpperCase(),
            barcode = draft.barcode.trim();
        const others = records.filter((p) => p !== product);
        if (!draft.name.trim())
            return validation.fail({ name: 'Please fill out this field.' });
        if (!sku)
            return validation.fail({ sku: 'Please fill out this field.' });
        if (!draft.category || !draft.unit)
            return setError('Select a category and unit.');
        if (others.some((p) => p.sku.toUpperCase() === sku))
            return validation.fail({ sku: 'This SKU already exists.' });
        if (barcode && others.some((p) => p.barcode === barcode))
            return validation.fail({ barcode: 'This barcode already exists.' });
        if (
            !draft.reorder.trim() ||
            !Number.isSafeInteger(Number(draft.reorder)) ||
            Number(draft.reorder) < 0
        )
            return validation.fail({
                reorder: 'Enter a nonnegative whole quantity.',
            });
        setPendingSave({
            ...product,
            sku,
            name: draft.name.trim(),
            barcode,
            description: draft.description.trim(),
            category: draft.category,
            brand: draft.brand.trim(),
            unit: draft.unit,
            active: draft.active,
            price: product?.price ?? 0,
            cost: product?.cost,
            wholesalePrice: product?.wholesalePrice,
            wholesaleMinimum: product?.wholesaleMinimum,
            reorderLevel: Number(draft.reorder),
            supplier: draft.supplier.trim(),
            batchTracking: draft.batch,
            expirationTracking: draft.expiry,
            photo:
                draft.photo === undefined && product && sku !== product.sku
                    ? null
                    : draft.photo,
            stock: product?.stock ?? 0,
            warehouse: product?.warehouse ?? 'Unassigned',
        });
    }
    function upload(file: File | undefined) {
        if (!file) return;
        if (
            !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
            file.size > 2 * 1024 * 1024
        ) {
            setError('Choose a JPG, PNG or WebP image up to 2 MB.');
            return;
        }
        setReading(true);
        const reader = new FileReader();
        reader.onload = () => {
            const photo = reader.result;
            if (typeof photo !== 'string') {
                setError('Unable to read image.');
                setReading(false);
                return;
            }
            const image = new Image();
            image.onload = () => {
                update('photo', photo);
                setReading(false);
            };
            image.onerror = () => {
                setError('Invalid image file.');
                setReading(false);
            };
            image.src = photo;
        };
        reader.onerror = () => {
            setError('Unable to read image.');
            setReading(false);
        };
        reader.readAsDataURL(file);
    }
    return (
        <Dialog
            open
            onOpenChange={(v) => {
                if (!v) setConfirmDiscard(true);
            }}
        >
            <DialogContent
                className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
            >
                <DialogHeader className="shrink-0 border-b px-5 py-4 pr-12">
                    <DialogTitle>
                        {product ? 'Edit product' : 'Add product'}
                    </DialogTitle>
                    <DialogDescription>
                        Catalog changes are stored in this browser session.
                    </DialogDescription>
                </DialogHeader>
                <form
                    onSubmit={submit}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
                        <section className={section}>
                            <h3 className="text-sm font-semibold">
                                Product information
                            </h3>
                            <div className="grid gap-3 sm:grid-cols-[128px_minmax(0,1fr)]">
                                <div className="space-y-2">
                                    <ProductPhoto
                                        sku={product?.sku ?? ''}
                                        name={draft.name || 'Product image'}
                                        photo={draft.photo}
                                        className="aspect-square w-full max-w-32 border"
                                    />
                                    <label className="flex cursor-pointer items-center justify-center gap-1 rounded-md border px-2 py-2 text-xs hover:bg-accent">
                                        <ImagePlus size={15} />
                                        Upload image
                                        <input
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            className="sr-only"
                                            disabled={reading}
                                            onChange={(e) => {
                                                upload(e.target.files?.[0]);
                                                e.target.value = '';
                                            }}
                                        />
                                    </label>
                                    <button
                                        type="button"
                                        disabled={reading}
                                        onClick={() => update('photo', null)}
                                        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                                    >
                                        <X size={13} />
                                        Remove photo
                                    </button>
                                    <p className="text-[11px] text-muted-foreground">
                                        JPG, PNG, WebP · 2 MB max
                                    </p>
                                </div>
                                <div className="space-y-3">
                                    <label className={field}>
                                        Product name *
                                        <Input
                                            {...validation.props('name')}
                                            required
                                            maxLength={100}
                                            value={draft.name}
                                            onChange={(e) =>
                                                update('name', e.target.value)
                                            }
                                            placeholder="Product name"
                                        />
                                        {validation.error('name')}
                                    </label>
                                    <label className={field}>
                                        Description
                                        <textarea
                                            className="min-h-20 rounded-md border bg-background p-3 text-sm"
                                            maxLength={500}
                                            value={draft.description}
                                            onChange={(e) =>
                                                update(
                                                    'description',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Optional description"
                                        />
                                    </label>
                                </div>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <label className={field}>
                                    SKU *
                                    <Input
                                        {...validation.props('sku')}
                                        required
                                        readOnly={!!product}
                                        maxLength={50}
                                        value={draft.sku}
                                        onChange={(e) =>
                                            update('sku', e.target.value)
                                        }
                                    />
                                    {validation.error('sku')}
                                </label>
                                <label className={field}>
                                    Barcode
                                    <Input
                                        {...validation.props('barcode')}
                                        maxLength={64}
                                        value={draft.barcode}
                                        onChange={(e) =>
                                            update('barcode', e.target.value)
                                        }
                                        placeholder="Scan or enter barcode"
                                    />
                                    {validation.error('barcode')}
                                </label>
                                {attributeField(
                                    'category',
                                    'Category *',
                                    categories,
                                    true,
                                )}
                                {attributeField(
                                    'brand',
                                    'Brand',
                                    attributes?.brand ?? [],
                                )}
                                {attributeField(
                                    'unit',
                                    'Unit of measurement *',
                                    attributes?.unit ?? [
                                        'Piece',
                                        'Pack',
                                        'Box',
                                        'Case',
                                        'Kilogram',
                                        'Liter',
                                    ],
                                    true,
                                )}
                                <label className={field}>
                                    Product status
                                    <select
                                        className={control}
                                        value={
                                            draft.active ? 'Active' : 'Inactive'
                                        }
                                        onChange={(e) =>
                                            update(
                                                'active',
                                                e.target.value === 'Active',
                                            )
                                        }
                                    >
                                        <option>Active</option>
                                        <option>Inactive</option>
                                    </select>
                                </label>
                            </div>
                        </section>
                        <section className={section}>
                            <h3 className="text-sm font-semibold">
                                Pricing (read-only)
                            </h3>
                            <p className="text-sm text-muted-foreground">
                                {product && product.price > 0
                                    ? 'Retail: ₱' + product.price.toFixed(2)
                                    : 'Awaiting Manager pricing configuration.'}
                                {product?.wholesalePrice !== undefined
                                    ? ' · Wholesale: ₱' +
                                      product.wholesalePrice.toFixed(2)
                                    : ''}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                Selling prices are maintained by the Manager.
                            </p>
                        </section>
                        <section className={section}>
                            <h3 className="text-sm font-semibold">
                                Inventory configuration
                            </h3>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <label className={field}>
                                    Reorder level
                                    <Input
                                        {...validation.props('reorder')}
                                        required
                                        type="number"
                                        min="0"
                                        step="1"
                                        value={draft.reorder}
                                        onChange={(e) =>
                                            update('reorder', e.target.value)
                                        }
                                    />
                                    {validation.error('reorder')}
                                </label>
                                <label className={field}>
                                    Preferred supplier
                                    <Input
                                        maxLength={100}
                                        value={draft.supplier}
                                        onChange={(e) =>
                                            update('supplier', e.target.value)
                                        }
                                        placeholder="Optional supplier name"
                                    />
                                </label>
                            </div>
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={draft.batch}
                                    onChange={(e) => {
                                        update('batch', e.target.checked);
                                        if (!e.target.checked)
                                            update('expiry', false);
                                    }}
                                />
                                Enable batch tracking
                            </label>
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={draft.expiry}
                                    onChange={(e) => {
                                        update('expiry', e.target.checked);
                                        if (e.target.checked)
                                            update('batch', true);
                                    }}
                                />
                                Track expiration dates
                            </label>
                            <p className="text-xs text-muted-foreground">
                                New products start with zero stock. Record
                                initial inventory through Stock In when
                                implemented.
                            </p>
                        </section>
                    </div>
                    <footer className="shrink-0 space-y-2 border-t bg-background px-5 py-3">
                        {error && (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {error}
                            </p>
                        )}
                        <div className="flex justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setConfirmDiscard(true)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={reading}>
                                {reading
                                    ? 'Reading image…'
                                    : product
                                      ? 'Save preview changes'
                                      : 'Create preview product'}
                            </Button>
                        </div>
                    </footer>
                </form>
                <ConfirmationDialog
                    tone="positive"
                    open={pendingSave !== null}
                    title={
                        product
                            ? 'Confirm product changes?'
                            : 'Confirm product creation?'
                    }
                    description={
                        pendingSave
                            ? 'Save ' +
                              pendingSave.name +
                              ' in this browser session?'
                            : 'Review the record before saving.'
                    }
                    cancelLabel="Keep editing"
                    confirmLabel="Confirm & save"
                    onCancel={() => setPendingSave(null)}
                    onConfirm={() => {
                        if (!pendingSave) return;
                        const value = pendingSave;
                        setPendingSave(null);
                        try {
                            onSave(value);
                        } catch (e) {
                            setError(
                                e instanceof Error
                                    ? e.message
                                    : 'Unable to save record.',
                            );
                        }
                    }}
                />
                <ConfirmationDialog
                    open={confirmDiscard}
                    title="Discard product changes?"
                    description="Your unsaved form changes will be lost."
                    onCancel={() => setConfirmDiscard(false)}
                    onConfirm={onCancel}
                />
            </DialogContent>
        </Dialog>
    );
}
