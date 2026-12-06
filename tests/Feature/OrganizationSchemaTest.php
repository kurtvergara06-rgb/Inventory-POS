<?php

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

test('organization schema defines the required tables', function () {
    foreach (['users', 'roles', 'permissions', 'role_permissions', 'user_roles', 'branches', 'user_branches', 'warehouses', 'pos_registers'] as $table) {
        expect(Schema::hasTable($table))->toBeTrue();
    }
});

test('register warehouse must belong to its assigned branch', function () {
    $suffix = bin2hex(random_bytes(8));
    DB::beginTransaction();

    try {
        $first = DB::table('branches')->insertGetId(['code' => 'A-'.$suffix, 'name' => 'First', 'address' => 'Test']);
        $second = DB::table('branches')->insertGetId(['code' => 'B-'.$suffix, 'name' => 'Second', 'address' => 'Test']);
        $warehouse = DB::table('warehouses')->insertGetId(['branch_id' => $first, 'code' => 'W-'.$suffix, 'name' => 'Warehouse', 'type' => 'Retail']);

        DB::table('pos_registers')->insert(['branch_id' => $first, 'selling_warehouse_id' => $warehouse, 'code' => 'R-'.$suffix, 'name' => 'Valid register']);

        expect(fn () => DB::table('pos_registers')->insert([
            'branch_id' => $second,
            'selling_warehouse_id' => $warehouse,
            'code' => 'X-'.$suffix,
            'name' => 'Invalid register',
        ]))->toThrow(QueryException::class);
    } finally {
        DB::rollBack();
    }
});

test('role permission assignments cannot be duplicated', function () {
    $suffix = bin2hex(random_bytes(8));
    DB::beginTransaction();

    try {
        $role = DB::table('roles')->insertGetId(['name' => 'Test-'.$suffix]);
        $permission = DB::table('permissions')->insertGetId(['key' => 'test.'.$suffix]);
        $assignment = ['role_id' => $role, 'permission_id' => $permission];
        DB::table('role_permissions')->insert($assignment);

        expect(fn () => DB::table('role_permissions')->insert($assignment))->toThrow(QueryException::class);
    } finally {
        DB::rollBack();
    }
});
