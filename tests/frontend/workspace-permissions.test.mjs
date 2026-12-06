import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const paths = require('../../resources/workspace-access.json');
let workspace;
const source = readFileSync(
    new URL('../../resources/js/lib/workspace-preview.tsx', import.meta.url),
    'utf8',
);
const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText;
const exports = {};
vm.runInNewContext(compiled, {
    exports,
    require: (name) =>
        name === '@inertiajs/react'
            ? { usePage: () => ({ props: { workspace } }) }
            : paths,
});

void test('empty server permissions never restore static role defaults', () => {
    assert.equal(exports.previewIncludes('Manager', '/sales', []), false);
    workspace = { role: 'Manager', branches: [], paths: [] };
    assert.equal(exports.useWorkspacePreview().canAccess('/sales'), false);
});

void test('effective server permissions handle deep links and deny removed routes', () => {
    workspace = { role: 'Manager', branches: [], paths: ['/sales'] };
    const access = exports.useWorkspacePreview();
    assert.equal(access.canAccess('/sales/?q=receipt'), true);
    assert.equal(access.canAccess('/customers'), false);
    assert.equal(access.canAccess('/dashboard'), true);
});

void test('unassigned and missing workspace data fail closed', () => {
    workspace = undefined;
    assert.equal(exports.useWorkspacePreview().canAccess('/sales'), false);
    workspace = { role: 'Manager', branches: [] };
    assert.equal(exports.useWorkspacePreview().canAccess('/sales'), false);
});
