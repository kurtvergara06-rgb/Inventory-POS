import ConfirmationDialog from '@/components/confirmation-dialog';
import TableRowActions from '@/components/table-row-actions';
import { useRef, useState } from 'react';
import {
    Pencil,
    Trash2,
    Plus,
    Search,
    Tags,
    Ruler,
    Tag,
    Layers,
    Check,
    X,
} from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
export type AttributeKind = 'category' | 'unit' | 'brand';
export type Attributes = Record<AttributeKind, string[]>;
export const attributeLabels = {
    category: 'Categories',
    unit: 'Units',
    brand: 'Brands',
};
export const attributeIcons = { category: Tags, unit: Ruler, brand: Tag };
export function AttributeManager({
    kind,
    values,
    onClose,
    onSave,
    onDelete,
}: {
    kind: AttributeKind;
    values: string[];
    onClose: () => void;
    onSave: (name: string, previous?: string) => Promise<void>;
    onDelete: (name: string) => Promise<void>;
}) {
    const [pending, setPending] = useState<{
        action: 'save' | 'delete';
        value: string;
        previous?: string;
    } | null>(null);
    const [search, setSearch] = useState('');
    const [name, setName] = useState('');
    const [previous, setPrevious] = useState<string | undefined>();
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const nameInput = useRef<HTMLInputElement>(null);
    const Icon = attributeIcons[kind];
    const plural = attributeLabels[kind].toLowerCase();
    const visible = values.filter((v) =>
        v.toLowerCase().includes(search.trim().toLowerCase()),
    );
    function reset() {
        setName('');
        setPrevious(undefined);
        setError('');
    }
    async function save() {
        const value = name.trim();
        if (!value) return setError('Enter a ' + kind + ' name.');
        if (value.length > 80) return setError('Use at most 80 characters.');
        if (
            ['all categories', 'all brands', 'all units', 'unbranded'].includes(
                value.toLowerCase(),
            )
        )
            return setError('Choose a different name.');
        if (
            values.some(
                (v) =>
                    v !== previous && v.toLowerCase() === value.toLowerCase(),
            )
        )
            return setError('This name already exists.');
        setPending({ action: 'save', value, previous });
    }
    async function commit() {
        if (!pending) return;
        try {
            if (pending.action === 'delete') await onDelete(pending.value);
            else await onSave(pending.value, pending.previous);
            setPending(null);
            reset();
            setNotice('Catalog settings saved.');
        } catch (error) {
            setPending(null);
            setError(
                error instanceof Error
                    ? error.message
                    : 'Unable to save catalog settings.',
            );
        }
    }

    return (
        <Dialog
            open
            onOpenChange={(v) => {
                if (!v) onClose();
            }}
        >
            <DialogContent
                className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden rounded-xl border-primary/20 p-0 shadow-xl sm:max-w-[680px]"
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
            >
                <DialogHeader className="shrink-0 border-b bg-primary/[0.04] px-5 py-4 pr-12 sm:px-6">
                    <div className="flex items-center gap-3 text-left">
                        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                            <Icon size={24} />
                        </div>
                        <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <DialogTitle className="text-xl">
                                    Manage {plural}
                                </DialogTitle>
                            </div>
                            <DialogDescription>
                                Manage product {plural}. Changes are temporary.
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
                    <div className="relative">
                        <Search
                            size={17}
                            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                        />
                        <Input
                            className="h-10 pl-9"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={'Search ' + plural + '...'}
                            aria-label={'Search ' + plural}
                        />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1.5 font-medium text-foreground">
                            <Layers size={14} className="text-primary" />
                            {values.length}{' '}
                            {values.length === 1 ? kind : plural}
                        </span>
                        {search.trim() && (
                            <span>{visible.length} matching records</span>
                        )}
                    </div>
                    <div className="max-h-64 overflow-auto rounded-lg border">
                        <table className="w-full text-left text-sm">
                            <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
                                <tr>
                                    <th
                                        scope="col"
                                        className="px-4 py-3 font-medium"
                                    >
                                        Name
                                    </th>
                                    <th
                                        scope="col"
                                        className="px-4 py-3 text-right font-medium"
                                    >
                                        Action
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {visible.map((v) => (
                                    <tr
                                        key={v}
                                        className={
                                            'border-t transition-colors hover:bg-muted/40 ' +
                                            (previous === v
                                                ? 'bg-primary/5'
                                                : '')
                                        }
                                    >
                                        <td className="px-4 py-2.5">
                                            <div className="flex items-center gap-3">
                                                <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                                                    <Icon size={16} />
                                                </div>
                                                <span className="font-medium break-all">
                                                    {v}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-2.5 text-right">
                                            <TableRowActions
                                                actions={[
                                                    {
                                                        label: 'Edit',
                                                        icon: Pencil,
                                                        description:
                                                            'Edit ' + v,
                                                        onClick: () => {
                                                            setPrevious(v);
                                                            setName(v);
                                                            setError('');
                                                            setNotice('');
                                                            nameInput.current?.focus();
                                                        },
                                                    },
                                                    {
                                                        label: 'Remove unused',
                                                        icon: Trash2,
                                                        description:
                                                            'Remove ' + v,
                                                        onClick: () =>
                                                            setPending({
                                                                action: 'delete',
                                                                value: v,
                                                            }),
                                                    },
                                                ]}
                                            />
                                        </td>
                                    </tr>
                                ))}
                                {!visible.length && (
                                    <tr>
                                        <td
                                            colSpan={2}
                                            className="p-6 text-center text-muted-foreground"
                                        >
                                            No {plural} found.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    <form
                        className="space-y-3 rounded-lg border bg-card p-4"
                        onSubmit={(e) => {
                            e.preventDefault();
                            void save();
                        }}
                    >
                        <div className="border-l-2 border-primary pl-3">
                            <h3 className="text-sm font-semibold">
                                {previous ? 'Edit ' + kind : 'Add new ' + kind}
                            </h3>
                            <p className="mt-1 text-xs text-muted-foreground">
                                {previous
                                    ? 'Rename the attribute and its matching products.'
                                    : 'Create a new ' +
                                      kind +
                                      ' for the catalog.'}
                            </p>
                        </div>
                        <label htmlFor="attribute-name" className="sr-only">
                            {kind} name
                        </label>
                        <div className="flex flex-wrap gap-2">
                            <Input
                                ref={nameInput}
                                id="attribute-name"
                                className="h-10 min-w-[150px] flex-1"
                                maxLength={80}
                                value={name}
                                onChange={(e) => {
                                    setName(e.target.value);
                                    setError('');
                                    setNotice('');
                                }}
                                placeholder={'Enter ' + kind + ' name...'}
                                required
                            />
                            <Button className="h-10" type="submit">
                                {previous ? (
                                    <>
                                        <Check size={16} />
                                        Save changes
                                    </>
                                ) : (
                                    <>
                                        <Plus size={16} />
                                        Add {kind}
                                    </>
                                )}
                            </Button>
                            {previous && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="h-10"
                                    onClick={reset}
                                >
                                    <X size={15} />
                                    Cancel edit
                                </Button>
                            )}
                        </div>
                        {error && (
                            <p
                                role="alert"
                                className="text-xs text-destructive"
                            >
                                {error}
                            </p>
                        )}
                        {notice && (
                            <p role="status" className="text-xs text-primary">
                                {notice}
                            </p>
                        )}
                    </form>
                </div>
                <footer className="flex shrink-0 items-center justify-between gap-3 border-t bg-background px-5 py-3 sm:px-6">
                    <p className="text-xs text-muted-foreground">
                        Changes are saved to PostgreSQL.
                    </p>
                    <Button type="button" onClick={onClose}>
                        Done
                    </Button>
                </footer>
                <ConfirmationDialog
                    tone={
                        pending?.action === 'delete'
                            ? 'destructive'
                            : 'positive'
                    }
                    open={pending !== null}
                    title={
                        pending?.action === 'delete'
                            ? 'Remove unused attribute?'
                            : 'Save catalog setting?'
                    }
                    description={
                        pending?.action === 'delete'
                            ? 'Only attributes without product references can be removed.'
                            : 'Save this catalog name to the database?'
                    }
                    cancelLabel="Keep editing"
                    confirmLabel="Confirm"
                    onCancel={() => setPending(null)}
                    onConfirm={() => {
                        void commit();
                    }}
                />
            </DialogContent>
        </Dialog>
    );
}
