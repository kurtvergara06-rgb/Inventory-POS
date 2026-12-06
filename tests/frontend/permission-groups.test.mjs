import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
const defaults = JSON.parse(
    readFileSync(
        new URL('../../resources/workspace-access.json', import.meta.url),
        'utf8',
    ),
);
const source = readFileSync(
    new URL('../../resources/js/lib/permission-groups.ts', import.meta.url),
    'utf8',
);
const compiled = ts.transpileModule(source, {
    compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
    },
}).outputText;
const exports = {};
vm.runInNewContext(compiled, { exports });
void test('grouping preserves every individual role permission without expanding access', () => {
    for (const [role, paths] of Object.entries(defaults)) {
        const groups = exports.permissionGroups(paths);
        const actual = groups.flatMap((group) =>
            group.items.map((item) => item.path),
        );
        assert.deepEqual(
            [...actual].sort((a, b) => a.localeCompare(b)),
            [...paths].sort((a, b) => a.localeCompare(b)),
            role,
        );
        assert.equal(new Set(actual).size, actual.length, role);
        assert.equal(
            groups.some((group) => group.key === 'other'),
            false,
            role,
        );
    }
});
void test('related routes remain individual choices and revoked entries stay absent', () => {
    const groups = exports.permissionGroups([
        '/stock-movements',
        '/stock-movements/in',
    ]);
    const items = groups.flatMap((group) => group.items);
    assert.equal(items.length, 2);
    assert.equal(
        items.find((item) => item.path === '/stock-movements/in').related,
        true,
    );
    assert.equal(
        items.some((item) => item.path === '/stock-movements/out'),
        false,
    );
});
void test('a new route remains visible instead of disappearing from the permission editor', () => {
    const groups = exports.permissionGroups(['/future-workspace']);
    assert.equal(groups[0].key, 'other');
    assert.equal(groups[0].items[0].path, '/future-workspace');
});
void test('draft equality ignores order but detects revoked or duplicate values', () => {
    assert.equal(
        exports.samePermissions(['/sales', '/returns'], ['/returns', '/sales']),
        true,
    );
    assert.equal(
        exports.samePermissions(['/sales'], ['/sales', '/returns']),
        false,
    );
    assert.equal(
        exports.samePermissions(['/sales', '/sales'], ['/sales', '/returns']),
        false,
    );
});
