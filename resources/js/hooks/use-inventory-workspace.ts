import type { FinancialSnapshot } from '@/lib/financial-reporting';
import { RequestAttempt } from '@/lib/request-attempt';
import { router, usePage } from '@inertiajs/react';
import { useRef } from 'react';
import { toast } from 'sonner';
import { reportData as browserReportData } from '@/lib/connected-reports';
import type { Product } from '@/lib/catalog-product';
import type { Warehouse } from '@/lib/warehouse-demo';
import type { Branch } from '@/lib/branch-demo';
import type { Attributes } from '@/components/catalog-attributes';
import type { Movement } from '@/pages/stock-movements';
import type { StockEntry } from '@/lib/inventory-demo';
import type { CountLine, StockCount } from '@/lib/stock-count-demo';

type CatalogProduct = Product & { id: number; warehouseConfigured?: boolean };
export type InventorySnapshot = {
    catalog: CatalogProduct[];
    warehouseCatalog: CatalogProduct[];
    attributes: Attributes;
    branches: Branch[];
    warehouses: Warehouse[];
    movements: Movement[];
    counts: StockCount[];
    batches: {
        id: string;
        sku: string;
        received: string;
        expires: string | null;
        quantity: number;
        product: Product;
    }[];
    events: {
        id: number;
        sku: string;
        warehouse: string;
        quantity: number;
        reference: string;
        kind: StockEntry['kind'];
        at: string;
    }[];
    versions: Record<string, number>;
};

export function useInventoryWorkspace() {
    const props = usePage<{
        serverFinancials?: FinancialSnapshot;
        serverInventory: InventorySnapshot;
        serverCommerce?: {
            inventory: InventorySnapshot;
            sales: ReturnType<typeof browserReportData>['sales'];
            returns: ReturnType<typeof browserReportData>['refunds'];
        };
    }>().props;
    // Request closures retain the returned snapshot until Inertia refreshes every consumer.
    let data = props.serverInventory ?? props.serverCommerce?.inventory;
    const pending = useRef(false);
    const attempt = useRef(new RequestAttempt());
    async function mutate(
        path: string,
        payload: object,
        method = 'POST',
        refresh = true,
    ) {
        if (pending.current) throw new Error('A save is already in progress.');
        pending.current = true;
        try {
            const requestKey = attempt.current.begin(
                method + ' /inventory-api/' + path,
                payload,
            );
            const xsrf = document.cookie
                .split('; ')
                .find((value) => value.startsWith('XSRF-TOKEN='))
                ?.slice('XSRF-TOKEN='.length);
            const response = await fetch('/inventory-api/' + path, {
                method,
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    ...(xsrf
                        ? { 'X-XSRF-TOKEN': decodeURIComponent(xsrf) }
                        : {}),
                },
                body: JSON.stringify({
                    ...payload,
                    requestKey,
                }),
            });
            if (
                !response.headers
                    .get('Content-Type')
                    ?.includes('application/json')
            )
                throw new Error(
                    'Your session or access changed. Refresh and sign in again.',
                );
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
                        'Unable to save inventory changes.',
                );
            }
            data = result as InventorySnapshot;
            attempt.current.completed();
            toast.success('Inventory changes saved to the database.');
            if (refresh)
                await new Promise<void>((resolve) =>
                    router.get(
                        window.location.href,
                        {},
                        {
                            preserveScroll: true,
                            preserveState: false,
                            replace: true,
                            onFinish: () => resolve(),
                        },
                    ),
                );
            return data;
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : 'Unable to save inventory changes.',
            );
            throw error;
        } finally {
            pending.current = false;
        }
    }
    const loadBaseCatalog = () => data.catalog;
    const loadWarehouseCatalog = () => data.warehouseCatalog;
    const loadWarehouses = () => data.warehouses;
    const quantityAt = (sku: string, warehouse: string) =>
        data.warehouseCatalog.find(
            (p) => p.sku === sku && p.warehouse === warehouse,
        )?.stock ?? 0;
    const activeWarehouseNames = () =>
        data.warehouses.filter((w) => w.status === 'Active').map((w) => w.name);
    const name = (sku: string) =>
        data.catalog.find((p) => p.sku === sku)?.name ?? sku;
    return {
        data,
        reportData: (
            includeBrowserTransactions = false,
        ): ReturnType<typeof browserReportData> => {
            let base: ReturnType<typeof browserReportData> = {
                costEvents: [],
                sales: [],
                refunds: [],
                products: [],
                stock: [],
                events: [],
                branches: [],
            };
            if (
                (!data || includeBrowserTransactions) &&
                !props.serverCommerce
            ) {
                try {
                    base = browserReportData();
                } catch {
                    /* Unconnected browser records cannot break database inventory views. */
                }
            }
            if (props.serverCommerce)
                base = {
                    ...base,
                    sales: props.serverCommerce.sales,
                    refunds: props.serverCommerce.returns.filter(
                        (row) =>
                            row.status === 'Completed' && !!row.completedAt,
                    ),
                };
            if (props.serverFinancials)
                base.costEvents = props.serverFinancials.costEvents;
            if (!data) return base;
            return {
                ...base,
                products: data.catalog,
                branches: data.branches,
                events: data.events,
                stock: data.warehouseCatalog.map((product) => {
                    const warehouse = data.warehouses.find(
                        (w) => w.name === product.warehouse,
                    );
                    const value =
                        props.serverFinancials?.stockValues[
                            warehouse?.id + ':' + product.id
                        ];
                    const unknown = value?.unknownCostUnits ?? product.stock;
                    const valuation = value
                        ? value.valuationCents
                        : product.stock === 0
                          ? 0
                          : null;
                    return {
                        ...product,
                        branch:
                            data.branches.find(
                                (branch) => branch.id === warehouse?.branchId,
                            )?.name ?? 'Unassigned',
                        costCents:
                            unknown === 0 &&
                            valuation !== null &&
                            product.stock > 0
                                ? valuation / product.stock
                                : null,
                        valuationCents: valuation,
                        unknownCostUnits: unknown,
                    };
                }),
            };
        },
        mutate,
        loadCatalog: loadBaseCatalog,
        loadBaseCatalog,
        loadWarehouseCatalog,
        loadWarehouses,
        loadBranches: () => ({ branches: data.branches }),
        quantityAt,
        activeWarehouseNames,
        name,
        warehouseProducts: (warehouse: string) =>
            data.warehouseCatalog.filter(
                (p) => p.warehouse === warehouse && p.warehouseConfigured,
            ),
        warehouseUnits: (warehouse: string) =>
            data.warehouseCatalog
                .filter((p) => p.warehouse === warehouse)
                .reduce((sum, p) => sum + p.stock, 0),
        loadCounts: () => data.counts,
        stockEntries: () => data.events,
        submitCount: (warehouse: string, lines: CountLine[], reason: string) =>
            mutate('counts', {
                warehouse,
                lines,
                reason,
                versions: data.versions,
            }),
        reviewCount: (id: string, approve: boolean, remarks: string) =>
            mutate(`counts/${id}/review`, { approve, remarks }),
    };
}
