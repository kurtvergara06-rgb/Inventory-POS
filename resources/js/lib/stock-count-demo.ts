import { readDemo, writeDemo } from './connected-demo';
import { loadBaseCatalog } from './demo-catalog';
import { stockEntries } from './inventory-demo';
import type { StockEntry } from './inventory-demo';
import {
    quantityAt,
    requireWarehouse,
    validatedPosting,
} from './stock-operations-demo';
export type CountLine = {
    sku: string;
    name: string;
    expected: number;
    counted: number;
};
export type StockCount = {
    id: string;
    warehouse: string;
    createdAt: string;
    reason: string;
    status: 'Pending approval' | 'Completed' | 'Rejected';
    lines: CountLine[];
    reviewedAt?: string;
    reviewRemarks?: string;
    reviewedBy?: string;
    eventVersion?: number;
};
const key = 'commerce-stock-count-demo-v1';
export function loadCounts(): StockCount[] {
    const raw = readDemo(key);
    if (raw === null) return [];
    const rows: unknown = JSON.parse(raw);
    if (!Array.isArray(rows)) throw new Error('Invalid count ledger.');
    return rows as StockCount[];
}
export function submitCount(
    warehouse: string,
    lines: CountLine[],
    reason: string,
    version: number,
) {
    requireWarehouse(warehouse);
    const rows = loadCounts();
    if (
        !reason.trim() ||
        reason.trim().length > 500 ||
        !lines.length ||
        new Set(lines.map((l) => l.sku)).size !== lines.length
    )
        throw new Error('Enter count quantities and a reason.');
    if (
        rows.some(
            (r) => r.warehouse === warehouse && r.status === 'Pending approval',
        )
    )
        throw new Error(
            'Resolve the existing pending count for this warehouse first.',
        );
    if (stockEntries().length !== version)
        throw new Error(
            'Inventory changed while counting. Start a fresh count.',
        );
    const catalog = loadBaseCatalog();
    for (const l of lines) {
        if (
            !catalog.some((p) => p.sku === l.sku) ||
            quantityAt(l.sku, warehouse) !== l.expected ||
            !Number.isSafeInteger(l.counted) ||
            l.counted < 0
        )
            throw new Error('Invalid or stale count for ' + l.sku);
    }
    const id = 'CNT-' + crypto.randomUUID();
    const item: StockCount = {
        id,
        warehouse,
        createdAt: new Date().toISOString(),
        reason: reason.trim(),
        status: 'Pending approval',
        lines,
        eventVersion: version,
    };
    writeDemo({ [key]: JSON.stringify([...rows, item]) });
}
export function reviewCount(id: string, approve: boolean, remarks: string) {
    const rows = loadCounts(),
        item = rows.find((r) => r.id === id && r.status === 'Pending approval');
    if (!item) throw new Error('Count no longer pending.');
    if (!approve && !remarks.trim())
        throw new Error('Rejection requires remarks.');
    const at = new Date().toISOString(),
        events: StockEntry[] = [];
    if (approve) {
        requireWarehouse(item.warehouse);
        const changes = stockEntries().slice(item.eventVersion ?? 0);
        for (const l of item.lines) {
            if (
                quantityAt(l.sku, item.warehouse) !== l.expected ||
                changes.some(
                    (e) => e.sku === l.sku && e.warehouse === item.warehouse,
                )
            )
                throw new Error(
                    'Stock changed since counting. Reject this count and recount affected items.',
                );
            if (!Number.isSafeInteger(l.counted) || l.counted < 0)
                throw new Error('Invalid counted quantity.');
            const quantity = l.counted - l.expected;
            if (quantity)
                events.push({
                    reference: item.id,
                    sku: l.sku,
                    warehouse: item.warehouse,
                    quantity,
                    kind: 'Stock Count',
                    at,
                });
        }
    }
    writeDemo({
        [key]: JSON.stringify(
            rows.map((r) =>
                r.id === id
                    ? {
                          ...r,
                          status: approve ? 'Completed' : 'Rejected',
                          reviewedAt: at,
                          reviewRemarks: remarks.trim(),
                          reviewedBy: 'Manager',
                      }
                    : r,
            ),
        ),
        ...validatedPosting(events),
    });
}
