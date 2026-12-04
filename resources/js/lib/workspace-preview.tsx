import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

export const roles = ['Administrator', 'Manager', 'Inventory Officer', 'Cashier'] as const;
export type PreviewRole = typeof roles[number];

const inventoryPaths = ['/products','/categories','/inventory','/stock-movements','/warehouses','/stock-count','/batches'];
const inventoryAliases = ['/products/units','/products/brands','/stock-movements/in','/stock-movements/out','/stock-movements/transfers','/stock-movements/adjustments','/warehouses/stock','/inventory/expiration'];
const reports = ['/sales-reports','/inventory-reports','/profit-reports'];
const rolePaths: Record<PreviewRole, readonly string[]> = {
    Administrator: ['/team','/team/pending','/team/roles','/team/permissions','/branches','/branches/registers','/branches/sessions','/audit-logs','/audit-logs/accounts','/audit-logs/records','/business-settings','/business-settings/business','/business-settings/pos','/business-settings/inventory','/business-settings/system','/business-settings/tax','/business-settings/payments','/business-settings/receipt','/business-settings/notifications',...reports],
    Manager: ['/sales','/returns','/customers',...inventoryPaths,...inventoryAliases,'/purchase-requests','/purchase-orders','/suppliers',...reports],
    'Inventory Officer': [...inventoryPaths,...inventoryAliases,'/purchase-requests','/receiving','/inventory-reports'],
    Cashier: ['/pos','/sales','/returns','/customers'],
};
export function previewIncludes(role: PreviewRole, path: string) {
    const pathname=path.split(/[?#]/,1)[0].replace(/\/+$/,'')||'/';
    return pathname==='/dashboard'||rolePaths[role].includes(pathname);
}

export function canManageInventory(role: PreviewRole) { return role === 'Inventory Officer'; }

const Context = createContext<{ role: PreviewRole; setRole: (role: PreviewRole) => void }>({ role:'Administrator', setRole:()=>{} });

export function WorkspacePreviewProvider({ children }: { children: ReactNode }) {
    const [role, update] = useState<PreviewRole>(() => {
        if (typeof window === 'undefined') return 'Administrator';
        try {
            const stored = window.sessionStorage.getItem('commerce-workspace-preview');
            if (stored === 'Inventory Staff') return 'Inventory Officer';
            return roles.find(r => r === stored) ?? 'Administrator';
        } catch { return 'Administrator'; }
    });
    function setRole(next: PreviewRole) {
        update(next);
        try { window.sessionStorage.setItem('commerce-workspace-preview', next); } catch { /* preview remains usable */ }
    }
    return <Context.Provider value={{role,setRole}}>{children}</Context.Provider>;
}

export function useWorkspacePreview() { return useContext(Context); }
