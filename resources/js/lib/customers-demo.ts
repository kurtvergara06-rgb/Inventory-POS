import { readDemo, writeDemo } from './connected-demo';
import type { PreviewRole } from './workspace-preview';
export type Customer = {
    id: string;
    name: string;
    type: 'Retail' | 'Wholesale';
    email: string;
    phone: string;
    address: string;
    status: 'Active' | 'Inactive';
};
export const walkIn = 'Walk-in customer';
const key = 'commerce-customers-demo-v1';
export function loadCustomers(): Customer[] {
    const raw = readDemo(key);
    if (raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('Invalid customer directory.');
    return parsed as Customer[];
}
export function saveCustomer(draft: Customer, role: PreviewRole) {
    if (role !== 'Manager')
        throw new Error('Customer management is unavailable.');
    const rows = loadCustomers(),
        old = rows.find((c) => c.id === draft.id);
    const name = draft.name.trim(),
        email = draft.email.trim(),
        phone = draft.phone.trim(),
        address = draft.address.trim();
    if (
        !name ||
        name.length > 120 ||
        name.toLowerCase() === walkIn.toLowerCase() ||
        email.length > 150 ||
        phone.length > 40 ||
        address.length > 300
    )
        throw new Error('Enter a valid customer name and contact details.');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        throw new Error('Enter a valid email address.');
    if (
        rows.some(
            (c) =>
                c.id !== draft.id &&
                c.name.trim().toLowerCase() === name.toLowerCase(),
        )
    )
        throw new Error('Customer name already exists.');
    if (
        email &&
        rows.some(
            (c) =>
                c.id !== draft.id &&
                c.email.toLowerCase() === email.toLowerCase(),
        )
    )
        throw new Error('Email already belongs to a customer.');
    if (
        !['Retail', 'Wholesale'].includes(draft.type) ||
        !['Active', 'Inactive'].includes(draft.status)
    )
        throw new Error('Invalid customer classification.');
    const id =
        old?.id ??
        'CUS-' +
            String(
                Math.max(
                    0,
                    ...rows.map((c) => Number(c.id.split('-')[1]) || 0),
                ) + 1,
            ).padStart(4, '0');
    const next = { ...draft, id, name, email, phone, address };
    writeDemo({
        [key]: JSON.stringify(
            old ? rows.map((c) => (c.id === id ? next : c)) : [...rows, next],
        ),
    });
    return next;
}
export function customerSnapshot(id: string | null) {
    if (id === null)
        return { customer: walkIn, customerId: null, customerType: null };
    const c = loadCustomers().find((c) => c.id === id && c.status === 'Active');
    if (!c)
        throw new Error(
            'Selected customer is no longer active. Select another customer or Walk-in.',
        );
    return { customer: c.name, customerId: c.id, customerType: c.type };
}
