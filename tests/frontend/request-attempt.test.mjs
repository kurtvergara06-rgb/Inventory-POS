import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
const source = readFileSync(
    new URL('../../resources/js/lib/request-attempt.ts', import.meta.url),
    'utf8',
);
const compiled = ts.transpileModule(source, {
    compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
    },
}).outputText;
let sequence = 0;
const exports = {};
vm.runInNewContext(compiled, {
    exports,
    require: () => ({ createRequestKey: () => String(++sequence) }),
});
void test('network retry retains its key and canonical object order', () => {
    const attempt = new exports.RequestAttempt();
    const key = attempt.begin('checkout', {
        lines: [{ sku: 'A', quantity: 1 }],
        method: 'Cash',
    });
    assert.equal(
        attempt.begin('checkout', {
            method: 'Cash',
            lines: [{ quantity: 1, sku: 'A' }],
        }),
        key,
    );
    assert.throws(
        () => attempt.begin('checkout', { method: 'Card' }),
        /uncertain result/,
    );
    assert.throws(
        () =>
            attempt.begin('cash', {
                method: 'Cash',
                lines: [{ quantity: 1, sku: 'A' }],
            }),
        /uncertain result/,
    );
});
void test('validation failure permits a corrected request with a new key', () => {
    const attempt = new exports.RequestAttempt();
    const key = attempt.begin('checkout', { quantity: 1 });
    attempt.rejected(422);
    assert.notEqual(attempt.begin('checkout', { quantity: 2 }), key);
});
void test('conflicts session failures and server failures retain uncertain attempts', () => {
    for (const status of [401, 403, 409, 419, 429, 500, 503]) {
        const attempt = new exports.RequestAttempt();
        const key = attempt.begin('checkout', { quantity: 1 });
        attempt.rejected(status);
        assert.equal(attempt.begin('checkout', { quantity: 1 }), key);
        assert.throws(
            () => attempt.begin('checkout', { quantity: 2 }),
            /uncertain result/,
        );
    }
});
void test('a confirmed commit releases the next transaction to use a new key', () => {
    const attempt = new exports.RequestAttempt();
    const key = attempt.begin('checkout', { quantity: 1 });
    attempt.completed();
    assert.notEqual(attempt.begin('checkout', { quantity: 1 }), key);
});
