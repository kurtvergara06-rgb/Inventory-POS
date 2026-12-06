// Metric definitions for module empty states.
type Cell = string | number;
type Preview = {
    rows: Cell[][];
    metrics: (rows: Cell[][]) => (string | number)[];
};
const count = (rows: Cell[][], status: string) =>
    rows.filter((r) => r[r.length - 1] === status).length;
const sum = (rows: Cell[][], column: number) =>
    rows.reduce((n, r) => n + Number(r[column]), 0);
const money = (n: number) =>
    new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(n);
const statusRows = (rows: Cell[][], status: string) =>
    rows.filter((r) => r[r.length - 1] === status);
export const previewData: Record<string, Preview> = {
    '/sales': {
        rows: [],
        metrics: (r) => [
            r.length,
            money(sum(statusRows(r, 'Completed'), 3)),
            count(r, 'Completed'),
            count(r, 'Voided'),
        ],
    },
    '/returns': {
        rows: [],
        metrics: (r) => [
            r.length,
            count(r, 'Pending approval'),
            count(r, 'Approved'),
            money(sum(statusRows(r, 'Approved'), 3)),
        ],
    },
    '/customers': {
        rows: [],
        metrics: (r) => [
            r.length,
            r.filter((x) => x[1] === 'Retail').length,
            r.filter((x) => x[1] === 'Wholesale').length,
            count(r, 'Active'),
        ],
    },
    '/stock-count': {
        rows: [],
        metrics: (r) => [
            r.length,
            count(r, 'In progress'),
            count(r, 'Completed'),
            r.filter((x) => typeof x[3] === 'number' && x[3] !== 0).length,
        ],
    },
    '/purchase-orders': {
        rows: [],
        metrics: (r) => [
            r.length,
            count(r, 'Pending approval'),
            count(r, 'Approved') + count(r, 'Partially received'),
            money(sum(r, 3)),
        ],
    },
    '/receiving': {
        rows: [],
        metrics: (r) => [
            r.length,
            count(r, 'Pending'),
            sum(statusRows(r, 'Completed'), 3),
            count(r, 'Completed'),
        ],
    },
    '/suppliers': {
        rows: [],
        metrics: (r) => [
            r.length,
            count(r, 'Active'),
            r.filter(
                (x) =>
                    x[3] === 'Active' &&
                    previewData['/purchase-orders'].rows.some(
                        (o) =>
                            o[1] === x[0] &&
                            ['Approved', 'Partially received'].includes(
                                String(o[4]),
                            ),
                    ),
            ).length,
            '—',
        ],
    },
};
