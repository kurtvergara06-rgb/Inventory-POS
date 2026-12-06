import { readDemo, writeDemo } from './connected-demo';
import type { Account } from '@/lib/team-account';
export type Branch = {
    id: number;
    code: string;
    name: string;
    address: string;
    phone: string;
    email: string;
    managerId: number | null;
    status: 'Active' | 'Inactive';
    opening: string;
    closing: string;
    main: boolean;
};
export type Register = {
    id: number;
    code: string;
    name: string;
    branchId: number;
    sellingWarehouseId?: number;
    cashierId: number | null;
    status: 'Active' | 'Inactive';
    description?: string;
    allowCashMovements?: boolean;
};
export type CashMovement = {
    kind:
        | 'Cash in'
        | 'Cash out'
        | 'Sample cash sale'
        | 'POS cash sale'
        | 'POS cash refund';
    amount: number;
    reason: string;
    at: string;
};
export type RegisterSession = {
    expected?: number;
    id: number;
    branchId?: number;
    branchName?: string;
    registerCode?: string;
    sellingWarehouseId?: number;
    registerId: number;
    cashierId: number;
    cashierName: string;
    openedAt: string;
    opening: number;
    openingRemarks?: string;
    closingRemarks?: string;
    reviewRemarks?: string;
    reviewedBy?: string;
    movements: CashMovement[];
    closedAt?: string;
    counted?: number;
    reviewedAt?: string;
};
export type BranchDemo = {
    branches: Branch[];
    registers: Register[];
    sessions: RegisterSession[];
};
export const expectedCash = (s: RegisterSession) =>
    s.expected ??
    s.opening +
        s.movements.reduce(
            (total, m) =>
                total +
                (m.kind === 'Cash out' || m.kind === 'POS cash refund'
                    ? -m.amount
                    : m.amount),
            0,
        );
export const openSession = (data: BranchDemo, id: number) =>
    data.sessions.find((s) => s.registerId === id && !s.closedAt);
const key = 'commerce-branches-demo-v1';
export function loadAccounts(): Account[] {
    try {
        const raw = sessionStorage.getItem('commerce-workspace-team-v2');
        if (raw) {
            const data = JSON.parse(raw);
            if (Array.isArray(data.accounts)) return data.accounts;
        }
    } catch {
        /* demo fallback */
    }
    return [];
}
export function loadBranches(): BranchDemo {
    const raw = readDemo(key);
    if (raw !== null) {
        const data = JSON.parse(raw);
        if (!Array.isArray(data.branches) || !Array.isArray(data.registers))
            throw new Error('Invalid browser branch records.');
        return {
            ...data,
            sessions: Array.isArray(data.sessions) ? data.sessions : [],
        };
    }
    return { branches: [], registers: [], sessions: [] };
}
export function branchWrite(data: BranchDemo) {
    return { [key]: JSON.stringify(data) };
}
export function saveBranches(data: BranchDemo) {
    writeDemo(branchWrite(data));
}
export type CheckoutCashier = {
    id: number;
    name: string;
    branches: readonly string[];
};
export function cashierCanUseBranch(cashier: CheckoutCashier, branch: Branch) {
    return (
        branch.status === 'Active' &&
        cashier.branches.some(
            (name) =>
                name.trim().toLowerCase() === branch.name.trim().toLowerCase(),
        )
    );
}
export function checkoutShift(
    data: BranchDemo,
    id: number,
    cashier: CheckoutCashier,
) {
    const cashierId = cashier.id;
    const session = data.sessions.find(
        (s) => s.id === id && s.cashierId === cashierId && !s.closedAt,
    );
    const register = data.registers.find(
        (r) => r.id === session?.registerId && r.status === 'Active',
    );
    const branch = data.branches.find(
        (b) => b.id === register?.branchId && b.status === 'Active',
    );
    if (
        !session ||
        !register ||
        !branch ||
        !cashierCanUseBranch(cashier, branch) ||
        data.sessions.filter(
            (s) =>
                !s.closedAt &&
                (s.cashierId === cashierId || s.registerId === register.id),
        ).length !== 1
    )
        throw new Error('An eligible open register shift is required.');
    return { session, register, branch, cashier };
}
export function activeBranchNames() {
    return loadBranches()
        .branches.filter((b) => b.status === 'Active')
        .map((b) => b.name);
}
