import { readDemo, writeDemo } from './connected-demo';
import { balances, stockEntries } from './inventory-demo';
import type { Product } from '@/lib/catalog-product';
const catalogKey = 'commerce-product-catalog-demo-v1';
export function loadBaseCatalog(): Product[] {
    const raw = readDemo(catalogKey);
    if (raw === null) return [];
    const rows: unknown = JSON.parse(raw);
    if (!Array.isArray(rows)) throw new Error('Invalid product catalog.');
    return rows as Product[];
}
export function loadCatalog(): Product[] {
    return loadBaseCatalog().map((p) => ({
        ...p,
        stock: balances(p).reduce((n, b) => n + b.stock, 0),
    }));
}
export function loadCheckoutCatalog(
    warehouses: ReadonlySet<string>,
): Product[] {
    const entries = stockEntries();
    return loadBaseCatalog()
        .filter(sellable)
        .flatMap((product) => {
            const stock = balances(product, entries).reduce(
                (total, balance) =>
                    warehouses.has(balance.warehouse)
                        ? total + Math.max(0, balance.stock)
                        : total,
                0,
            );
            return stock > 0 ? [{ ...product, stock }] : [];
        });
}
export function loadWarehouseCatalog(): Product[] {
    return loadBaseCatalog().flatMap((p) =>
        balances(p).map((b) => ({ ...p, ...b })),
    );
}
export function saveCatalog(records: Product[]) {
    const base = loadBaseCatalog();
    writeDemo({
        [catalogKey]: JSON.stringify(
            records.map((p) => {
                const old = base.find((b) => b.sku === p.sku);
                return {
                    ...p,
                    stock: old?.stock ?? 0,
                    warehouse: old?.warehouse ?? p.warehouse,
                };
            }),
        ),
    });
}
export const sellable = (p: Product) =>
    p.active !== false && Number.isFinite(p.price) && p.price > 0;
