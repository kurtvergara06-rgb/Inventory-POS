import { Head, usePage } from '@inertiajs/react';
import {
    Check,
    Monitor,
    Moon,
    Palette,
    SlidersHorizontal,
    Sun,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';
import type { Appearance as ThemeMode } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';

const preferenceFields = [
    {
        key: 'density',
        label: 'Table density',
        options: ['Business default', 'Compact', 'Comfortable'],
    },
    {
        key: 'records',
        label: 'Records per page',
        options: ['Business default', '10', '25', '50', '100'],
    },
] as const;
type Preferences = Record<(typeof preferenceFields)[number]['key'], string>;
const defaults: Preferences = {
    density: 'Business default',
    records: 'Business default',
};

function readPreferences(key: string): Preferences {
    try {
        const saved: Partial<Preferences> = JSON.parse(
            localStorage.getItem(key) ?? '{}',
        );
        const preferences = { ...defaults };
        for (const field of preferenceFields) {
            const value = field.options.find(
                (option) => option === saved[field.key],
            );
            if (value) preferences[field.key] = value;
        }
        return preferences;
    } catch {
        return { ...defaults };
    }
}

const modes = [
    { value: 'light', label: 'Light', Icon: Sun },
    { value: 'dark', label: 'Dark', Icon: Moon },
    { value: 'system', label: 'System', Icon: Monitor },
] as const;

function ThemePreview({ mode }: { mode: ThemeMode }) {
    const dark = mode === 'dark';
    const system = mode === 'system';
    return (
        <div
            aria-hidden="true"
            className={cn(
                'grid h-[72px] w-24 shrink-0 grid-cols-[24%_1fr] overflow-hidden rounded-md border sm:aspect-[2/1] sm:h-auto sm:w-full',
                dark
                    ? 'border-zinc-700 bg-zinc-950'
                    : 'border-zinc-200 bg-zinc-50',
                system &&
                    'bg-linear-to-r from-zinc-50 from-50% to-zinc-950 to-50%',
            )}
        >
            <div
                className={cn(
                    'space-y-1 border-r p-1.5 sm:space-y-1.5 sm:p-2.5',
                    dark
                        ? 'border-zinc-700 bg-zinc-900'
                        : 'border-zinc-200 bg-zinc-100',
                )}
            >
                <div className="h-1.5 w-4/5 rounded-full bg-emerald-500 sm:h-2" />
                {[0, 1, 2].map((row) => (
                    <div
                        key={row}
                        className={cn(
                            'h-1 rounded-full',
                            row === 0 ? 'w-full' : 'w-3/4',
                            dark ? 'bg-zinc-700' : 'bg-zinc-300',
                        )}
                    />
                ))}
            </div>
            <div className="space-y-1.5 p-1.5 sm:space-y-2.5 sm:p-2.5">
                <div
                    className={cn(
                        'h-1.5 w-2/5 rounded-full',
                        dark ? 'bg-zinc-600' : 'bg-zinc-300',
                    )}
                />
                <div className="grid grid-cols-2 gap-1.5">
                    {[0, 1].map((column) => (
                        <div
                            key={column}
                            className={cn(
                                'h-3 rounded border sm:h-5',
                                dark || (system && column === 1)
                                    ? 'border-zinc-700 bg-zinc-800'
                                    : 'border-zinc-200 bg-white',
                            )}
                        />
                    ))}
                </div>
                <div
                    className={cn(
                        'grid gap-1 rounded border p-1 sm:gap-1.5 sm:p-1.5',
                        dark || system
                            ? 'border-zinc-700 bg-zinc-900'
                            : 'border-zinc-200 bg-white',
                    )}
                >
                    {[0, 1, 2].map((row) => (
                        <div
                            key={row}
                            className={cn(
                                'h-0.5 rounded-full',
                                dark || system ? 'bg-zinc-700' : 'bg-zinc-200',
                            )}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}

export default function Appearance() {
    const { auth } = usePage().props;
    const storageKey =
        'commerce-personal-preferences-' + String(auth.user?.id ?? 'guest');
    return <PreferencesForm key={storageKey} storageKey={storageKey} />;
}

function PreferencesForm({ storageKey }: { storageKey: string }) {
    const { appearance, updateAppearance } = useAppearance();
    const [saved, setSaved] = useState(() => readPreferences(storageKey));
    const [draft, setDraft] = useState(saved);
    const [message, setMessage] = useState('');
    const dirty = preferenceFields.some(
        (field) => draft[field.key] !== saved[field.key],
    );

    function save() {
        try {
            localStorage.setItem(storageKey, JSON.stringify(draft));
            setSaved(draft);
            setMessage('Preferences saved in this browser.');
        } catch {
            setMessage('Unable to save preferences in this browser.');
        }
    }

    return (
        <>
            <Head title="Personal preferences" />
            <h1 className="sr-only">Personal preferences</h1>
            <section
                aria-labelledby="appearance-title"
                className="rounded-xl border bg-card"
            >
                <header className="flex items-start gap-3 border-b px-4 py-4 sm:px-6">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <Palette aria-hidden="true" className="size-4" />
                    </span>
                    <div>
                        <h2
                            id="appearance-title"
                            className="text-sm font-semibold"
                        >
                            Appearance
                        </h2>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            Theme changes apply immediately in this browser.
                        </p>
                    </div>
                </header>
                <div className="grid gap-2.5 p-4 sm:grid-cols-3 sm:p-6">
                    {modes.map(({ value, label, Icon }) => {
                        const selected = appearance === value;
                        return (
                            <button
                                key={value}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => updateAppearance(value)}
                                className={cn(
                                    'flex min-w-0 items-center gap-3 rounded-lg border p-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring sm:block',
                                    selected
                                        ? 'border-primary bg-primary/5'
                                        : 'bg-background hover:border-muted-foreground/50',
                                )}
                            >
                                <ThemePreview mode={value} />
                                <span className="flex min-w-0 flex-1 items-center gap-2 px-1 text-sm font-medium sm:mt-2.5 sm:pb-1">
                                    <Icon
                                        aria-hidden="true"
                                        className="size-4 shrink-0 text-muted-foreground"
                                    />
                                    {label}
                                    {selected && (
                                        <Check
                                            aria-hidden="true"
                                            className="ml-auto size-4 shrink-0 text-primary"
                                        />
                                    )}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </section>

            <section
                aria-labelledby="workspace-title"
                className="rounded-xl border bg-card"
            >
                <header className="flex items-start gap-3 border-b px-4 py-4 sm:px-6">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <SlidersHorizontal
                            aria-hidden="true"
                            className="size-4"
                        />
                    </span>
                    <div>
                        <h2
                            id="workspace-title"
                            className="text-sm font-semibold"
                        >
                            Workspace preferences
                        </h2>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            Saved per account in this browser. Tables currently
                            use their built-in defaults.
                        </p>
                    </div>
                </header>
                <div className="grid gap-4 px-4 py-5 sm:grid-cols-2 sm:px-6">
                    {preferenceFields.map(({ key, label, options }) => (
                        <label
                            key={key}
                            className="grid gap-2 text-sm font-medium"
                        >
                            {label}
                            <select
                                className="h-10 rounded-md border bg-background px-3 text-sm font-normal"
                                value={draft[key]}
                                onChange={(event) => {
                                    setDraft({
                                        ...draft,
                                        [key]: event.target.value,
                                    });
                                    setMessage('');
                                }}
                            >
                                {options.map((option) => (
                                    <option key={option}>{option}</option>
                                ))}
                            </select>
                        </label>
                    ))}
                </div>
                <footer className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 sm:px-6">
                    <p role="status" className="text-xs text-muted-foreground">
                        {message || (dirty ? 'Unsaved changes' : '')}
                    </p>
                    <div className="ml-auto flex flex-wrap gap-2">
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                                setDraft({ ...defaults });
                                setMessage('');
                            }}
                        >
                            Reset defaults
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            disabled={!dirty}
                            onClick={save}
                        >
                            Save changes
                        </Button>
                    </div>
                </footer>
            </section>
        </>
    );
}

Appearance.layout = {
    breadcrumbs: [{ title: 'Personal preferences', href: editAppearance() }],
};
