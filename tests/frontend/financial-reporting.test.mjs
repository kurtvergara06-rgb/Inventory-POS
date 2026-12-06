import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
const source = readFileSync(
    new URL('../../resources/js/lib/financial-reporting.ts', import.meta.url),
    'utf8',
);
const compiled = ts.transpileModule(source, {
    compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
    },
}).outputText;
const exports = {};
vm.runInNewContext(compiled, {
    exports,
    require: () => ({
        reportDate: (v) => v.slice(0, 10),
        sum: (a, f) => a.reduce((n, r) => n + f(r), 0),
    }),
});
const event = (costMicros, changes = {}) => ({
    reference: 'SALE',
    date: '2026-12-06T10:00:00+08:00',
    branch: 'Branch A',
    type: 'Sale',
    revenueCents: 1000,
    revenueReliable: true,
    costMicros,
    costCents: costMicros === null ? null : 1,
    unknownCostUnits: costMicros === null ? 1 : 0,
    ...changes,
});
void test('repeated fractional cost refunds do not create rounding drift', () => {
    const rows = [
        event('150'),
        ...Array.from({ length: 3 }, () =>
            event('-50', { type: 'Refund', revenueCents: -100 }),
        ),
    ];
    const total = exports.profitTotals(
        rows,
        '2026-12-01',
        '2026-12-31',
        'All branches',
    );
    assert.equal(total.cost, 0);
    assert.equal(total.profit, 700);
});
void test('unknown cost prevents a misleading complete profit while zero cost is valid', () => {
    assert.equal(
        exports.profitTotals(
            [event(null)],
            '2026-12-01',
            '2026-12-31',
            'All branches',
        ).cost,
        null,
    );
    assert.equal(
        exports.profitTotals(
            [event('0', { costCents: 0 })],
            '2026-12-01',
            '2026-12-31',
            'All branches',
        ).cost,
        0,
    );
});
void test('period and branch apply to refund completion dates independently of sales', () => {
    const total = exports.profitTotals(
        [
            event('10000'),
            event('-5000', { date: '2027-01-01', revenueCents: -200 }),
            event('10000', { branch: 'Branch B' }),
        ],
        '2026-12-01',
        '2026-12-31',
        'Branch A',
    );
    assert.equal(total.rows.length, 1);
    assert.equal(total.cost, 100);
});
void test('decimal formatting retains four acquisition cost decimals', () => {
    assert.equal(exports.costAmount('-50'), '-0.0050');
    assert.equal(exports.costAmount('105000'), '10.5000');
});

void test('unreconciled historical tax cannot produce a reliable profit', () => {
    const total = exports.profitTotals(
        [event('10000', { revenueReliable: false })],
        '2026-12-01',
        '2026-12-31',
        'All branches',
    );
    assert.equal(total.profit, null);
});

void test('known historical costs produce the actual gross margin percentage', () => {
    const total = exports.profitTotals(
        [event('105000', { revenueCents: 2000, costCents: 1050 })],
        '2026-12-01',
        '2026-12-31',
        'All branches',
    );
    const state = exports.profitMetricState(total, 1, 2000);
    assert.equal(total.margin, 47.5);
    assert.equal(state.marginValue, '47.50%');
});
void test('a period with no activity shows an explicit empty margin instead of unavailable', () => {
    const total = exports.profitTotals(
        [],
        '2026-12-01',
        '2026-12-31',
        'All branches',
    );
    const state = exports.profitMetricState(total, 0, 0);
    assert.equal(state.marginValue, '—');
    assert.match(state.marginDetail, /No completed sales/);
});
void test('fully refunded and refund-only periods explain why a margin cannot be calculated', () => {
    for (const revenueCents of [0, -1000]) {
        const total = exports.profitTotals(
            [event('0', { revenueCents, costCents: 0 })],
            '2026-12-01',
            '2026-12-31',
            'All branches',
        );
        const state = exports.profitMetricState(total, 1, revenueCents);
        assert.equal(state.marginValue, '—');
        assert.match(
            state.marginDetail,
            /zero after refunds|Refunds exceed sales/,
        );
    }
});
void test('missing cost or mismatched records never fabricate a margin', () => {
    const missing = exports.profitTotals(
        [event(null)],
        '2026-12-01',
        '2026-12-31',
        'All branches',
    );
    const state = exports.profitMetricState(missing, 1, 1000);
    assert.equal(state.marginValue, '—');
    assert.match(state.marginDetail, /acquisition costs are missing/);
    const known = exports.profitTotals(
        [event('10000')],
        '2026-12-01',
        '2026-12-31',
        'All branches',
    );
    assert.equal(
        exports.profitMetricState(known, 2, 1000).costAvailable,
        false,
    );
});

void test('valid zero cost and negative gross profit retain their real percentages', () => {
    for (const [micros, cents, expected] of [
        ['0', 0, '100.00%'],
        ['150000', 1500, '-50.00%'],
    ]) {
        const total = exports.profitTotals(
            [event(micros, { costCents: cents })],
            '2026-12-01',
            '2026-12-31',
            'All branches',
        );
        assert.equal(
            exports.profitMetricState(total, 1, 1000).marginValue,
            expected,
        );
    }
});
