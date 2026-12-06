import type { CheckoutCashier } from './branch-demo';
import { usePage } from '@inertiajs/react';
import rolePaths from '../../workspace-access.json';

export const roles = Object.keys(rolePaths) as (keyof typeof rolePaths)[];
export type PreviewRole = keyof typeof rolePaths;
export type WorkspaceRole = PreviewRole | 'Unassigned';
export type WorkspaceBranch = { id: number; name: string };

export function previewIncludes(
    role: WorkspaceRole,
    path: string,
    allowedPaths?: string[],
) {
    const pathname = path.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';
    if (pathname === '/dashboard') return true;
    if (role === 'Unassigned') return false;
    const paths = allowedPaths ?? rolePaths[role as PreviewRole];
    return Array.isArray(paths) ? paths.includes(pathname) : false;
}

export function canManageInventory(role: WorkspaceRole) {
    return role === 'Inventory Officer';
}

export function useWorkspacePreview() {
    const { workspace } = usePage<{
        workspace?: {
            role: PreviewRole | null;
            branches: WorkspaceBranch[];
            paths?: string[];
        };
    }>().props;
    const role = workspace?.role ?? ('Unassigned' as const);
    const paths = workspace?.paths ?? [];
    return {
        role,
        branches: workspace?.branches ?? [],
        paths,
        canAccess: (path: string) => previewIncludes(role, path, paths),
    };
}

export function useCheckoutCashier(): CheckoutCashier | null {
    const { auth } = usePage().props;
    const { role, branches } = useWorkspacePreview();
    return role === 'Cashier' && auth.user
        ? {
              id: auth.user.id,
              name: auth.user.name,
              branches: branches.map((branch) => branch.name),
          }
        : null;
}
