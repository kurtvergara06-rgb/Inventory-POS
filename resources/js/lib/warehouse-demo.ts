import { loadWarehouseCatalog } from '@/lib/demo-catalog';

export const warehouseTypes = [
    'Main warehouse',
    'Stockroom',
    'Distribution center',
    'Other',
] as const;
export type Warehouse = {
    id: number;
    name: string;
    branchId: number;
    type: (typeof warehouseTypes)[number];
    address: string;
    status: 'Active' | 'Inactive';
    remarks: string;
};
const key = 'commerce-workspace-warehouses-v2';
export const warehouseCode = (id: number) =>
    'WH-' + String(id).padStart(3, '0');
export const warehouseProducts = (name: string) =>
    loadWarehouseCatalog().filter((p) => p.warehouse === name);
export const warehouseUnits = (name: string) =>
    warehouseProducts(name).reduce((sum, p) => sum + p.stock, 0);
export function loadWarehouses(): Warehouse[] {
    try {
        const raw = sessionStorage.getItem(key);
        if (raw) {
            const data: unknown = JSON.parse(raw);
            if (Array.isArray(data)) return data as Warehouse[];
        }
    } catch {
        /* sample fallback */
    }
    return [];
}
export function saveWarehouses(records: Warehouse[]) {
    sessionStorage.setItem(key, JSON.stringify(records));
}

export function branchWarehouseNames(
    branchId: number,
    activeOnly = false,
): Set<string> {
    return new Set(
        loadWarehouses()
            .filter(
                (warehouse) =>
                    warehouse.branchId === branchId &&
                    (!activeOnly || warehouse.status === 'Active'),
            )
            .map((warehouse) => warehouse.name),
    );
}

export function activeBranchWarehouses(branchId: number): Warehouse[] {
    return loadWarehouses().filter(
        (warehouse) =>
            warehouse.branchId === branchId && warehouse.status === 'Active',
    );
}

export function sellingWarehouse(
    branchId: number,
    warehouseId?: number,
): Warehouse | undefined {
    const warehouses = activeBranchWarehouses(branchId);
    if (warehouseId !== undefined)
        return warehouses.find((warehouse) => warehouse.id === warehouseId);
    return warehouses.length === 1 ? warehouses[0] : undefined;
}
