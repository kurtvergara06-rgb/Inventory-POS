import { readDemo, writeDemo } from './connected-demo';
import { loadSales } from './sales-demo';
import type { Sale } from './sales-demo';
import {
    branchWrite,
    checkoutShift,
    expectedCash,
    loadBranches,
} from './branch-demo';
import type { CheckoutCashier } from './branch-demo';
import { stockEntries, stockWrite } from './inventory-demo';
import type { StockEntry } from './inventory-demo';
import { loadBaseCatalog } from './demo-catalog';

export type ReturnStatus =
    | 'Pending approval'
    | 'Approved'
    | 'Rejected'
    | 'Completed';
export type ReturnLine = {
    sku: string;
    name: string;
    quantity: number;
    refundCents: number;
    restock: boolean;
};
export type ReturnRequest = {
    id: string;
    saleId: string;
    cashierId: number;
    cashierName: string;
    branchId: number;
    branchName: string;
    method: string;
    createdAt: string;
    reason: string;
    lines: ReturnLine[];
    totalCents: number;
    status: ReturnStatus;
    reviewedAt?: string;
    reviewRemarks?: string;
    completedAt?: string;
    refundSessionId?: number;
    refundCashierId?: number;
    refundCashierName?: string;
    reviewedBy?: string;
    refundReference?: string;
};
const key = 'commerce-returns-demo-v1';
export function loadReturns(): ReturnRequest[] {
    const raw = readDemo(key);
    if (raw === null) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) throw new Error('Invalid return ledger.');
    return data as ReturnRequest[];
}
const write = (rows: ReturnRequest[]) => ({ [key]: JSON.stringify(rows) });
function currentShift(cashier: CheckoutCashier | null) {
    const data = loadBranches();
    const session = data.sessions.find(
        (s) => s.cashierId === cashier?.id && !s.closedAt,
    );
    if (!cashier || !session)
        throw new Error('Open or resume your cashier shift in POS first.');
    return { data, ...checkoutShift(data, session.id, cashier) };
}
export function eligibleSale(s: Sale, branchId: number | null) {
    return (
        branchId !== null &&
        s.source === 'checkout' &&
        s.status === 'Completed' &&
        s.cashierId !== undefined &&
        s.branchId === branchId &&
        !!s.lines?.length &&
        ['Cash', 'Card', 'GCash', 'Maya'].includes(s.method)
    );
}
export function returnBranchId(cashier: CheckoutCashier | null): number | null {
    try {
        return currentShift(cashier).branch.id;
    } catch {
        return null;
    }
}
export function reservedQuantity(
    rows: ReturnRequest[],
    saleId: string,
    sku: string,
) {
    return rows
        .filter((r) => r.saleId === saleId && r.status !== 'Rejected')
        .flatMap((r) => r.lines)
        .filter((l) => l.sku === sku)
        .reduce((n, l) => n + l.quantity, 0);
}
export function refundForQuantity(
    net: number,
    originalQty: number,
    already: number,
    qty: number,
) {
    return (
        Math.round((net * (already + qty)) / originalQty) -
        Math.round((net * already) / originalQty)
    );
}
export function createReturn(
    cashier: CheckoutCashier | null,
    saleId: string,
    items: { sku: string; quantity: number; restock: boolean }[],
    reason: string,
) {
    const shift = currentShift(cashier),
        rows = loadReturns(),
        sale = loadSales().find((s) => s.id === saleId);
    if (
        !sale ||
        !eligibleSale(sale, shift.branch.id) ||
        sale.branchId !== shift.branch.id
    )
        throw new Error('Choose an eligible original sale from your branch.');
    if (
        !reason.trim() ||
        reason.trim().length > 300 ||
        !items.length ||
        new Set(items.map((i) => i.sku)).size !== items.length
    )
        throw new Error('Select returned items and enter a reason.');
    // Keep only one outstanding request per sale so rejection cannot alter allocation of rounded cents.
    if (
        rows.some(
            (r) =>
                r.saleId === saleId &&
                (r.status === 'Pending approval' || r.status === 'Approved'),
        )
    )
        throw new Error(
            'Complete or reject the existing return request first.',
        );
    const lines = items.map((item) => {
        const original = sale.lines?.find((l) => l.sku === item.sku);
        const used = reservedQuantity(rows, saleId, item.sku);
        if (
            !original ||
            !Number.isSafeInteger(item.quantity) ||
            item.quantity <= 0 ||
            item.quantity > original.quantity - used
        )
            throw new Error(
                'Return quantity exceeds the remaining original quantity.',
            );
        return {
            sku: item.sku,
            name: original.name,
            quantity: item.quantity,
            restock: item.restock,
            refundCents: refundForQuantity(
                original.netCents,
                original.quantity,
                used,
                item.quantity,
            ),
        };
    });
    const id =
        'RET-' +
        Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) =>
            b.toString(16).padStart(2, '0'),
        ).join('');
    const request: ReturnRequest = {
        id,
        saleId,
        cashierId: shift.cashier.id,
        cashierName: shift.cashier.name,
        branchId: shift.branch.id,
        branchName: shift.branch.name,
        method: sale.method,
        createdAt: new Date().toISOString(),
        reason: reason.trim(),
        lines,
        totalCents: lines.reduce((n, l) => n + l.refundCents, 0),
        status: 'Pending approval',
    };
    writeDemo(write([...rows, request]));
}
export function reviewReturn(id: string, approve: boolean, remarks: string) {
    const rows = loadReturns(),
        r = rows.find((r) => r.id === id);
    if (!r || r.status !== 'Pending approval')
        throw new Error('Request is no longer pending.');
    if (!approve && !remarks.trim())
        throw new Error('Rejection requires remarks.');
    writeDemo(
        write(
            rows.map((x) =>
                x.id === id
                    ? {
                          ...x,
                          status: approve ? 'Approved' : 'Rejected',
                          reviewedAt: new Date().toISOString(),
                          reviewRemarks: remarks.trim(),
                          reviewedBy: 'Manager',
                      }
                    : x,
            ),
        ),
    );
}
export function completeReturn(
    cashier: CheckoutCashier | null,
    id: string,
    reference: string,
) {
    const rows = loadReturns(),
        r = rows.find((r) => r.id === id),
        shift = currentShift(cashier);
    if (!r || r.status !== 'Approved' || r.branchId !== shift.branch.id)
        throw new Error(
            'An approved return and your eligible open shift are required.',
        );
    const sale = loadSales().find((s) => s.id === r.saleId);
    if (
        !sale ||
        !eligibleSale(sale, r.branchId) ||
        sale.branchId !== r.branchId ||
        sale.method !== r.method
    )
        throw new Error('Original sale is unavailable.');
    const ref = reference.trim().toUpperCase();
    if (
        r.method !== 'Cash' &&
        (ref.length < 3 ||
            ref.length > 100 ||
            rows.some(
                (x) => x.method === r.method && x.refundReference === ref,
            ))
    )
        throw new Error('Enter a unique external refund reference.');
    if (r.method === 'Cash' && r.totalCents > expectedCash(shift.session))
        throw new Error('Insufficient expected drawer cash for this refund.');
    const allEvents = stockEntries(),
        events: StockEntry[] = [],
        at = new Date().toISOString();
    for (const l of r.lines) {
        const original = sale.lines?.find((x) => x.sku === l.sku);
        const previous = rows
            .filter((x) => x.saleId === r.saleId && x.status === 'Completed')
            .flatMap((x) => x.lines)
            .filter((x) => x.sku === l.sku);
        const used = previous.reduce((n, x) => n + x.quantity, 0);
        if (
            !original ||
            !Number.isSafeInteger(l.quantity) ||
            l.quantity <= 0 ||
            l.quantity > original.quantity - used ||
            l.refundCents !==
                refundForQuantity(
                    original.netCents,
                    original.quantity,
                    used,
                    l.quantity,
                )
        )
            throw new Error(
                'Return amount or quantity no longer matches original sale.',
            );
        if (!l.restock) continue;
        if (!loadBaseCatalog().some((p) => p.sku === l.sku))
            throw new Error('Returned product no longer exists in catalog.');
        const allocations = allEvents.filter(
            (e) =>
                e.reference === sale.id &&
                e.sku === l.sku &&
                e.kind === 'POS sale',
        );
        let skip = previous
                .filter((x) => x.restock)
                .reduce((n, x) => n + x.quantity, 0),
            left = l.quantity;
        for (const e of allocations) {
            const originalQty = -e.quantity;
            const ignored = Math.min(skip, originalQty);
            skip -= ignored;
            const take = Math.min(left, originalQty - ignored);
            if (take > 0)
                events.push({
                    reference: r.id,
                    sku: l.sku,
                    warehouse: e.warehouse,
                    quantity: take,
                    at,
                    kind: 'POS return',
                });
            left -= take;
        }
        if (left > 0)
            throw new Error(
                'Original stock allocation unavailable; cannot restore stock safely.',
            );
    }
    if (r.totalCents !== r.lines.reduce((n, l) => n + l.refundCents, 0))
        throw new Error('Invalid refund total.');
    const next = {
        ...shift.session,
        movements:
            r.method === 'Cash' && r.totalCents > 0
                ? [
                      ...shift.session.movements,
                      {
                          kind: 'POS cash refund' as const,
                          amount: r.totalCents,
                          reason: r.id,
                          at,
                      },
                  ]
                : shift.session.movements,
    };
    writeDemo({
        ...write(
            rows.map((x) =>
                x.id === id
                    ? {
                          ...x,
                          status: 'Completed',
                          completedAt: at,
                          refundSessionId: shift.session.id,
                          refundCashierId: shift.cashier.id,
                          refundCashierName: shift.cashier.name,
                          refundReference:
                              r.method === 'Cash' ? undefined : ref,
                      }
                    : x,
            ),
        ),
        ...stockWrite(events),
        ...branchWrite({
            ...shift.data,
            sessions: shift.data.sessions.map((s) =>
                s.id === next.id ? next : s,
            ),
        }),
    });
}
