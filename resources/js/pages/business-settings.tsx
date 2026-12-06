import { toast } from 'sonner';
import ConfirmationDialog from '@/components/confirmation-dialog';
import { Head, Link, usePage } from '@inertiajs/react';
import { useRef, useState } from 'react';
import {
    Download,
    Info,
    Building2,
    Banknote,
    Smartphone,
    CreditCard,
    Wallet,
    ImagePlus,
    Pencil,
    Globe,
    Settings2,
    Hash,
    Bell,
    DatabaseBackup,
    Boxes,
    Monitor,
    Receipt,
    Percent,
    SlidersHorizontal,
    PackageCheck,
    Landmark,
    PackagePlus,
    Server,
    FileCode,
} from 'lucide-react';
import {
    SettingsSection,
    SettingsSwitch,
    SettingsOverview,
    SettingsEditModal,
} from '@/components/settings-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useWorkspacePreview } from '@/lib/workspace-preview';

type Value = string | boolean;
type Field = {
    key: string;
    label: string;
    initial: Value;
    help?: string;
    options?: string[];
    type?: 'number' | 'email' | 'textarea' | 'time';
    min?: number;
    max?: number;
    required?: boolean;
};
type Group = { title: string; fields: Field[] };
type Section = { title: string; description: string; groups: Group[] };
import settingsSchema from '../../business-settings.json';
const sections = settingsSchema.sections as Record<string, Section>;
const pages: Record<
    string,
    { title: string; description: string; parts: string[] }
> = settingsSchema.pages;
const aliases: Record<string, string> = {
    tax: 'business',
    payments: 'pos',
    receipt: 'pos',
    notifications: 'system',
};
function combined(key: string): Section {
    const page = pages[key];
    return {
        title: page.title,
        description: page.description,
        groups: page.parts.flatMap((part) => sections[part].groups),
    };
}
type Store = Record<string, Record<string, Value>>;
type SettingsSnapshot = { configuration: Store; revision: number };
function loadPage(key: string, store: Store): Record<string, Value> {
    return Object.assign(
        {},
        ...pages[key].parts.map((part) => load(part, sections[part], store)),
    );
}
function defaults(section: Section) {
    return Object.fromEntries(
        section.groups.flatMap((g) => g.fields.map((f) => [f.key, f.initial])),
    );
}
function load(key: string, section: Section, store: Store) {
    const stored = store[key];
    const d = defaults(section);
    for (const k of Object.keys(d)) {
        if (stored && typeof stored[k] === typeof d[k]) d[k] = stored[k];
    }
    return d;
}
export default function BusinessSettings({
    path = '/business-settings',
}: {
    path?: string;
}) {
    const { canAccess } = useWorkspacePreview();
    const requested = path.split('/')[2] || 'general';
    const key = aliases[requested] ?? requested;
    const pageKey = pages[key] ? key : 'general';
    const section = combined(pageKey);
    return canAccess(path) ? (
        <SettingsForm key={pageKey} section={section} sectionKey={pageKey} />
    ) : (
        <main className="p-6">
            Your assigned role does not have access to this settings page.{' '}
            <Link href="/dashboard" className="text-primary">
                Dashboard
            </Link>
        </main>
    );
}
function SettingsForm({
    section,
    sectionKey,
}: {
    section: Section;
    sectionKey: string;
}) {
    const { serverSettings, activeBranchNames } = usePage<{
        serverSettings: SettingsSnapshot;
        activeBranchNames: string[];
    }>().props;
    const [configuration, setConfiguration] = useState(
        serverSettings.configuration,
    );
    const [revision, setRevision] = useState(serverSettings.revision);
    const [saved, setSaved] = useState(() =>
        loadPage(sectionKey, configuration),
    );
    const [draft, setDraft] = useState(() =>
        loadPage(sectionKey, configuration),
    );
    const [confirmSave, setConfirmSave] = useState(false);
    const saving = useRef(false);
    const [processing, setProcessing] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState(false);
    const hasPreview = ['general', 'business'].includes(sectionKey);
    const sampleDate = new Date();
    const [editing, setEditing] = useState<string | null>(null);
    const [showSystemDetails, setShowSystemDetails] = useState(false);
    const [confirmClose, setConfirmClose] = useState(false);
    const logoReadVersion = useRef(0);
    const editGroups = section.groups.filter(
        (g) => editing === 'all' || g.title === editing,
    );
    const money = (v: number) =>
        new Intl.NumberFormat('en-PH', {
            style: 'currency',
            currency: 'PHP',
        }).format(v);
    const paymentIcons = {
        cash: Banknote,
        gcash: Smartphone,
        maya: Smartphone,
        card: CreditCard,
        other: Wallet,
        bankTransfer: Landmark,
    };
    function uploadLogo(file?: File) {
        if (!file) return;
        const version = ++logoReadVersion.current;
        if (
            !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
            file.size > 512 * 1024
        ) {
            setError(true);
            setMessage('Choose a PNG, JPEG or WebP image up to 512 KB.');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            if (
                version === logoReadVersion.current &&
                typeof reader.result === 'string'
            )
                update('logoImage', reader.result);
        };
        reader.onerror = () => {
            if (version !== logoReadVersion.current) return;
            setError(true);
            setMessage('Unable to read this image.');
        };
        reader.readAsDataURL(file);
    }
    const dirty = JSON.stringify(saved) !== JSON.stringify(draft);
    function update(key: string, value: Value) {
        if (key === 'logoImage') logoReadVersion.current++;
        setDraft((v) => ({ ...v, [key]: value }));
        setMessage('');
        setError(false);
    }
    async function save() {
        if (saving.current) return;
        saving.current = true;
        setProcessing(true);
        setConfirmSave(false);
        try {
            const token = document.cookie
                .split('; ')
                .find((v) => v.startsWith('XSRF-TOKEN='))
                ?.slice(11);
            const response = await fetch(
                '/business-settings-api/' + sectionKey,
                {
                    method: 'PATCH',
                    credentials: 'same-origin',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        ...(token
                            ? { 'X-XSRF-TOKEN': decodeURIComponent(token) }
                            : {}),
                    },
                    body: JSON.stringify({ revision, values: draft }),
                },
            );
            if (
                !response.headers
                    .get('Content-Type')
                    ?.includes('application/json')
            )
                throw new Error('Refresh and sign in again before saving.');
            const result = (await response.json()) as SettingsSnapshot & {
                message?: string;
                errors?: Record<string, string[]>;
            };
            if (!response.ok)
                throw new Error(
                    Object.values(result.errors ?? {}).flat()[0] ??
                        result.message ??
                        'Unable to save settings.',
                );
            setConfiguration(result.configuration);
            setRevision(result.revision);
            setSaved(loadPage(sectionKey, result.configuration));
            setDraft(loadPage(sectionKey, result.configuration));
            logoReadVersion.current++;
            setEditing(null);
            setConfirmClose(false);
            setError(false);
            setMessage('Configuration saved to PostgreSQL.');
            toast.success('Configuration saved to PostgreSQL.');
        } catch (e) {
            const message =
                e instanceof Error ? e.message : 'Unable to save settings.';
            setError(true);
            setMessage(message);
            toast.error(message);
        } finally {
            saving.current = false;
            setProcessing(false);
        }
    }
    function exportPreferences() {
        const url = URL.createObjectURL(
            new Blob(
                [
                    JSON.stringify(
                        {
                            exportedAt: new Date().toISOString(),
                            revision,
                            settings: Object.fromEntries(
                                Object.entries(sections).map(([k, s]) => [
                                    k,
                                    load(k, s, configuration),
                                ]),
                            ),
                        },
                        null,
                        2,
                    ),
                ],
                { type: 'application/json' },
            ),
        );
        const a = document.createElement('a');
        a.href = url;
        a.download = 'precision-commerce-preferences.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    const icons: Record<
        string,
        {
            icon: typeof Globe;
            tone: 'info' | 'positive' | 'structure' | 'warning';
        }
    > = {
        'Regional preferences': { icon: Globe, tone: 'info' },
        'System defaults': { icon: Settings2, tone: 'positive' },
        'Reference prefixes': { icon: Hash, tone: 'structure' },
        'Business identity': { icon: Building2, tone: 'info' },
        'Tax configuration': { icon: Percent, tone: 'warning' },
        'Checkout & register policies': { icon: Monitor, tone: 'positive' },
        'Payment methods': { icon: Wallet, tone: 'info' },
        'Receipt configuration': { icon: Receipt, tone: 'structure' },
        'Stock control': { icon: Boxes, tone: 'info' },
        Replenishment: { icon: PackagePlus, tone: 'warning' },
        'Product tracking': { icon: PackageCheck, tone: 'positive' },
        'Backup & recovery': { icon: DatabaseBackup, tone: 'structure' },
        'Notification preferences': { icon: Bell, tone: 'info' },
    };
    function begin(group: string) {
        logoReadVersion.current++;
        setDraft({ ...saved });
        setMessage('');
        setError(false);
        setConfirmClose(false);
        setEditing(group);
    }
    function close() {
        logoReadVersion.current++;
        setEditing(null);
        setDraft({ ...saved });
        setConfirmClose(false);
        setMessage('');
        setError(false);
    }
    function requestClose() {
        if (saving.current) return;
        if (dirty) setConfirmClose(true);
        else close();
    }
    function reset() {
        logoReadVersion.current++;
        const resetValues = Object.fromEntries(
            editGroups.flatMap((g) => g.fields.map((f) => [f.key, f.initial])),
        );
        setDraft((v) => ({ ...v, ...resetValues }));
        setMessage('');
        setError(false);
    }
    function receiptPreview(values: Record<string, Value>) {
        const business = load('business', sections.business, configuration);
        return (
            <div className="min-w-0 rounded-lg border bg-muted/30 p-3">
                <p className="mb-3 text-center text-xs font-medium text-muted-foreground">
                    Receipt preview · {String(values.paper)}
                </p>
                <div
                    className={
                        'mx-auto w-full bg-white p-4 font-mono text-xs text-zinc-900 shadow-sm ' +
                        (values.paper === '58 mm'
                            ? 'max-w-[220px]'
                            : 'max-w-[300px]')
                    }
                >
                    <div className="space-y-1 text-center">
                        {values.receiptLogo && business.logoImage && (
                            <img
                                src={String(business.logoImage)}
                                alt="Business logo"
                                className="mx-auto h-12 max-w-full object-contain"
                            />
                        )}
                        {values.logo && (
                            <p className="font-bold break-words">
                                {String(business.name)}
                            </p>
                        )}
                        {values.showBranch && (
                            <p>{String(values.defaultBranch || 'Branch')}</p>
                        )}
                        <p className="break-words">{String(values.header)}</p>
                        <p>RECEIPT PREVIEW</p>
                    </div>
                    <div className="my-3 border-t border-dashed border-zinc-400" />
                    <p>Transaction reference</p>
                    {values.showCashier && <p>Cashier</p>}
                    {values.details && (
                        <div className="my-3 space-y-1 border-t border-dashed border-zinc-400 pt-3">
                            <div className="flex justify-between gap-2">
                                <span>Item</span>
                                <span>—</span>
                            </div>
                            <div className="flex justify-between gap-2">
                                <span>Item</span>
                                <span>—</span>
                            </div>
                        </div>
                    )}
                    <div className="my-3 border-t border-dashed border-zinc-400" />
                    <div className="flex justify-between font-bold">
                        <span>TOTAL</span>
                        <span>—</span>
                    </div>
                    {values.paymentDetails && (
                        <div className="mt-2 space-y-1">
                            <div className="flex justify-between">
                                <span>Cash</span>
                                <span>—</span>
                            </div>
                            <div className="flex justify-between">
                                <span>Change</span>
                                <span>—</span>
                            </div>
                        </div>
                    )}
                    <p className="mt-4 text-center break-words whitespace-pre-wrap">
                        {String(values.footer)}
                    </p>
                </div>
            </div>
        );
    }
    function renderPreview(values: Record<string, Value>, inEditor = false) {
        const rate = Math.min(100, Math.max(0, Number(values.rate) || 0)) / 100;
        const inclusive = values.pricing === 'Tax inclusive';
        const tax = values.enabled
            ? inclusive
                ? 1000 - 1000 / (1 + rate)
                : 1000 * rate
            : 0;
        return (
            <>
                {hasPreview && (
                    <div className="grid gap-3 sm:grid-cols-2">
                        {sectionKey === 'general' && (
                            <aside className="space-y-3 rounded-xl border bg-card p-4 sm:col-span-2">
                                <h2 className="text-sm font-semibold">
                                    Format preview
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    Regional formatting preview.
                                </p>
                                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                                    {[
                                        [
                                            'Number',
                                            new Intl.NumberFormat(
                                                values.number === '1.234,56'
                                                    ? 'de-DE'
                                                    : 'en-PH',
                                            ).format(1234.56),
                                        ],
                                        [
                                            'Currency',
                                            new Intl.NumberFormat('en-PH', {
                                                style: 'currency',
                                                currency: String(
                                                    values.currency,
                                                ),
                                            }).format(1234.56),
                                        ],
                                        [
                                            'Date',
                                            (() => {
                                                const parts =
                                                    new Intl.DateTimeFormat(
                                                        'en-GB',
                                                        {
                                                            timeZone: String(
                                                                values.timezone,
                                                            ),
                                                            year: 'numeric',
                                                            month: '2-digit',
                                                            day: '2-digit',
                                                        },
                                                    ).formatToParts(sampleDate);
                                                const part = (t: string) =>
                                                    parts.find(
                                                        (p) => p.type === t,
                                                    )?.value ?? '';
                                                return String(values.date)
                                                    .replace(
                                                        'YYYY',
                                                        part('year'),
                                                    )
                                                    .replace(
                                                        'MM',
                                                        part('month'),
                                                    )
                                                    .replace('DD', part('day'));
                                            })(),
                                        ],
                                        [
                                            'Time',
                                            new Intl.DateTimeFormat('en-PH', {
                                                timeZone: String(
                                                    values.timezone,
                                                ),
                                                hour: 'numeric',
                                                minute: '2-digit',
                                                hour12:
                                                    values.time === '12-hour',
                                            }).format(sampleDate),
                                        ],
                                    ].map(([label, value]) => (
                                        <div
                                            key={label}
                                            className="border-t pt-3"
                                        >
                                            <p className="text-xs text-muted-foreground">
                                                {label}
                                            </p>
                                            <p className="mt-1 text-lg font-semibold tabular-nums">
                                                {value}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                                <div className="border-t pt-3">
                                    <p className="text-xs text-muted-foreground">
                                        Sample references
                                    </p>
                                    {[
                                        'salesPrefix',
                                        'purchasePrefix',
                                        'movementPrefix',
                                        'returnPrefix',
                                        'employeePrefix',
                                        'productPrefix',
                                    ].map((k) => (
                                        <p
                                            key={k}
                                            className="mt-2 mr-3 inline-block rounded-md border bg-background px-2 py-1 font-mono text-xs"
                                        >
                                            {String(values[k])}-000001
                                        </p>
                                    ))}
                                </div>
                            </aside>
                        )}
                        {sectionKey === 'business' &&
                            inEditor &&
                            editing !== 'Tax configuration' && (
                                <aside className="space-y-3 rounded-xl border bg-card p-4">
                                    <h2 className="text-sm font-semibold">
                                        Identity preview
                                    </h2>
                                    <div className="rounded-lg border bg-background p-4 text-center">
                                        <div className="mx-auto mb-3 flex size-20 items-center justify-center overflow-hidden rounded-lg bg-muted">
                                            {values.logoImage ? (
                                                <img
                                                    src={String(
                                                        values.logoImage,
                                                    )}
                                                    alt="Logo"
                                                    className="size-full object-contain"
                                                />
                                            ) : (
                                                <Building2
                                                    className="text-muted-foreground"
                                                    size={30}
                                                />
                                            )}
                                        </div>
                                        <p className="font-semibold break-words">
                                            {String(values.name) ||
                                                'Business name'}
                                        </p>
                                        <p className="mt-2 text-xs break-words whitespace-pre-wrap text-muted-foreground">
                                            {String(values.address)}
                                        </p>
                                        <p className="mt-1 text-xs break-words text-muted-foreground">
                                            {String(values.email)}
                                        </p>
                                    </div>
                                </aside>
                            )}
                        {sectionKey === 'business' &&
                            (!inEditor || editing !== 'Business identity') && (
                                <aside className="space-y-3 rounded-xl border bg-card p-4 sm:col-span-2">
                                    <h2 className="text-sm font-semibold">
                                        Sample calculation
                                    </h2>
                                    <p className="text-xs text-muted-foreground">
                                        Illustrative PHP 1,000 sale, not a tax
                                        compliance calculation.
                                    </p>
                                    {[
                                        [
                                            'Before tax',
                                            money(
                                                inclusive ? 1000 - tax : 1000,
                                            ),
                                        ],
                                        ['Tax', money(tax)],
                                        [
                                            'Total',
                                            money(
                                                inclusive ? 1000 : 1000 + tax,
                                            ),
                                        ],
                                    ].map(([label, value]) => (
                                        <div
                                            key={label}
                                            className="flex justify-between gap-2 border-t pt-3 text-sm"
                                        >
                                            <span>{label}</span>
                                            <span className="font-semibold tabular-nums">
                                                {value}
                                            </span>
                                        </div>
                                    ))}
                                </aside>
                            )}
                    </div>
                )}
            </>
        );
    }
    return (
        <>
            <Head title={section.title} />
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="mb-1 text-xs font-semibold tracking-wide text-primary uppercase">
                            Settings
                        </p>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {section.title === 'General'
                                ? 'General Settings'
                                : section.title}
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {section.description}
                        </p>
                    </div>
                    <Button onClick={() => begin('all')}>
                        <Pencil size={16} />
                        Edit settings
                    </Button>
                </header>
                <div className="grid gap-3">
                    {section.groups.map((group) => {
                        const style = icons[group.title] ?? {
                            icon: SlidersHorizontal,
                            tone: 'info' as const,
                        };
                        return (
                            <SettingsOverview
                                key={group.title}
                                title={group.title}
                                icon={style.icon}
                                tone={style.tone}
                                onEdit={() => begin(group.title)}
                            >
                                {group.title === 'Business identity' && (
                                    <div className="mb-4 flex items-center gap-4 border-b pb-4">
                                        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
                                            {saved.logoImage ? (
                                                <img
                                                    src={String(
                                                        saved.logoImage,
                                                    )}
                                                    alt="Business logo"
                                                    className="size-full object-contain"
                                                />
                                            ) : (
                                                <Building2
                                                    size={30}
                                                    className="text-muted-foreground"
                                                />
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-lg font-semibold break-words">
                                                {String(
                                                    saved.tradeName ||
                                                        saved.name,
                                                )}
                                            </p>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                {String(saved.businessType)}
                                            </p>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                {saved.logoImage
                                                    ? 'Business logo uploaded'
                                                    : 'Business logo not uploaded'}
                                            </p>
                                        </div>
                                    </div>
                                )}
                                {group.title === 'Payment methods' ? (
                                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                                        {group.fields.map((f) => {
                                            const Icon =
                                                paymentIcons[
                                                    f.key as keyof typeof paymentIcons
                                                ] ?? Wallet;
                                            return (
                                                <div
                                                    key={f.key}
                                                    className="flex items-center gap-3 rounded-lg border bg-background p-3"
                                                >
                                                    <div
                                                        className={
                                                            'flex size-10 shrink-0 items-center justify-center rounded-md ' +
                                                            (saved[f.key]
                                                                ? 'bg-primary/10 text-primary'
                                                                : 'bg-muted text-muted-foreground')
                                                        }
                                                    >
                                                        <Icon size={20} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-medium">
                                                            {f.label}
                                                        </p>
                                                        <p
                                                            className={
                                                                'mt-1 text-xs ' +
                                                                (saved[f.key]
                                                                    ? 'text-primary'
                                                                    : 'text-muted-foreground')
                                                            }
                                                        >
                                                            {saved[f.key]
                                                                ? 'Enabled'
                                                                : 'Disabled'}
                                                        </p>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div
                                        className={
                                            group.title ===
                                            'Receipt configuration'
                                                ? 'grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]'
                                                : ''
                                        }
                                    >
                                        <dl
                                            className={
                                                group.title ===
                                                'Receipt configuration'
                                                    ? 'grid grid-cols-2 gap-x-5 gap-y-4'
                                                    : 'grid grid-cols-2 gap-x-5 gap-y-4 lg:grid-cols-3'
                                            }
                                        >
                                            {group.fields
                                                .filter(
                                                    (f) =>
                                                        group.title !==
                                                            'Business identity' ||
                                                        f.key !== 'logoImage',
                                                )
                                                .map((f) => (
                                                    <div
                                                        key={f.key}
                                                        className={
                                                            f.type ===
                                                            'textarea'
                                                                ? 'col-span-2 min-w-0 lg:col-span-3'
                                                                : 'min-w-0'
                                                        }
                                                    >
                                                        <dt className="text-xs text-muted-foreground">
                                                            {f.label}
                                                        </dt>
                                                        <dd className="mt-1 text-sm font-medium break-words">
                                                            {f.key ===
                                                            'logoImage' ? (
                                                                saved.logoImage ? (
                                                                    <img
                                                                        src={String(
                                                                            saved.logoImage,
                                                                        )}
                                                                        alt="Saved business logo"
                                                                        className="size-12 rounded-md border object-contain"
                                                                    />
                                                                ) : (
                                                                    'Not uploaded'
                                                                )
                                                            ) : typeof f.initial ===
                                                              'boolean' ? (
                                                                <span
                                                                    className={
                                                                        'inline-flex items-center gap-1.5 ' +
                                                                        (saved[
                                                                            f
                                                                                .key
                                                                        ]
                                                                            ? 'text-primary'
                                                                            : 'text-muted-foreground')
                                                                    }
                                                                >
                                                                    <span
                                                                        className={
                                                                            'size-1.5 rounded-full ' +
                                                                            (saved[
                                                                                f
                                                                                    .key
                                                                            ]
                                                                                ? 'bg-emerald-500'
                                                                                : 'bg-muted-foreground')
                                                                        }
                                                                    />
                                                                    {saved[
                                                                        f.key
                                                                    ]
                                                                        ? 'Enabled'
                                                                        : 'Disabled'}
                                                                </span>
                                                            ) : f.key.endsWith(
                                                                  'Prefix',
                                                              ) ? (
                                                                <span className="font-mono text-xs">
                                                                    {String(
                                                                        saved[
                                                                            f
                                                                                .key
                                                                        ],
                                                                    )}
                                                                    -000001
                                                                </span>
                                                            ) : f.key ===
                                                                  'rate' ||
                                                              f.key ===
                                                                  'maxDiscount' ? (
                                                                String(
                                                                    saved[
                                                                        f.key
                                                                    ],
                                                                ) + '%'
                                                            ) : f.key ===
                                                              'expiryWarningDays' ? (
                                                                String(
                                                                    saved[
                                                                        f.key
                                                                    ],
                                                                ) + ' days'
                                                            ) : f.key ===
                                                                  'reorder' ||
                                                              f.key ===
                                                                  'safetyStock' ? (
                                                                String(
                                                                    saved[
                                                                        f.key
                                                                    ],
                                                                ) + ' units'
                                                            ) : (
                                                                String(
                                                                    saved[
                                                                        f.key
                                                                    ] ||
                                                                        'Not configured',
                                                                )
                                                            )}
                                                        </dd>
                                                    </div>
                                                ))}
                                            {group.title ===
                                                'Backup & recovery' && (
                                                <div>
                                                    <dt className="text-xs text-muted-foreground">
                                                        Last successful backup
                                                    </dt>
                                                    <dd className="mt-1 text-sm font-medium">
                                                        Not available
                                                    </dd>
                                                </div>
                                            )}
                                        </dl>
                                        {group.title ===
                                            'Receipt configuration' &&
                                            receiptPreview(saved)}
                                    </div>
                                )}
                            </SettingsOverview>
                        );
                    })}
                </div>
                {renderPreview(saved)}
                {sectionKey === 'system' && (
                    <section className="rounded-xl border bg-card">
                        <header className="flex items-center gap-3 border-b px-4 py-3">
                            <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                                <Server size={19} />
                            </div>
                            <h2 className="text-sm font-semibold">
                                System information
                            </h2>
                        </header>
                        <div className="space-y-4 p-4">
                            <dl className="grid grid-cols-2 gap-x-5 gap-y-4 lg:grid-cols-3">
                                {[
                                    ['Application', 'Precision Commerce'],
                                    [
                                        'Development phase',
                                        'Backend integration',
                                    ],
                                    ['Runtime environment', 'Not verified'],
                                    ['Backend', 'Laravel 13'],
                                    ['Frontend', 'React 19'],
                                    ['Database target', 'PostgreSQL 17'],
                                    ['Database health', 'Not verified'],
                                    ['Backup service', 'Not connected'],
                                    ['Maintenance controls', 'Not connected'],
                                ].map(([label, value]) => (
                                    <div key={label}>
                                        <dt className="text-xs text-muted-foreground">
                                            {label}
                                        </dt>
                                        <dd className="mt-1 text-sm font-medium">
                                            {value}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                            <div className="flex flex-wrap gap-2 border-t pt-3">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={exportPreferences}
                                >
                                    <Download size={16} />
                                    Export configuration
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    aria-expanded={showSystemDetails}
                                    onClick={() =>
                                        setShowSystemDetails((v) => !v)
                                    }
                                >
                                    <FileCode size={16} />
                                    {showSystemDetails
                                        ? 'Hide system details'
                                        : 'System details'}
                                </Button>
                            </div>
                            {showSystemDetails && (
                                <div className="rounded-lg border bg-background p-3 text-sm">
                                    <p className="font-medium">
                                        Configuration diagnostics
                                    </p>
                                    <p className="mt-2 text-xs text-muted-foreground">
                                        Inertia · TypeScript · Tailwind CSS.
                                        Configuration is stored in PostgreSQL.
                                        No runtime health probes, backup
                                        execution or server diagnostics are
                                        connected.
                                    </p>
                                </div>
                            )}
                            <p className="text-xs text-muted-foreground">
                                The export contains saved configuration, not a
                                database backup.
                            </p>
                        </div>
                    </section>
                )}
                {!editing && message && (
                    <p role="status" className="text-sm text-primary">
                        {message}
                    </p>
                )}
                <p className="flex items-start gap-2 text-xs text-muted-foreground">
                    <Info size={14} className="shrink-0" />
                    Configuration is shared through PostgreSQL. Payment-method
                    availability is enforced at checkout. Regional formatting,
                    reference prefixes, tax, discount, inventory-policy,
                    printer, notification and backup preferences do not change
                    those workflows.
                </p>
                <ConfirmationDialog
                    open={confirmSave}
                    tone="positive"
                    title="Save business configuration?"
                    description="Save these settings for all counters. Operational limits described on this page still apply."
                    confirmLabel="Save configuration"
                    onConfirm={() => void save()}
                    onCancel={() => setConfirmSave(false)}
                />
                <SettingsEditModal
                    processing={processing}
                    open={editing !== null}
                    title={
                        editing === 'all'
                            ? 'Edit ' + section.title + ' settings'
                            : 'Edit ' + (editing ?? 'settings')
                    }
                    description="Update configuration preferences."
                    dirty={dirty}
                    message={message}
                    error={error}
                    confirmClose={confirmClose}
                    onRequestClose={requestClose}
                    onKeepEditing={() => setConfirmClose(false)}
                    onDiscard={close}
                    onReset={reset}
                    onSave={() => setConfirmSave(true)}
                >
                    {editGroups.map((group) => (
                        <SettingsSection key={group.title} title={group.title}>
                            {group.fields.map((f) =>
                                f.key === 'logoImage' ? (
                                    <div
                                        key={f.key}
                                        className="space-y-2 sm:col-span-2"
                                    >
                                        <p className="text-sm font-medium">
                                            Business logo
                                        </p>
                                        <div className="flex flex-wrap items-center gap-3">
                                            <div className="flex size-16 items-center justify-center overflow-hidden rounded-lg border bg-background">
                                                {draft.logoImage ? (
                                                    <img
                                                        src={String(
                                                            draft.logoImage,
                                                        )}
                                                        alt="Business logo preview"
                                                        className="size-full object-contain"
                                                    />
                                                ) : (
                                                    <Building2 className="text-muted-foreground" />
                                                )}
                                            </div>
                                            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm">
                                                <ImagePlus size={15} />
                                                Choose image
                                                <input
                                                    type="file"
                                                    accept="image/png,image/jpeg,image/webp"
                                                    className="sr-only"
                                                    onChange={(e) => {
                                                        uploadLogo(
                                                            e.target.files?.[0],
                                                        );
                                                        e.target.value = '';
                                                    }}
                                                />
                                            </label>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                disabled={!draft.logoImage}
                                                onClick={() =>
                                                    update('logoImage', '')
                                                }
                                            >
                                                Remove
                                            </Button>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            PNG, JPEG or WebP · maximum 512 KB
                                        </p>
                                    </div>
                                ) : typeof f.initial === 'boolean' ? (
                                    <div
                                        key={f.key}
                                        className="flex min-h-14 items-center justify-between gap-3 rounded-lg border p-3 sm:col-span-2"
                                    >
                                        <span className="flex items-center gap-3">
                                            {group.title ===
                                                'Payment methods' &&
                                                (() => {
                                                    const Icon =
                                                        paymentIcons[
                                                            f.key as keyof typeof paymentIcons
                                                        ] ?? Wallet;
                                                    return (
                                                        <span className="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                                                            <Icon size={18} />
                                                        </span>
                                                    );
                                                })()}
                                            <span>
                                                <span className="block text-sm font-medium">
                                                    {f.label}
                                                </span>
                                                <span className="mt-1 block text-xs text-muted-foreground">
                                                    {f.help}
                                                </span>
                                            </span>
                                        </span>
                                        <SettingsSwitch
                                            label={f.label}
                                            checked={Boolean(draft[f.key])}
                                            onChange={(v) => update(f.key, v)}
                                        />
                                    </div>
                                ) : (
                                    <label
                                        key={f.key}
                                        className={
                                            'grid content-start gap-1.5 text-sm font-medium ' +
                                            (f.type === 'textarea'
                                                ? 'sm:col-span-2'
                                                : '')
                                        }
                                    >
                                        {f.label}
                                        {f.options ? (
                                            <select
                                                className="h-9 rounded-md border bg-background px-3 text-sm"
                                                value={String(draft[f.key])}
                                                onChange={(e) =>
                                                    update(
                                                        f.key,
                                                        e.target.value,
                                                    )
                                                }
                                            >
                                                {(f.key === 'defaultBranch'
                                                    ? [
                                                          ...f.options,
                                                          ...activeBranchNames,
                                                      ]
                                                    : f.options
                                                ).map((v) => (
                                                    <option key={v}>{v}</option>
                                                ))}
                                            </select>
                                        ) : f.type === 'textarea' ? (
                                            <textarea
                                                className="min-h-20 rounded-md border bg-background p-3 text-sm"
                                                value={String(draft[f.key])}
                                                onChange={(e) =>
                                                    update(
                                                        f.key,
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        ) : (
                                            <Input
                                                className="bg-background"
                                                type={f.type ?? 'text'}
                                                min={f.min}
                                                max={f.max}
                                                step={
                                                    f.type === 'number'
                                                        ? f.key === 'rate' ||
                                                          f.key ===
                                                              'maxDiscount'
                                                            ? '0.01'
                                                            : '1'
                                                        : undefined
                                                }
                                                required={f.required}
                                                value={String(draft[f.key])}
                                                onChange={(e) =>
                                                    update(
                                                        f.key,
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        )}{' '}
                                        {f.help && (
                                            <span className="text-xs font-normal text-muted-foreground">
                                                {f.help}
                                            </span>
                                        )}
                                    </label>
                                ),
                            )}
                        </SettingsSection>
                    ))}
                    {hasPreview && renderPreview(draft, true)}
                    {sectionKey === 'pos' &&
                        (editing === 'all' ||
                            editing === 'Receipt configuration') &&
                        receiptPreview(draft)}
                </SettingsEditModal>
            </main>
        </>
    );
}
