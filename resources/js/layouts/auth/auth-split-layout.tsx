import { Link } from '@inertiajs/react';
import { animate } from 'animejs';
import {
    Boxes,
    ChartNoAxesCombined,
    PackageCheck,
    ScanBarcode,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSplitLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const form = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (
            !form.current ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
        )
            return;
        const animation = animate(form.current, {
            opacity: [0, 1],
            y: [10, 0],
            duration: 350,
        });
        return () => {
            animation.revert();
        };
    }, []);
    return (
        <div className="grid min-h-dvh bg-background text-foreground lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <aside className="relative hidden flex-col overflow-hidden bg-[#18181b] p-12 text-white lg:flex xl:p-16">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-20"
                    style={{
                        backgroundImage:
                            'radial-gradient(circle at 80% 20%, #059669, transparent 48%), linear-gradient(#ffffff12 1px, transparent 1px), linear-gradient(90deg, #ffffff12 1px, transparent 1px)',
                        backgroundSize: '100% 100%, 48px 48px, 48px 48px',
                    }}
                />
                <Link
                    href={home()}
                    className="relative flex items-center gap-3 font-semibold"
                >
                    <span className="flex size-10 items-center justify-center rounded-lg bg-emerald-600">
                        <Boxes size={23} />
                    </span>
                    <span>Precision Commerce</span>
                </Link>
                <div className="relative my-auto max-w-lg space-y-7 py-16">
                    <p className="text-xs font-semibold tracking-[0.2em] text-emerald-300 uppercase">
                        Inventory &amp; point of sale
                    </p>
                    <h2 className="text-5xl leading-[1.12] font-semibold tracking-tight xl:text-6xl">
                        Clarity in every transaction.
                    </h2>
                    <p className="max-w-md text-base leading-relaxed text-zinc-300">
                        One focused workspace for your products, stock and
                        everyday sales.
                    </p>
                    <div className="grid gap-3 sm:grid-cols-3">
                        {[
                            { label: 'Inventory', Icon: PackageCheck },
                            { label: 'Checkout', Icon: ScanBarcode },
                            { label: 'Insights', Icon: ChartNoAxesCombined },
                        ].map(({ label, Icon }) => (
                            <div
                                key={label}
                                className="rounded-lg border border-white/15 bg-white/5 p-4"
                            >
                                <Icon
                                    className="mb-3 text-emerald-300"
                                    size={22}
                                />
                                <p className="text-sm text-zinc-200">{label}</p>
                            </div>
                        ))}
                    </div>
                </div>
                <p className="relative text-xs text-zinc-400">
                    Precision Commerce · Business management workspace
                </p>
            </aside>
            <div className="flex min-w-0 flex-col items-center justify-center px-6 py-12 sm:px-12">
                <div ref={form} className="w-full max-w-[400px] space-y-7">
                    <Link
                        href={home()}
                        className="flex items-center gap-3 font-semibold lg:hidden"
                    >
                        <span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                            <Boxes size={23} />
                        </span>
                        Precision Commerce
                    </Link>
                    <header className="space-y-2">
                        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
                            {title}
                        </h1>
                        <p className="text-sm leading-relaxed text-muted-foreground">
                            {description}
                        </p>
                    </header>
                    {children}
                </div>
            </div>
        </div>
    );
}
