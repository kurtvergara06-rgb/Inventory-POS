import { customerSnapshot } from './customers-demo';
import type { CheckoutCashier } from './branch-demo';
import { branchWrite, checkoutShift, loadBranches } from './branch-demo';
import { readDemo, writeDemo } from './connected-demo';
import { loadBaseCatalog, sellable } from './demo-catalog';
import { balances, stockWrite } from './inventory-demo';
import type { StockEntry } from './inventory-demo';
import { sellingWarehouse } from './warehouse-demo';

export type SaleLine = {
    sku: string;
    name: string;
    quantity: number;
    unitCents: number;
    grossCents: number;
    discountCents: number;
    netCents: number;
};
export type Sale = {
    id: string;
    customerId?: string | null;
    customerType?: 'Retail' | 'Wholesale' | null;
    sessionId?: number;
    cashierId?: number;
    registerId?: number;
    registerCode?: string;
    branchId?: number;
    date: string | null;
    cashier: string | null;
    branch: string | null;
    customer: string;
    method: string;
    pricing: string | null;
    status: 'Completed' | 'Voided';
    totalCents: number;
    subtotalCents: number | null;
    discountCents: number | null;
    receivedCents: number | null;
    changeCents: number | null;
    lines: SaleLine[] | null;
    source: 'legacy' | 'checkout';
    paymentReference?: string;
    paymentVerifiedAt?: string;
};
const key = 'commerce-sales-demo-v1';
export function loadSales(): Sale[] {
    if (typeof window === 'undefined') return [];
    const raw = readDemo(key);
    if (raw === null) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) throw new Error('Invalid sales ledger.');
    return data as Sale[];
}
export function allocateDiscount(
    lines: Omit<SaleLine, 'discountCents' | 'netCents'>[],
    discount: number,
): SaleLine[] {
    const total = lines.reduce((s, l) => s + l.grossCents, 0);
    let cumulative = 0,
        allocated = 0;
    return lines.map((l) => {
        cumulative += l.grossCents;
        const next = total ? Math.round((discount * cumulative) / total) : 0;
        const share = next - allocated;
        allocated = next;
        return { ...l, discountCents: share, netCents: l.grossCents - share };
    });
}
export function cashTenderCents(value: string): number | null {
    const text = value.trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
    const [whole, fraction = ''] = text.split('.');
    const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    return Number.isSafeInteger(cents) ? cents : null;
}
export function paymentReferenceError(
    method: string,
    value: string,
    verified: boolean,
    records = loadSales(),
): string {
    if (method === 'Cash') return '';
    const reference = value.trim().toUpperCase();
    if (!verified || reference.length < 3 || reference.length > 100)
        return 'Enter a payment reference and confirm the entry.';
    if (
        records.some(
            (r) =>
                r.method === method &&
                r.paymentReference?.trim().toUpperCase() === reference,
        )
    )
        return 'Payment reference already recorded.';
    return '';
}
export function recordSale(sale: Sale, cashier: CheckoutCashier) {
    const customer = customerSnapshot(sale.customerId ?? null);
    if (
        sale.customer !== customer.customer ||
        sale.customerType !== customer.customerType
    )
        throw new Error(
            'Customer selection changed. Select the customer again.',
        );
    const records = loadSales();
    if (records.some((r) => r.id === sale.id))
        throw new Error('Sale already recorded.');
    if (
        sale.source !== 'checkout' ||
        sale.status !== 'Completed' ||
        !sale.lines?.length ||
        sale.totalCents < 0 ||
        !Number.isSafeInteger(sale.totalCents) ||
        sale.lines.some(
            (l) =>
                !Number.isSafeInteger(l.quantity) ||
                l.quantity <= 0 ||
                !Number.isSafeInteger(l.unitCents) ||
                l.unitCents < 0 ||
                l.grossCents !== l.quantity * l.unitCents ||
                l.discountCents < 0 ||
                l.netCents !== l.grossCents - l.discountCents ||
                l.netCents < 0,
        ) ||
        sale.lines.reduce((s, l) => s + l.netCents, 0) !== sale.totalCents
    )
        throw new Error('Invalid sale totals.');
    if (
        sale.subtotalCents !==
            sale.lines.reduce((s, l) => s + l.grossCents, 0) ||
        sale.discountCents !==
            sale.lines.reduce((s, l) => s + l.discountCents, 0) ||
        !Number.isSafeInteger(sale.subtotalCents) ||
        !Number.isSafeInteger(sale.discountCents) ||
        sale.lines.some(
            (l) =>
                !Number.isSafeInteger(l.grossCents) ||
                !Number.isSafeInteger(l.discountCents) ||
                !Number.isSafeInteger(l.netCents),
        )
    )
        throw new Error('Invalid sale breakdown.');
    if (
        sale.method === 'Cash' &&
        (sale.receivedCents === null ||
            !Number.isSafeInteger(sale.receivedCents) ||
            sale.receivedCents < sale.totalCents ||
            sale.changeCents !== sale.receivedCents - sale.totalCents)
    )
        throw new Error('Invalid cash received.');
    if (!['Cash', 'Card', 'GCash', 'Maya'].includes(sale.method))
        throw new Error('Unsupported payment method.');
    if (sale.method !== 'Cash') {
        const reference = sale.paymentReference?.trim().toUpperCase();
        if (
            !reference ||
            reference.length < 3 ||
            reference.length > 100 ||
            !sale.paymentVerifiedAt ||
            !Number.isFinite(Date.parse(sale.paymentVerifiedAt))
        )
            throw new Error(
                'Confirm the payment entry and supply a reference.',
            );
        if (sale.receivedCents !== null || sale.changeCents !== null)
            throw new Error(
                'Non-cash sales cannot include cash tender or change.',
            );
        const issue = paymentReferenceError(
            sale.method,
            reference,
            true,
            records,
        );
        if (issue) throw new Error(issue);
    }
    if (sale.sessionId === undefined || sale.cashierId !== cashier.id)
        throw new Error('Open a register shift before checkout.');
    const branchData = loadBranches();
    const shift = checkoutShift(branchData, sale.sessionId, cashier);
    if (
        sale.registerId !== shift.register.id ||
        sale.branchId !== shift.branch.id ||
        sale.registerCode !== shift.register.code ||
        sale.cashier !== shift.cashier.name ||
        sale.branch !== shift.branch.name
    )
        throw new Error('Register shift attribution changed.');
    const warehouse = sellingWarehouse(
        shift.branch.id,
        shift.session.sellingWarehouseId ?? shift.register.sellingWarehouseId,
    );
    if (!warehouse)
        throw new Error(
            'The register shift requires an active selling warehouse in its branch.',
        );
    const nextSession = {
        ...shift.session,
        sellingWarehouseId: warehouse.id,
        branchId: shift.branch.id,
        branchName: shift.branch.name,
        registerCode: shift.register.code,
        movements:
            sale.method === 'Cash' && sale.totalCents > 0
                ? [
                      ...shift.session.movements,
                      {
                          kind: 'POS cash sale' as const,
                          amount: sale.totalCents,
                          reason: sale.id,
                          at: sale.date ?? new Date().toISOString(),
                      },
                  ]
                : shift.session.movements,
    };
    const catalog = loadBaseCatalog(),
        events: StockEntry[] = [];
    const requested = new Map<string, number>();
    for (const line of sale.lines)
        requested.set(line.sku, (requested.get(line.sku) ?? 0) + line.quantity);
    for (const [sku, quantity] of requested) {
        const p = catalog.find((p) => p.sku === sku);
        if (!p || !sellable(p))
            throw new Error('Product is not available for sale.');
        let left = quantity;
        for (const b of balances(p).filter(
            (b) => b.warehouse === warehouse.name,
        )) {
            const take = Math.min(left, Math.max(0, b.stock));
            if (take > 0)
                events.push({
                    reference: sale.id,
                    sku,
                    warehouse: b.warehouse,
                    quantity: -take,
                    at: sale.date ?? new Date().toISOString(),
                    kind: 'POS sale',
                });
            left -= take;
        }
        if (left > 0) throw new Error('Insufficient stock for ' + p.name + '.');
    }
    writeDemo({
        [key]: JSON.stringify([...records, sale]),
        ...stockWrite(events),
        ...branchWrite({
            ...branchData,
            sessions: branchData.sessions.map((s) =>
                s.id === nextSession.id ? nextSession : s,
            ),
        }),
    });
}
export const saleMoney = (cents: number | null) =>
    cents === null
        ? '—'
        : new Intl.NumberFormat('en-PH', {
              style: 'currency',
              currency: 'PHP',
          }).format(cents / 100);
