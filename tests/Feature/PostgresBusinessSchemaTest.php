<?php

use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

beforeEach(function () {
    if (DB::getDriverName() !== 'pgsql') {
        $this->markTestSkipped('Business integrity checks require PostgreSQL.');
    }
});

test('all business tables exist', function () {
    foreach (explode(' ', 'roles permissions role_permissions user_roles branches user_branches warehouses pos_registers product_categories brands units_of_measure products product_barcodes product_prices product_price_histories inventory_balances inventory_batches stock_transfers stock_transfer_items stock_counts stock_count_items stock_movements stock_movement_items stock_movement_allocations suppliers supplier_products purchase_requests purchase_request_items purchase_orders purchase_order_items goods_receipts goods_receipt_items purchase_returns purchase_return_items customers register_shifts cash_movements sales sale_items sale_item_allocations sale_payments held_orders held_order_items shift_reconciliations sales_returns sales_return_items refunds refund_allocations account_applications business_settings branch_settings user_preferences audit_logs notifications') as $table) {
        expect(Schema::hasTable($table))->toBeTrue();
    }
});

test('shift guards reject wrong warehouse and configuration changes during an open shift', function () {
    DB::transaction(function () {
        $suffix = bin2hex(random_bytes(8));
        $user = User::factory()->create();
        $branch = DB::table('branches')->insertGetId(['code' => 'B-'.$suffix, 'name' => 'Test', 'address' => 'Test']);
        $warehouse = DB::table('warehouses')->insertGetId(['branch_id' => $branch, 'code' => 'W-'.$suffix, 'name' => 'Test', 'type' => 'Retail']);
        $other = DB::table('warehouses')->insertGetId(['branch_id' => $branch, 'code' => 'X-'.$suffix, 'name' => 'Other', 'type' => 'Retail']);
        $register = DB::table('pos_registers')->insertGetId(['branch_id' => $branch, 'selling_warehouse_id' => $warehouse, 'code' => 'R-'.$suffix, 'name' => 'Test']);
        $shift = ['register_id' => $register, 'cashier_id' => $user->id, 'branch_id' => $branch, 'warehouse_id' => $warehouse, 'register_code_snapshot' => 'R-'.$suffix, 'branch_name_snapshot' => 'Test', 'opening_cash' => 0, 'opened_at' => now()];

        expect(fn () => DB::transaction(fn () => DB::table('register_shifts')->insert(array_replace($shift, ['warehouse_id' => $other]))))->toThrow(QueryException::class);
        $id = DB::table('register_shifts')->insertGetId($shift);
        expect(fn () => DB::transaction(fn () => DB::table('pos_registers')->where('id', $register)->update(['selling_warehouse_id' => $other])))->toThrow(QueryException::class);
        expect(fn () => DB::transaction(fn () => DB::table('register_shifts')->insert($shift)))->toThrow(QueryException::class);
        DB::table('register_shifts')->where('id', $id)->update(['closed_at' => now()]);
        DB::table('pos_registers')->where('id', $register)->update(['selling_warehouse_id' => $other]);
        expect(fn () => DB::transaction(fn () => DB::table('register_shifts')->where('id', $id)->update(['closed_at' => null])))->toThrow(QueryException::class);
        expect(DB::table('register_shifts')->where('id', $id)->value('warehouse_id'))->toEqual($warehouse);
        DB::table('register_shifts')->where('id', $id)->delete();
        DB::table('pos_registers')->where('id', $register)->delete();
        DB::table('warehouses')->whereIn('id', [$warehouse, $other])->delete();
        DB::table('branches')->where('id', $branch)->delete();
        $user->delete();
    });
});
