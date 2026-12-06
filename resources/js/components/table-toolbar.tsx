import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode, CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import {
    ArrowDownWideNarrow,
    Check,
    Search,
    SlidersHorizontal,
    RotateCcw,
    X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export type ToolbarField =
    | { name: string; label: string; type: 'date' }
    | {
          name: string;
          label: string;
          type: 'select';
          options: { value: string; label: string }[];
      };
type Values = Record<string, string>;
type Props = {
    showSearch?: boolean;
    search: string;
    onSearch: (v: string) => void;
    searchPlaceholder?: string;
    fields: ToolbarField[];
    filters: Values;
    defaults: Values;
    onFilter: (v: Values) => void;
    validate?: (v: Values) => string;
    sortOptions: { value: string; label: string }[];
    sort: string;
    defaultSort: string;
    onSort: (v: string) => void;
    actions?: ReactNode;
};

function panelPosition(
    anchor: HTMLElement,
    kind: 'filter' | 'sort',
    count: number,
): CSSProperties {
    const rect = anchor.getBoundingClientRect();
    const gap = 8,
        margin = 12;
    const width = Math.min(
        kind === 'filter' ? 384 : 320,
        window.innerWidth - margin * 2,
    );
    const below = window.innerHeight - rect.bottom - gap - margin;
    const above = rect.top - gap - margin;
    const desired = kind === 'filter' ? 112 + count * 62 : 178;
    const upward = below < desired && above > below;
    const height = Math.max(0, upward ? above : below);
    const left = Math.max(
        margin,
        Math.min(rect.right - width, window.innerWidth - width - margin),
    );
    return {
        position: 'fixed',
        left,
        width,
        maxHeight: height,
        ...(upward
            ? { bottom: window.innerHeight - rect.top + gap }
            : { top: rect.bottom + gap }),
    };
}

export default function TableToolbar({
    showSearch = true,
    search,
    onSearch,
    searchPlaceholder = 'Search records...',
    fields,
    filters,
    defaults,
    onFilter,
    validate,
    sortOptions,
    sort,
    defaultSort,
    onSort,
    actions,
}: Props) {
    const [open, setOpen] = useState<'filter' | 'sort' | null>(null);
    const [draft, setDraft] = useState(filters),
        [draftSort, setDraftSort] = useState(sort),
        [error, setError] = useState('');
    const [position, setPosition] = useState<CSSProperties>({});
    const root = useRef<HTMLDivElement>(null),
        panel = useRef<HTMLDivElement>(null);
    const id = useId();
    const trigger = useRef<HTMLButtonElement | null>(null);
    const dateCount = fields.filter((f) => f.type === 'date').length;
    const rowCount = fields.length - dateCount + Math.ceil(dateCount / 2);
    function close(restore = false) {
        setOpen(null);
        if (restore) trigger.current?.focus();
    }
    useEffect(() => {
        if (!open) return;
        const reposition = () => {
            if (trigger.current)
                setPosition(panelPosition(trigger.current, open, rowCount));
        };
        const outside = (e: PointerEvent) => {
            const target = e.target as Node;
            if (
                !root.current?.contains(target) &&
                !panel.current?.contains(target)
            )
                setOpen(null);
        };
        const escape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                setOpen(null);
                trigger.current?.focus();
            }
        };
        panel.current
            ?.querySelector<HTMLElement>('input,select')
            ?.focus({ preventScroll: true });
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape);
        window.addEventListener('resize', reposition);
        window.addEventListener('scroll', reposition, true);
        return () => {
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('keydown', escape);
            window.removeEventListener('resize', reposition);
            window.removeEventListener('scroll', reposition, true);
        };
    }, [open, rowCount]);
    const controls = [
        { key: 'filter', label: 'Filter', Icon: SlidersHorizontal },
        { key: 'sort', label: 'Sort', Icon: ArrowDownWideNarrow },
    ] as const;
    return (
        <div
            ref={root}
            className={
                'relative flex flex-wrap items-center justify-end gap-2 ' +
                (showSearch ? 'w-full' : '')
            }
        >
            {showSearch && (
                <label className="flex h-9 min-w-[160px] flex-1 items-center gap-2 rounded-md border bg-background px-3 focus-within:ring-2 focus-within:ring-ring">
                    <Search
                        size={16}
                        className="shrink-0 text-muted-foreground"
                    />
                    <input
                        type="search"
                        aria-label="Search records"
                        value={search}
                        onChange={(e) => onSearch(e.target.value)}
                        placeholder={searchPlaceholder}
                        className="w-full min-w-0 bg-transparent text-sm outline-none"
                        autoComplete="off"
                    />
                </label>
            )}
            {controls
                .filter((c) =>
                    c.key === 'filter' ? fields.length : sortOptions.length,
                )
                .map(({ key, label, Icon }) => (
                    <Button
                        key={key}
                        type="button"
                        variant="outline"
                        className={
                            'h-9 gap-1.5 px-3 text-sm ' +
                            (open === key ? 'bg-accent' : '')
                        }
                        aria-expanded={open === key}
                        aria-controls={open === key ? id : undefined}
                        onClick={(e) => {
                            trigger.current = e.currentTarget;
                            if (open === key) {
                                close();
                                return;
                            }
                            setDraft({ ...filters });
                            setDraftSort(sort);
                            setError('');
                            setPosition(
                                panelPosition(e.currentTarget, key, rowCount),
                            );
                            setOpen(key);
                        }}
                    >
                        <Icon size={15} />
                        {label}
                    </Button>
                ))}
            {actions}
            {open &&
                createPortal(
                    <div
                        ref={panel}
                        id={id}
                        role="region"
                        aria-label={open + ' records'}
                        style={position}
                        className="z-50 flex flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl"
                    >
                        <div className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2.5">
                            <h3 className="text-sm font-semibold">
                                {open === 'filter'
                                    ? 'Filter records'
                                    : 'Sort records'}
                            </h3>
                            <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="size-7"
                                aria-label="Close toolbar popover"
                                onClick={() => close(true)}
                            >
                                <X size={15} />
                            </Button>
                        </div>
                        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3">
                            {open === 'filter' ? (
                                <>
                                    <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2">
                                        {fields.map((f) => (
                                            <label
                                                key={f.name}
                                                className={
                                                    'grid min-w-0 gap-1 text-xs font-medium ' +
                                                    (f.type === 'date' &&
                                                    dateCount > 1
                                                        ? ''
                                                        : 'min-[420px]:col-span-2')
                                                }
                                            >
                                                {f.label}
                                                {f.type === 'date' ? (
                                                    <Input
                                                        type="date"
                                                        className="min-w-0 bg-background px-2 text-sm"
                                                        value={
                                                            draft[f.name] ?? ''
                                                        }
                                                        onChange={(e) => {
                                                            setDraft((v) => ({
                                                                ...v,
                                                                [f.name]:
                                                                    e.target
                                                                        .value,
                                                            }));
                                                            setError('');
                                                        }}
                                                    />
                                                ) : (
                                                    <select
                                                        className="h-9 w-full min-w-0 rounded-md border bg-background px-2 text-sm"
                                                        value={
                                                            draft[f.name] ?? ''
                                                        }
                                                        onChange={(e) => {
                                                            setDraft((v) => ({
                                                                ...v,
                                                                [f.name]:
                                                                    e.target
                                                                        .value,
                                                            }));
                                                            setError('');
                                                        }}
                                                    >
                                                        {f.options.map((o) => (
                                                            <option
                                                                key={o.value}
                                                                value={o.value}
                                                            >
                                                                {o.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                )}
                                            </label>
                                        ))}
                                    </div>
                                    {error && (
                                        <p
                                            role="alert"
                                            className="mt-2 text-xs text-destructive"
                                        >
                                            {error}
                                        </p>
                                    )}
                                </>
                            ) : (
                                <label className="grid gap-1 text-xs font-medium">
                                    Sort order
                                    <select
                                        className="h-9 rounded-md border bg-background px-2 text-sm"
                                        value={draftSort}
                                        onChange={(e) =>
                                            setDraftSort(e.target.value)
                                        }
                                    >
                                        {sortOptions.map((o) => (
                                            <option
                                                key={o.value}
                                                value={o.value}
                                            >
                                                {o.label}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            )}
                        </div>
                        <div className="grid shrink-0 grid-cols-2 gap-2 border-t bg-popover p-3">
                            {open === 'filter' ? (
                                <>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                            setDraft({ ...defaults });
                                            onFilter({ ...defaults });
                                            setError('');
                                        }}
                                    >
                                        <RotateCcw size={14} />
                                        Clear filter
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => {
                                            const message =
                                                validate?.(draft) ?? '';
                                            if (message) {
                                                setError(message);
                                                return;
                                            }
                                            onFilter(draft);
                                            close(true);
                                        }}
                                    >
                                        <Check size={14} />
                                        Apply filter
                                    </Button>
                                </>
                            ) : (
                                <>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                            setDraftSort(defaultSort);
                                            onSort(defaultSort);
                                        }}
                                    >
                                        Reset sort
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => {
                                            onSort(draftSort);
                                            close(true);
                                        }}
                                    >
                                        Apply sort
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>,
                    document.body,
                )}
        </div>
    );
}
