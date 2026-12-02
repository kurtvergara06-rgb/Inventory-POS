import { Head } from '@inertiajs/react';
import { Barcode, ShoppingCart } from 'lucide-react';
import { useEffect, useRef } from 'react';

export default function Pos() {
    const scanner = useRef<HTMLInputElement>(null);
    useEffect(() => {
        const focus = (event: KeyboardEvent) => {
            if (event.key === 'F2') { event.preventDefault(); scanner.current?.focus(); }
        };
        window.addEventListener('keydown', focus);
        return () => window.removeEventListener('keydown', focus);
    }, []);
    return (
        <>
            <Head title="Point of Sale" />
            <main className="mx-auto w-full max-w-[1600px] space-y-4 p-4 md:p-6">
                <header><p className="text-xs font-semibold tracking-widest text-primary uppercase">Commerce / Checkout</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Point of sale</h1><p className="text-sm text-muted-foreground">Interface preview — transactions are disabled until the sales backend is implemented.</p></header>
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
                    <section className="min-h-[480px] rounded-xl border bg-card p-4">
                        <label className="flex items-center gap-3 rounded-lg border p-3 focus-within:ring-2 focus-within:ring-ring"><Barcode size={22}/><input ref={scanner} aria-label="Barcode or product search preview" placeholder="Scan barcode or search product" className="min-w-0 flex-1 bg-transparent outline-none"/><kbd className="rounded border px-2 py-1 text-xs text-muted-foreground">F2</kbd></label>
                        <div className="flex min-h-80 flex-col items-center justify-center gap-3 text-center text-muted-foreground"><Barcode size={40}/><p>Product catalog not connected</p><p className="text-xs">Scanning is not processed in this preview.</p></div>
                    </section>
                    <aside className="flex flex-col rounded-xl border bg-card p-5"><h2 className="text-lg font-semibold">Current sale</h2><div className="flex min-h-56 flex-1 flex-col items-center justify-center gap-3 text-muted-foreground"><ShoppingCart size={36}/><p>Cart preview</p></div><div className="space-y-3 border-t pt-4 text-sm"><div className="flex justify-between"><span>Subtotal</span><span>—</span></div><div className="flex justify-between"><span>Tax</span><span>—</span></div><div className="flex justify-between border-t pt-3 text-lg font-semibold"><span>Total</span><span>—</span></div><button disabled className="w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground opacity-50">Payment unavailable</button></div></aside>
                </div>
            </main>
        </>
    );
}
Pos.layout = { breadcrumbs: [{ title: 'Point of Sale', href: '/pos' }] };
