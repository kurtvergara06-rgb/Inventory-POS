import { RequestAttempt } from '@/lib/request-attempt';
import { createContext, useContext, useReducer, useRef } from 'react';
import type { ReactNode, MutableRefObject } from 'react';
import { usePage } from '@inertiajs/react';
import { toast } from 'sonner';
import type { BranchDemo, CheckoutCashier } from '@/lib/branch-demo';
import type { Sale } from '@/lib/sales-demo';
import type { ReturnRequest } from '@/lib/returns-demo';
import type { Customer } from '@/lib/customers-demo';
import type { InventorySnapshot } from '@/hooks/use-inventory-workspace';
export type CommerceData = {
    payments: Record<string, string | boolean>;
    inventory: InventorySnapshot;
    branches: BranchDemo;
    sales: Sale[];
    returns: ReturnRequest[];
    customers: Customer[];
    occupiedRegisters: number[];
    held: {
        id: number;
        cart: Record<string, number>;
        pricing: 'Retail' | 'Wholesale';
        customer: string;
        customerId: string | null;
    }[];
};
type Result = { data: CommerceData; sale: Sale | null };
type Context = {
    snapshot: MutableRefObject<CommerceData | undefined>;
    command: (action: string, payload: object) => Promise<Result>;
};
const CommerceContext = createContext<Context | null>(null);
export function CommerceProvider({ children }: { children: ReactNode }) {
    const { serverCommerce } = usePage<{ serverCommerce?: CommerceData }>()
        .props;
    const snapshot = useRef(serverCommerce),
        last = useRef(serverCommerce),
        pending = useRef(false),
        attempt = useRef(new RequestAttempt());
    const [, redraw] = useReducer((value: number) => value + 1, 0);
    if (last.current !== serverCommerce) {
        last.current = serverCommerce;
        snapshot.current = serverCommerce;
    }
    async function command(action: string, payload: object) {
        if (pending.current)
            throw new Error('A transaction is already in progress.');
        pending.current = true;
        try {
            const requestKey = attempt.current.begin(
                'POST /commerce-api/' + action,
                payload,
            );
            const token = document.cookie
                .split('; ')
                .find((value) => value.startsWith('XSRF-TOKEN='))
                ?.slice(11);
            const response = await fetch('/commerce-api/' + action, {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    ...(token
                        ? { 'X-XSRF-TOKEN': decodeURIComponent(token) }
                        : {}),
                },
                body: JSON.stringify({ ...payload, requestKey }),
            });
            if (
                !response.headers
                    .get('Content-Type')
                    ?.includes('application/json')
            )
                throw new Error('Refresh and sign in again before continuing.');
            const result: unknown = await response.json();
            if (!response.ok) {
                attempt.current.rejected(response.status);
                const error = result as {
                    message?: string;
                    errors?: Record<string, string[]>;
                };
                throw new Error(
                    Object.values(error.errors ?? {}).flat()[0] ??
                        error.message ??
                        'Unable to commit transaction.',
                );
            }
            const saved = result as Result;
            snapshot.current = saved.data;
            attempt.current.completed();
            redraw();
            toast.success('Transaction committed to PostgreSQL.');
            return saved;
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : 'Unable to save transaction.',
            );
            throw error;
        } finally {
            pending.current = false;
        }
    }
    return (
        <CommerceContext.Provider value={{ snapshot, command }}>
            {children}
        </CommerceContext.Provider>
    );
}
export function useCommerceWorkspace() {
    const context = useContext(CommerceContext);
    if (!context) throw new Error('Commerce workspace provider is missing.');
    const current = () => {
        if (!context.snapshot.current)
            throw new Error('Commerce data is unavailable. Refresh this page.');
        return context.snapshot.current;
    };
    const loadBranches = () => current().branches,
        loadSales = () => current().sales,
        loadReturns = () => current().returns,
        loadCustomers = () => current().customers;
    const sellingWarehouse = (branchId: number, warehouseId?: number) =>
        current().inventory.warehouses.find(
            (w) =>
                w.branchId === branchId &&
                w.id === warehouseId &&
                w.status === 'Active',
        );
    const loadCheckoutCatalog = (warehouses: Set<string>) =>
        current().inventory.warehouseCatalog.filter(
            (p) =>
                warehouses.has(p.warehouse) &&
                p.active !== false &&
                p.price > 0,
        );
    const customerSnapshot = (id: string | null) => {
        const customer = id
            ? loadCustomers().find((c) => c.id === id && c.status === 'Active')
            : null;
        if (id && !customer)
            throw new Error('Select an active customer or Walk-in.');
        return {
            customer: customer?.name ?? 'Walk-in customer',
            customerId: customer?.id ?? null,
            customerType: customer?.type ?? null,
        };
    };
    return {
        data: context.snapshot.current,
        command: context.command,
        loadBranches,
        loadSales,
        loadReturns,
        loadCustomers,
        sellingWarehouse,
        loadCheckoutCatalog,
        customerSnapshot,
        recordSale: async (sale: Sale, _cashier: CheckoutCashier) => {
            const result = await context.command('checkout', {
                sessionId: sale.sessionId,
                customerId: sale.customerId,
                pricing: sale.pricing,
                method: sale.method,
                totalCents: sale.totalCents,
                receivedCents: sale.receivedCents,
                paymentReference: sale.paymentReference,
                verified: !!sale.paymentVerifiedAt,
                lines: sale.lines?.map((line) => ({
                    sku: line.sku,
                    quantity: line.quantity,
                })),
            });
            if (!result.sale)
                throw new Error('Committed receipt is unavailable.');
            return result.sale;
        },
        saveCustomer: (customer: Customer, _role: string) =>
            context.command('customer', {
                ...customer,
                id: loadCustomers().some((c) => c.id === customer.id)
                    ? customer.id
                    : undefined,
            }),
        returnBranchId: (_cashier: CheckoutCashier | null) =>
            loadBranches().sessions.find((s) => !s.closedAt)?.branchId ?? null,
        createReturn: (
            _cashier: CheckoutCashier | null,
            saleId: string,
            items: { sku: string; quantity: number; restock: boolean }[],
            reason: string,
        ) => context.command('request-return', { saleId, items, reason }),
        reviewReturn: (id: string, approve: boolean, remarks: string) =>
            context.command('review-return', { id, approve, remarks }),
        completeReturn: (
            _cashier: CheckoutCashier | null,
            id: string,
            reference: string,
        ) => context.command('refund', { id, reference }),
    };
}
