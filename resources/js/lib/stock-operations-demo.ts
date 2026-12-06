import { loadBaseCatalog } from './demo-catalog';
import { balances, stockEntries, stockWrite } from './inventory-demo';
import type { StockEntry } from './inventory-demo';
import { loadWarehouses } from './warehouse-demo';
import { loadBranches } from './branch-demo';

export function activeWarehouseNames() {
    const branches = loadBranches().branches;
    return loadWarehouses()
        .filter(
            (w) =>
                w.status === 'Active' &&
                branches.some(
                    (b) => b.id === w.branchId && b.status === 'Active',
                ),
        )
        .map((w) => w.name);
}
export function quantityAt(sku: string, warehouse: string) {
    const p = loadBaseCatalog().find((p) => p.sku === sku);
    if (!p) throw new Error('Product no longer exists: ' + sku);
    return balances(p).find((b) => b.warehouse === warehouse)?.stock ?? 0;
}
export function requireWarehouse(name: string) {
    if (!activeWarehouseNames().includes(name))
        throw new Error('Select an active warehouse: ' + name);
}
export function validatedPosting(entries: StockEntry[]) {
    const base = loadBaseCatalog(),
        previous = stockEntries(),
        running = new Map<string, number>();
    for (const e of entries) {
        requireWarehouse(e.warehouse);
        const product = base.find((p) => p.sku === e.sku);
        if (!product) throw new Error('Unknown product: ' + e.sku);
        const key = JSON.stringify([e.sku, e.warehouse]);
        const current =
            running.get(key) ??
            balances(product, previous).find((b) => b.warehouse === e.warehouse)
                ?.stock ??
            0;
        const next = current + e.quantity;
        if (!Number.isSafeInteger(next) || next < 0)
            throw new Error(
                'Insufficient stock or invalid quantity for ' +
                    e.sku +
                    ' in ' +
                    e.warehouse,
            );
        running.set(key, next);
    }
    return stockWrite(entries);
}
