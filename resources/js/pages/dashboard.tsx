import { Head, Link } from '@inertiajs/react';
import { ArrowUpRight, Boxes, Package, ShoppingCart, Wallet } from 'lucide-react';
import { animate } from 'animejs';
import { useEffect, useRef } from 'react';
import { dashboard } from '@/routes';

const metrics = [
    { label: 'Sales today', icon: Wallet },
    { label: 'Transactions', icon: ShoppingCart },
    { label: 'Products', icon: Package },
    { label: 'Low stock', icon: Boxes },
];

export default function Dashboard() {
    const panel = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!panel.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const motion = animate(panel.current, { opacity: [0, 1], y: [8, 0], duration: 280 });
        return () => { motion.revert(); };
    }, []);
    return (
        <>
            <Head title="Dashboard" />
            <main ref={panel} className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-8">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div><p className="text-xs font-semibold tracking-widest text-primary uppercase">Workspace / Overview</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Business overview</h1><p className="mt-1 text-sm text-muted-foreground">Your commerce operations, at a glance.</p></div>
                    <Link href="/pos" className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground">Open POS <ArrowUpRight size={16} /></Link>
                </header>
                <div className="rounded-lg border border-dashed bg-card p-3 text-sm text-muted-foreground">Preview workspace — business data is not connected yet. No figures are simulated.</div>
                <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Business metrics">
                    {metrics.map(({label, icon: Icon}) => <article key={label} className="rounded-xl border bg-card p-5"><div className="flex items-center justify-between text-sm text-muted-foreground">{label}<Icon size={18} /></div><div className="mt-5 text-3xl font-semibold tabular-nums">—</div><p className="mt-2 text-xs text-muted-foreground">Awaiting data</p></article>)}
                </section>
                <section className="grid gap-4 lg:grid-cols-3">
                    <article className="rounded-xl border bg-card p-6 lg:col-span-2"><h2 className="font-semibold">Sales performance</h2><p className="text-sm text-muted-foreground">Revenue and transaction trends</p><div className="flex min-h-52 items-center justify-center text-sm text-muted-foreground">Sales analytics will appear here.</div></article>
                    <article className="rounded-xl border bg-card p-6"><h2 className="font-semibold">Inventory health</h2><div className="flex min-h-52 flex-col items-center justify-center gap-3 text-center text-sm text-muted-foreground"><Boxes size={32}/><p>Stock insights will appear once inventory is connected.</p></div></article>
                </section>
                <section className="rounded-xl border bg-card p-6"><h2 className="font-semibold">Recent transactions</h2><p className="py-10 text-center text-sm text-muted-foreground">Transaction history is not connected yet.</p></section>
            </main>
        </>
    );
}
Dashboard.layout = { breadcrumbs: [{ title: 'Dashboard', href: dashboard() }] };
