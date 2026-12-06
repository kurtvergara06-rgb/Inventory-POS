import type { CostEvent } from '@/lib/financial-reporting';
import type { CheckoutCashier } from './branch-demo';
import { loadSales } from './sales-demo';
import { loadReturns } from './returns-demo';
import { loadWarehouseCatalog, loadCatalog } from './demo-catalog';
import { loadWarehouses } from './warehouse-demo';
import { loadBranches, checkoutShift } from './branch-demo';
import { stockEntries } from './inventory-demo';
export const money = (c: number) =>
    new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(c / 100);
export const sum = <T>(a: T[], f: (x: T) => number) =>
    a.reduce((n, x) => n + f(x), 0);
export function reportDate(value: string) {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(new Date(value));
}
export function reportData() {
    const sales = loadSales().filter(
        (s) =>
            s.source === 'checkout' &&
            s.status === 'Completed' &&
            s.date !== null,
    );
    const refunds = loadReturns().filter(
        (r) =>
            r.status === 'Completed' &&
            r.completedAt &&
            sales.some((s) => s.id === r.saleId),
    );
    const warehouses = loadWarehouses(),
        branches = loadBranches().branches;
    const stock = loadWarehouseCatalog().map((p) => ({
        ...p,
        branch:
            branches.find(
                (b) =>
                    b.id ===
                    warehouses.find((w) => w.name === p.warehouse)?.branchId,
            )?.name ?? 'Unassigned',
        valuationCents: null as number | null,
        unknownCostUnits: p.stock,
        costCents:
            typeof p.cost === 'number' && Number.isFinite(p.cost) && p.cost > 0
                ? Math.round(p.cost * 100)
                : null,
    }));
    return {
        costEvents: [] as CostEvent[],
        sales,
        refunds,
        stock,
        products: loadCatalog(),
        events: stockEntries(),
        branches,
    };
}
export function salesTotals(
    data: ReturnType<typeof reportData>,
    start: string,
    end: string,
    branch = 'All branches',
) {
    const inRange = (v: string) =>
        reportDate(v) >= start && reportDate(v) <= end;
    const sales = data.sales.filter(
        (s) =>
            s.date &&
            inRange(s.date) &&
            (branch === 'All branches' || s.branch === branch),
    );
    const refunds = data.refunds.filter(
        (r) =>
            r.completedAt &&
            inRange(r.completedAt) &&
            (branch === 'All branches' || r.branchName === branch),
    );
    const gross = sum(sales, (s) => s.totalCents),
        refund = sum(refunds, (r) => r.totalCents);
    return { sales, refunds, gross, refund, net: gross - refund };
}
export function cashierOverview(cashier: CheckoutCashier | null) {
    if (!cashier) return null;
    const data = loadBranches(),
        session = data.sessions.find(
            (s) => s.cashierId === cashier.id && !s.closedAt,
        );
    if (!session) return null;
    try {
        return checkoutShift(data, session.id, cashier);
    } catch {
        return null;
    }
}
