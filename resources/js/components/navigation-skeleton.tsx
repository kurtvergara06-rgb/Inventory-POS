import type { ReactNode } from 'react';
import { usePage } from '@inertiajs/react';
import { Skeleton } from '@/components/ui/skeleton';
import { useNavigationSkeleton } from '@/hooks/use-navigation-skeleton';

type Shape = 'dashboard' | 'table' | 'catalog' | 'reports' | 'settings' | 'pos';

function shapeFor(url: string): Shape {
    const path = url.split(/[?#]/, 1)[0];
    if (path === '/dashboard' || path === '/business-operations')
        return 'dashboard';
    if (path === '/pos') return 'pos';
    if (path.endsWith('-reports')) return 'reports';
    if (
        path === '/products' ||
        path === '/inventory' ||
        path.startsWith('/products/')
    )
        return 'catalog';
    if (
        path.startsWith('/settings') ||
        path.startsWith('/business-settings') ||
        path === '/team/roles' ||
        path === '/team/permissions'
    )
        return 'settings';
    return 'table';
}

function Kpis() {
    return (
        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
                <div
                    key={i}
                    className="space-y-3 rounded-xl border bg-card p-4"
                >
                    <div className="flex items-center justify-between">
                        <Skeleton className="h-3 w-28 max-w-[65%]" />
                        <Skeleton className="size-9 rounded-lg" />
                    </div>
                    <Skeleton className="h-7 w-24" />
                    <div className="border-t pt-3">
                        <Skeleton className="h-2.5 w-32 max-w-full" />
                    </div>
                </div>
            ))}
        </div>
    );
}

function Table({
    catalog = false,
    rows = 7,
}: {
    catalog?: boolean;
    rows?: number;
}) {
    return (
        <div className="overflow-hidden rounded-xl border bg-card">
            <div className="flex gap-2 border-b p-3">
                <Skeleton className="h-9 flex-1" />
                <Skeleton className="h-9 w-16" />
                <Skeleton className="hidden h-9 w-16 sm:block" />
                <Skeleton className="hidden h-9 w-20 md:block" />
            </div>
            <div className="overflow-hidden">
                <div className="grid min-w-[560px] grid-cols-[2fr_1fr_1fr_1fr_80px] gap-4 border-b bg-muted/30 px-4 py-3">
                    {Array.from({ length: 5 }, (_, i) => (
                        <Skeleton key={i} className="h-3 w-16 max-w-full" />
                    ))}
                </div>
                {Array.from({ length: rows }, (_, i) => (
                    <div
                        key={i}
                        className="grid min-w-[560px] grid-cols-[2fr_1fr_1fr_1fr_80px] items-center gap-4 border-b px-4 py-3"
                    >
                        <div className="flex items-center gap-3">
                            {catalog && (
                                <Skeleton className="size-10 shrink-0" />
                            )}
                            <div className="min-w-0 flex-1 space-y-2">
                                <Skeleton className="h-3 w-4/5" />
                                <Skeleton className="h-2.5 w-2/5" />
                            </div>
                        </div>
                        <Skeleton className="h-3 w-4/5" />
                        <Skeleton className="h-3 w-3/5" />
                        <Skeleton className="h-6 w-20 max-w-full" />
                        <Skeleton className="h-8 w-16" />
                    </div>
                ))}
            </div>
            <div className="flex justify-between p-3">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-7 w-24" />
            </div>
        </div>
    );
}

function Charts() {
    return (
        <div className="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
            <div className="space-y-4 rounded-lg border bg-card p-4">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-48 max-w-full" />
                <div className="flex h-48 items-end gap-3 px-2">
                    {[38, 64, 48, 82, 57, 91, 66, 73].map((h, i) => (
                        <Skeleton
                            key={i}
                            className="flex-1 rounded-t-md"
                            style={{ height: h + '%' }}
                        />
                    ))}
                </div>
            </div>
            <div className="space-y-4 rounded-lg border bg-card p-4">
                <Skeleton className="h-4 w-36" />
                <div className="flex items-center gap-4">
                    <Skeleton className="size-24 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-4">
                        {[0, 1, 2].map((i) => (
                            <Skeleton key={i} className="h-3 w-full" />
                        ))}
                    </div>
                </div>
                <Skeleton className="h-3 w-28" />
            </div>
        </div>
    );
}

function Settings() {
    return (
        <div className="grid gap-3 lg:grid-cols-[240px_minmax(0,1fr)]">
            <div className="space-y-3 rounded-lg border bg-card p-4">
                {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                ))}
            </div>
            <div className="space-y-5 rounded-lg border bg-card p-5">
                <Skeleton className="h-5 w-44" />
                {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="space-y-2">
                        <Skeleton className="h-3 w-28" />
                        <Skeleton className="h-10 w-full" />
                    </div>
                ))}
                <Skeleton className="h-9 w-28" />
            </div>
        </div>
    );
}

function Pos() {
    return (
        <div className="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
            <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Table catalog rows={5} />
            </div>
            <div className="space-y-4 rounded-lg border bg-card p-4">
                <Skeleton className="h-5 w-32" />
                {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex justify-between">
                        <Skeleton className="h-3 w-32" />
                        <Skeleton className="h-3 w-16" />
                    </div>
                ))}
                <div className="border-t pt-4">
                    <Skeleton className="h-12 w-full" />
                </div>
            </div>
        </div>
    );
}

export function WorkspaceSkeleton({ target }: { target: string }) {
    const shape = shapeFor(target);
    return (
        <div
            aria-hidden="true"
            className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6"
        >
            <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-8 w-56 max-w-full" />
                    <Skeleton className="h-3 w-72 max-w-full" />
                </div>
                {shape !== 'pos' && (
                    <Skeleton className="hidden h-10 w-32 sm:block" />
                )}
            </div>
            {shape === 'pos' ? (
                <Pos />
            ) : shape === 'settings' ? (
                <Settings />
            ) : (
                <>
                    <Kpis />
                    {(shape === 'dashboard' || shape === 'reports') && (
                        <Charts />
                    )}
                    <Table
                        catalog={shape === 'catalog'}
                        rows={shape === 'dashboard' ? 3 : 7}
                    />
                </>
            )}
        </div>
    );
}

export default function NavigationSkeleton({
    children,
    disabled = false,
}: {
    children: ReactNode;
    disabled?: boolean;
}) {
    const { url } = usePage();
    const target = useNavigationSkeleton(url);
    const busy = !!target && !disabled;
    return (
        <div className="min-w-0" aria-busy={busy}>
            <div hidden={busy}>{children}</div>
            {busy && target && (
                <>
                    <span role="status" className="sr-only">
                        Loading workspace…
                    </span>
                    <WorkspaceSkeleton target={target} />
                </>
            )}
        </div>
    );
}
