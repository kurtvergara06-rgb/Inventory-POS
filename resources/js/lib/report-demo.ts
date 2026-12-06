import type { Product } from '@/lib/catalog-product';
export const reportCategories: string[] = [];
export const snapshotDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
}).format(new Date());
export const inventorySnapshot: (Product & {
    branch: string;
    costCents: number;
})[] = [];
export const demoSales: never[] = [];
export const php = (cents: number) =>
    new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(cents / 100);
export const sum = <T>(rows: T[], fn: (row: T) => number) =>
    rows.reduce((n, r) => n + fn(r), 0);
