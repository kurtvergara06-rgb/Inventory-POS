import { readDemo, writeDemo } from './connected-demo';
import { stockWrite } from './inventory-demo';
import type { StockEntry } from './inventory-demo';
import { loadCatalog } from '@/lib/demo-catalog';
export type Line = { sku: string; qty: number };
export type Request = {
    id: string;
    warehouse: string;
    date: string;
    reason: string;
    status:
        | 'Pending approval'
        | 'Approved'
        | 'Returned'
        | 'Rejected'
        | 'Converted to PO';
    lines: Line[];
    review: string;
};
export type Order = {
    id: string;
    pr: string;
    supplier: string;
    supplierId?: string;
    warehouse: string;
    date: string;
    lines: (Line & { cost: number })[];
    approved: boolean;
};
export type Receipt = {
    id: string;
    po: string;
    date: string;
    reference: string;
    remarks: string;
    lines: {
        sku: string;
        delivered: number;
        rejected: number;
        batch: string;
        expiry: string;
    }[];
};
export type Supplier = {
    id: string;
    code: string;
    name: string;
    tin: string;
    address: string;
    contact: string;
    phone: string;
    email: string;
    terms: string;
    leadTime: string;
    remarks: string;
    status: 'Active' | 'Inactive';
};
export type Data = {
    requests: Request[];
    orders: Order[];
    receipts: Receipt[];
    supplierRecords: Supplier[];
};
export const product = (sku: string) =>
    loadCatalog().find((p) => p.sku === sku);
export const dateNow = () =>
    new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(new Date());
export const total = (o: Order) =>
    o.lines.reduce((n, l) => n + l.qty * l.cost, 0);
export const accepted = (r: Receipt) =>
    r.lines.reduce((n, l) => n + l.delivered - l.rejected, 0);
export const remaining = (d: Data, o: Order, sku: string) =>
    (o.lines.find((l) => l.sku === sku)?.qty ?? 0) -
    d.receipts
        .filter((r) => r.po === o.id)
        .flatMap((r) => r.lines)
        .filter((l) => l.sku === sku)
        .reduce((n, l) => n + l.delivered - l.rejected, 0);
export const orderStatus = (d: Data, o: Order) =>
    !o.approved
        ? 'Pending approval'
        : o.lines.every((l) => remaining(d, o, l.sku) === 0)
          ? 'Completed'
          : o.lines.some((l) => remaining(d, o, l.sku) < l.qty)
            ? 'Partially received'
            : 'Awaiting delivery';
export const openOrder = (d: Data, o: Order) =>
    o.approved && o.lines.some((l) => remaining(d, o, l.sku) > 0);
export const nextId = (prefix: string, rows: { id: string }[]) =>
    prefix +
    '-' +
    String(
        Math.max(0, ...rows.map((r) => Number(r.id.split('-')[1]) || 0)) + 1,
    ).padStart(3, '0');
export const paymentTerms = [
    'Cash on delivery',
    'Net 7 days',
    'Net 15 days',
    'Net 30 days',
    'Net 60 days',
];
export const activeSuppliers = (d: Data) =>
    d.supplierRecords.filter((s) => s.status === 'Active');
export const supplierOrders = (d: Data, s: Supplier) =>
    d.orders.filter((o) => o.supplierId === s.id);
const empty: Data = {
    supplierRecords: [],
    orders: [],
    requests: [],
    receipts: [],
};
const key = 'commerce-purchasing-demo-v1';
export function load(): Data {
    try {
        const raw = readDemo(key);
        if (raw) {
            const d = JSON.parse(raw) as Data;
            if (
                Array.isArray(d.requests) &&
                Array.isArray(d.orders) &&
                Array.isArray(d.receipts)
            )
                return normalizeSuppliers(d);
        }
    } catch {
        /* fallback */
    }
    return empty;
}
export function persist(d: Data) {
    const prior = load(),
        events: StockEntry[] = [];
    for (const r of d.receipts.filter(
        (r) => !prior.receipts.some((old) => old.id === r.id),
    )) {
        const order = prior.orders.find((o) => o.id === r.po);
        if (!order?.approved)
            throw new Error('Receipt requires an authorized order.');
        const seen = new Set<string>();
        for (const l of r.lines) {
            if (
                seen.has(l.sku) ||
                !Number.isSafeInteger(l.delivered) ||
                !Number.isSafeInteger(l.rejected) ||
                l.delivered < 0 ||
                l.rejected < 0 ||
                l.rejected > l.delivered ||
                l.delivered > remaining(prior, order, l.sku) ||
                !product(l.sku)
            )
                throw new Error('Invalid receipt quantity.');
            seen.add(l.sku);
            const qty = l.delivered - l.rejected;
            if (qty)
                events.push({
                    reference: r.id,
                    sku: l.sku,
                    warehouse: order.warehouse,
                    quantity: qty,
                    at: r.date,
                    kind: 'Receiving',
                    batch: l.batch,
                    expiry: l.expiry,
                });
        }
    }
    writeDemo({ [key]: JSON.stringify(d), ...stockWrite(events) });
}
export function covered(
    d: Data,
    warehouse: string,
    sku: string,
    exclude?: string,
) {
    return (
        d.requests
            .filter(
                (p) =>
                    p.id !== exclude &&
                    p.warehouse === warehouse &&
                    ['Pending approval', 'Approved'].includes(p.status),
            )
            .some((p) => p.lines.some((l) => l.sku === sku)) ||
        d.orders.some(
            (o) => o.warehouse === warehouse && remaining(d, o, sku) > 0,
        )
    );
}

function normalizeSuppliers(d: Data): Data {
    const records = Array.isArray(d.supplierRecords)
        ? [...d.supplierRecords]
        : [];
    const orders = d.orders.map((o) => {
        if (o.supplierId) return o;
        let match = records.find(
            (s) => s.name.toLowerCase() === o.supplier.toLowerCase(),
        );
        if (!match) {
            const id = nextId('SUP', records);
            match = {
                id,
                code: id,
                name: o.supplier,
                tin: '',
                address: '',
                contact: '',
                phone: '',
                email: '',
                terms: paymentTerms[0],
                leadTime: '',
                remarks: 'Imported supplier',
                status: 'Inactive',
            };
            records.push(match);
        }
        return { ...o, supplierId: match.id };
    });
    return { ...d, supplierRecords: records, orders };
}
