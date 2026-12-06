import type { PreviewRole } from '@/lib/workspace-preview';
export type Status =
    | 'Active'
    | 'Inactive'
    | 'Suspended'
    | 'Pending'
    | 'Rejected';
export type SetupMethod = 'invite' | 'temporary';
export type Account = {
    id: number;
    name: string;
    email: string;
    role: PreviewRole | '';
    branch: string;
    status: Status;
    firstName?: string;
    lastName?: string;
    phone?: string;
    setupMethod?: SetupMethod;
};
export const employeeId = (id: number) => 'EMP-' + String(id).padStart(4, '0');
