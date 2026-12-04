import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

export const roles = ['Administrator', 'Manager', 'Inventory Officer', 'Cashier'] as const;
export type PreviewRole = typeof roles[number];

const inventoryPaths = ['/products','/categories','/inventory','/stock-movements','/warehouses','/stock-count','/batches','/purchase-requests','/receiving','/inventory-reports'];
const cashierPaths = ['/pos','/sales','/returns','/customers'];
const adminPaths = ['/branches','/team','/audit-logs'];
export function previewIncludes(role: PreviewRole, path: string) {
    if (path === '/dashboard') return true;
    if (path === '/approvals' || path.startsWith('/approvals/')) return false;
    if (role === 'Administrator') return true;
    if (role === 'Manager') return path !== '/receiving' && !path.startsWith('/receiving/') && !adminPaths.some(base=>path===base||path.startsWith(base+'/')) && !path.startsWith('/business-settings') && path!=='/business-operations';
    return (role === 'Inventory Officer' ? inventoryPaths : cashierPaths).includes(path);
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
