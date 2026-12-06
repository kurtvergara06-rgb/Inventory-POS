import type { Product } from './catalog-product';
import { readDemo } from './connected-demo';
export type StockEntry = {
    reference: string;
    sku: string;
    warehouse: string;
    quantity: number;
    at: string;
    kind:
        | 'Receiving'
        | 'POS sale'
        | 'POS return'
        | 'Stock In'
        | 'Stock Out'
        | 'Transfer dispatch'
        | 'Transfer receipt'
        | 'Stock Adjustment'
        | 'Stock Count';
    batch?: string;
    expiry?: string;
};
const key = 'inventory-events';
export function stockEntries(): StockEntry[] {
    const raw = readDemo(key);
    if (raw === null) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) throw new Error('Invalid inventory events.');
    return data as StockEntry[];
}
export function balances(product: Product, entries = stockEntries()) {
    const values = new Map<string, number>([
        [product.warehouse, product.stock],
    ]);
    for (const e of entries)
        if (e.sku === product.sku)
            values.set(
                e.warehouse,
                (values.get(e.warehouse) ?? 0) + e.quantity,
            );
    return [...values].map(([warehouse, stock]) => ({ warehouse, stock }));
}
export function stockWrite(entries: StockEntry[]) {
    const existing = stockEntries();
    const refs = new Set(existing.map((e) => e.reference));
    if (
        entries.some(
            (e) =>
                refs.has(e.reference) ||
                !Number.isSafeInteger(e.quantity) ||
                !e.quantity,
        )
    )
        throw new Error('Invalid or repeated inventory posting.');
    return { [key]: JSON.stringify([...existing, ...entries]) };
}
