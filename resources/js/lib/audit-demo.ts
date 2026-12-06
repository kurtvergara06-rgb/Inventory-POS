export type AuditEvent = {
    id: string;
    time: string;
    user: string;
    role: string;
    kind: 'Account' | 'Record';
    module: string;
    action: string;
    status: 'Successful' | 'Failed';
    reference: string;
    changes?: { field: string; before: string; after: string }[];
    note: string;
};
export const auditDemo: AuditEvent[] = [];
export const auditSnapshot = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
}).format(new Date());
