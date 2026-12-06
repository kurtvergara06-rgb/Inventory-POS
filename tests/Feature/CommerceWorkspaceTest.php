<?php

use App\Models\BusinessRole;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

function commercePayload(array $data): array
{
    return ['requestKey' => (string) Str::uuid(), ...$data];
}
function commerceFixture(): array
{
    $branch = DB::table('branches')->insertGetId(['code' => 'COM-B', 'name' => 'Commerce branch', 'address' => 'Test']);
    $warehouse = DB::table('warehouses')->insertGetId(['code' => 'COM-W', 'name' => 'Commerce warehouse', 'branch_id' => $branch, 'type' => 'Stockroom']);
    $register = DB::table('pos_registers')->insertGetId(['code' => 'COM-R', 'name' => 'Commerce counter', 'branch_id' => $branch, 'selling_warehouse_id' => $warehouse]);
    $cashier = User::factory()->create();
    $manager = User::factory()->create();
    foreach ([[$cashier, 'Cashier'], [$manager, 'Manager']] as [$user,$role]) {
        $user->businessRoles()->attach(BusinessRole::query()->firstOrCreate(['name' => $role]));
        $user->assignedBranches()->attach($branch);
    }
    $category = DB::table('product_categories')->insertGetId(['name' => 'Commerce category']);
    $unit = DB::table('units_of_measure')->insertGetId(['code' => 'COM-U', 'name' => 'Piece']);
    $product = DB::table('products')->insertGetId(['sku' => 'COM-SKU', 'name' => 'Commerce product', 'category_id' => $category, 'unit_id' => $unit]);
    DB::table('product_prices')->insert(['product_id' => $product, 'retail_price' => '10.00', 'wholesale_price' => '8.00', 'wholesale_min_qty' => 5]);
    DB::table('inventory_balances')->insert(['warehouse_id' => $warehouse, 'product_id' => $product, 'quantity_on_hand' => 10]);
    $batch = DB::table('inventory_batches')->insertGetId(['warehouse_id' => $warehouse, 'product_id' => $product, 'received_qty' => 10, 'remaining_qty' => 10, 'unit_cost' => '5.2500', 'received_at' => now()]);

    return compact('branch', 'warehouse', 'register', 'cashier', 'manager', 'product', 'batch');
}
function commerceOpen($test, array $f): int
{
    $test->actingAs($f['cashier'])->postJson('/commerce-api/open', commercePayload(['registerId' => $f['register'], 'opening' => '100.00']))->assertOk();

    return DB::table('register_shifts')->where('cashier_id', $f['cashier']->id)->whereNull('closed_at')->value('id');
}
function commerceCheckoutPayload(int $shift, array $changes = []): array
{
    return commercePayload(array_replace(['sessionId' => $shift, 'pricing' => 'Retail', 'method' => 'Cash', 'totalCents' => 2000, 'receivedCents' => 5000, 'verified' => false, 'lines' => [['sku' => 'COM-SKU', 'quantity' => 2]]], $changes));
}

test('checkout commits sale payment stock and cost allocations once', function () {
    $f = commerceFixture();
    $shift = commerceOpen($this, $f);
    $payload = commerceCheckoutPayload($shift);
    $this->postJson('/commerce-api/checkout', $payload)->assertOk()->assertJsonPath('sale.totalCents', 2000)->assertJsonPath('sale.changeCents', 3000);
    $this->postJson('/commerce-api/checkout', $payload)->assertOk();
    $this->assertDatabaseCount('sales', 1);
    $this->assertDatabaseCount('sale_payments', 1);
    $this->assertDatabaseHas('inventory_balances', ['warehouse_id' => $f['warehouse'], 'quantity_on_hand' => 8]);
    $this->assertDatabaseHas('sale_item_allocations', ['inventory_batch_id' => $f['batch'], 'quantity' => 2, 'unit_cost' => '5.2500']);
});
test('tampered prices and insufficient stock roll back checkout', function () {
    $f = commerceFixture();
    $shift = commerceOpen($this, $f);
    $this->postJson('/commerce-api/checkout', commerceCheckoutPayload($shift, ['totalCents' => 1]))->assertUnprocessable();
    $this->postJson('/commerce-api/checkout', commerceCheckoutPayload($shift, ['totalCents' => 11000, 'receivedCents' => 11000, 'lines' => [['sku' => 'COM-SKU', 'quantity' => 11]]]))->assertUnprocessable();
    $this->assertDatabaseCount('sales', 0);
    $this->assertDatabaseCount('sale_items', 0);
    $this->assertDatabaseHas('inventory_balances', ['warehouse_id' => $f['warehouse'], 'quantity_on_hand' => 10]);
});
test('closed shifts cannot checkout and open shifts prevent identity changes', function () {
    $f = commerceFixture();
    $shift = commerceOpen($this, $f);
    $this->patch(route('profile.update'), ['name' => 'Changed identity', 'email' => $f['cashier']->email])->assertSessionHasErrors('name');
    $this->postJson('/commerce-api/close', commercePayload(['shiftId' => $shift, 'counted' => '100.00']))->assertOk();
    $this->postJson('/commerce-api/checkout', commerceCheckoutPayload($shift))->assertUnprocessable();
    $this->assertDatabaseCount('sales', 0);
});
test('held orders persist and must be resumed before closing', function () {
    $f = commerceFixture();
    $shift = commerceOpen($this, $f);
    $this->postJson('/commerce-api/hold', commercePayload(['cart' => ['COM-SKU' => 2], 'pricing' => 'Retail']))->assertOk();
    $this->postJson('/commerce-api/close', commercePayload(['shiftId' => $shift, 'counted' => '100.00']))->assertUnprocessable();
    $this->postJson('/commerce-api/resume', commercePayload(['id' => DB::table('held_orders')->value('id')]))->assertOk();
    $this->postJson('/commerce-api/close', commercePayload(['shiftId' => $shift, 'counted' => '100.00']))->assertOk();
});
test('cashier cannot manage customers or approve refunds', function () {
    $f = commerceFixture();
    commerceOpen($this, $f);
    $this->postJson('/commerce-api/customer', commercePayload(['name' => 'Customer', 'type' => 'Retail', 'status' => 'Active']))->assertForbidden();
    $this->postJson('/commerce-api/review-return', commercePayload(['id' => 'Unknown', 'approve' => true]))->assertForbidden();
    $this->assertDatabaseCount('customers', 0);
});
test('approved refund restores original batch once and prevents over-return', function () {
    $f = commerceFixture();
    $shift = commerceOpen($this, $f);
    $sale = $this->postJson('/commerce-api/checkout', commerceCheckoutPayload($shift))->assertOk()->json('sale.id');
    $this->postJson('/commerce-api/request-return', commercePayload(['saleId' => $sale, 'reason' => 'Inspected sellable return', 'items' => [['sku' => 'COM-SKU', 'quantity' => 1, 'restock' => true]]]))->assertOk();
    $reference = DB::table('sales_returns')->value('reference');
    $this->actingAs($f['manager'])->postJson('/commerce-api/review-return', commercePayload(['id' => $reference, 'approve' => true]))->assertOk();
    $payload = commercePayload(['id' => $reference]);
    $this->actingAs($f['cashier'])->postJson('/commerce-api/refund', $payload)->assertOk();
    $this->postJson('/commerce-api/refund', $payload)->assertOk();
    $this->assertDatabaseCount('refunds', 1);
    $this->assertDatabaseHas('inventory_batches', ['id' => $f['batch'], 'remaining_qty' => 9]);
    $this->assertDatabaseHas('inventory_balances', ['warehouse_id' => $f['warehouse'], 'quantity_on_hand' => 9]);
    $this->postJson('/commerce-api/request-return', commercePayload(['saleId' => $sale, 'reason' => 'Excess return', 'items' => [['sku' => 'COM-SKU', 'quantity' => 2, 'restock' => false]]]))->assertUnprocessable();
});
test('noncash references are manually recorded and unique per method', function () {
    $f = commerceFixture();
    $shift = commerceOpen($this, $f);
    $payload = commerceCheckoutPayload($shift, ['method' => 'GCash', 'receivedCents' => null, 'verified' => true, 'paymentReference' => 'MANUAL-001']);
    $this->postJson('/commerce-api/checkout', $payload)->assertOk();
    $payload['requestKey'] = (string) Str::uuid();
    $this->postJson('/commerce-api/checkout', $payload)->assertUnprocessable();
    $this->assertDatabaseCount('sales', 1);
});
test('request key conflict cannot silently create a second sale', function () {
    $f = commerceFixture();
    $shift = commerceOpen($this, $f);
    $payload = commerceCheckoutPayload($shift);
    $this->postJson('/commerce-api/checkout', $payload)->assertOk();
    $payload['receivedCents'] = 6000;
    $this->postJson('/commerce-api/checkout', $payload)->assertConflict();
    $this->assertDatabaseCount('sales', 1);
});

test('manager reviews a discrepancy only after closure at an assigned branch', function () {
    $f = commerceFixture();
    $shift = commerceOpen($this, $f);
    $this->actingAs($f['manager'])->postJson('/commerce-api/reconcile', commercePayload(['shiftId' => $shift]))->assertUnprocessable();
    $this->actingAs($f['cashier'])->postJson('/commerce-api/close', commercePayload(['shiftId' => $shift, 'counted' => '90.00', 'remarks' => 'Counted shortage']))->assertOk();
    $this->actingAs($f['manager'])->postJson('/commerce-api/reconcile', commercePayload(['shiftId' => $shift]))->assertUnprocessable();
    $this->postJson('/commerce-api/reconcile', commercePayload(['shiftId' => $shift, 'remarks' => 'Reviewed shortage']))->assertOk();
    $this->assertDatabaseHas('shift_reconciliations', ['register_shift_id' => $shift, 'reviewed_by' => $f['manager']->id, 'expected_cash' => '100.00', 'counted_cash' => '90.00']);
});
test('cashier customer choices omit private contact details', function () {
    $f = commerceFixture();
    $this->actingAs($f['manager'])->postJson('/commerce-api/customer', commercePayload(['name' => 'Registered customer', 'type' => 'Wholesale', 'status' => 'Active', 'email' => 'customer@example.test', 'phone' => 'Private phone', 'address' => 'Private address']))->assertOk();
    $this->actingAs($f['cashier'])->postJson('/commerce-api/open', commercePayload(['registerId' => $f['register'], 'opening' => '100.00']))->assertOk()->assertJsonPath('data.customers.0.name', 'Registered customer')->assertJsonPath('data.customers.0.email', '')->assertJsonPath('data.customers.0.phone', '')->assertJsonPath('data.customers.0.address', '');
});
test('another cashier can return an original same branch sale but cannot replay its checkout', function () {
    $f = commerceFixture();
    $shift = commerceOpen($this, $f);
    $checkout = commerceCheckoutPayload($shift);
    $sale = $this->postJson('/commerce-api/checkout', $checkout)->assertOk()->json('sale.id');
    $this->postJson('/commerce-api/close', commercePayload(['shiftId' => $shift, 'counted' => '120.00']))->assertOk();
    $other = User::factory()->create();
    $other->businessRoles()->attach(BusinessRole::query()->where('name', 'Cashier')->firstOrFail());
    $other->assignedBranches()->attach($f['branch']);
    $this->actingAs($other)->postJson('/commerce-api/open', commercePayload(['registerId' => $f['register'], 'opening' => '100.00']))->assertOk();
    $this->postJson('/commerce-api/checkout', $checkout)->assertForbidden();
    $this->postJson('/commerce-api/request-return', commercePayload(['saleId' => $sale, 'reason' => 'Original same branch sale', 'items' => [['sku' => 'COM-SKU', 'quantity' => 1, 'restock' => false]]]))->assertOk();
    $this->assertDatabaseHas('sales_returns', ['requested_by' => $other->id, 'branch_id' => $f['branch']]);
    $this->assertDatabaseHas('sales', ['reference' => $sale, 'cashier_id' => $f['cashier']->id]);
});

test('customer creation retry cannot recreate an earlier version after later edits', function () {
    $f = commerceFixture();
    $original = commercePayload(['name' => 'Original customer', 'type' => 'Retail', 'status' => 'Active']);
    $id = $this->actingAs($f['manager'])->postJson('/commerce-api/customer', $original)->assertOk()->json('data.customers.0.id');
    $this->postJson('/commerce-api/customer', commercePayload(['id' => $id, 'name' => 'Updated customer', 'type' => 'Retail', 'status' => 'Active']))->assertOk();
    $this->postJson('/commerce-api/customer', array_reverse($original, true))->assertOk()->assertJsonPath('data.customers.0.name', 'Updated customer');
    $this->assertDatabaseCount('customers', 1);
    $this->assertDatabaseCount('workspace_commands', 2);
    $this->assertDatabaseCount('audit_logs', 2);
});

test('a close retry cannot close a later shift and does not duplicate its reconciliation', function () {
    $f = commerceFixture();
    $shift = commerceOpen($this, $f);
    $close = commercePayload(['shiftId' => $shift, 'counted' => '100.00']);
    $this->postJson('/commerce-api/close', $close)->assertOk();
    $later = commerceOpen($this, $f);
    $this->postJson('/commerce-api/close', $close)->assertOk();
    $this->assertDatabaseCount('shift_reconciliations', 1);
    $this->assertDatabaseHas('register_shifts', ['id' => $later, 'closed_at' => null]);
});

test('one request key cannot commit another action and permissions are rechecked before replay', function () {
    $f = commerceFixture();
    $shift = commerceOpen($this, $f);
    $key = DB::table('workspace_commands')->value('request_key');
    $this->postJson('/commerce-api/cash', ['requestKey' => $key, 'shiftId' => $shift, 'kind' => 'Cash in', 'amount' => '10.00', 'reason' => 'Conflicting action'])->assertConflict();
    $checkout = commerceCheckoutPayload($shift);
    $this->postJson('/commerce-api/checkout', $checkout)->assertOk();
    DB::table('workspace_role_permissions')->insert(['role' => 'Cashier', 'paths' => '[]']);
    $this->postJson('/commerce-api/checkout', $checkout)->assertForbidden();
    $this->assertDatabaseCount('sales', 1);
    $this->assertDatabaseCount('cash_movements', 0);
});

test('checkout refuses excess batch stock and rolls back the entire failed command', function () {
    $f = commerceFixture();
    $shift = commerceOpen($this, $f);
    DB::table('inventory_batches')->where('id', $f['batch'])->update(['received_qty' => 12, 'remaining_qty' => 12]);
    $this->postJson('/commerce-api/checkout', commerceCheckoutPayload($shift))->assertUnprocessable();
    $this->assertDatabaseCount('sales', 0);
    $this->assertDatabaseCount('sale_payments', 0);
    $this->assertDatabaseCount('stock_movements', 0);
    $this->assertDatabaseCount('workspace_commands', 1);
    $this->assertDatabaseHas('inventory_batches', ['id' => $f['batch'], 'remaining_qty' => 12]);
    $this->assertDatabaseHas('inventory_balances', ['warehouse_id' => $f['warehouse'], 'quantity_on_hand' => 10]);
});

test('checkout refuses tracked stock with missing batch identity', function () {
    $f = commerceFixture();
    $shift = commerceOpen($this, $f);
    DB::table('products')->where('id', $f['product'])->update(['tracks_batches' => true]);
    $this->postJson('/commerce-api/checkout', commerceCheckoutPayload($shift))->assertUnprocessable();
    $this->assertDatabaseCount('sales', 0);
});

test('checkout expiry uses the same Manila date as reporting after UTC midnight boundary', function () {
    $this->travelTo(Carbon::parse('2026-12-06T16:30:00Z'));
    $f = commerceFixture();
    $shift = commerceOpen($this, $f);
    DB::table('inventory_batches')->where('id', $f['batch'])->update(['expiration_date' => '2026-12-06']);
    $this->postJson('/commerce-api/checkout', commerceCheckoutPayload($shift))->assertUnprocessable();
    $this->assertDatabaseCount('sales', 0);
});

test('cashier sales history includes own sale returns after closure without unrelated branch returns', function () {
    $this->withoutVite();
    $f = commerceFixture();
    $shift = commerceOpen($this, $f);
    $original = $this->postJson('/commerce-api/checkout', commerceCheckoutPayload($shift))->assertOk()->json('sale.id');
    $this->postJson('/commerce-api/close', commercePayload(['shiftId' => $shift, 'counted' => '120.00']))->assertOk();
    $other = User::factory()->create();
    $other->businessRoles()->attach(BusinessRole::query()->where('name', 'Cashier')->firstOrFail());
    $other->assignedBranches()->attach($f['branch']);
    $this->actingAs($other)->postJson('/commerce-api/open', commercePayload(['registerId' => $f['register'], 'opening' => '100.00']))->assertOk();
    $otherShift = DB::table('register_shifts')->where('cashier_id', $other->id)->value('id');
    $otherSale = $this->postJson('/commerce-api/checkout', commerceCheckoutPayload($otherShift))->assertOk()->json('sale.id');
    foreach ([$original, $otherSale] as $sale) {
        $this->postJson('/commerce-api/request-return', commercePayload(['saleId' => $sale, 'reason' => 'Inspected return', 'items' => [['sku' => 'COM-SKU', 'quantity' => 1, 'restock' => false]]]))->assertOk();
    }
    $this->actingAs($f['cashier'])->get('/sales')->assertInertia(fn ($page) => $page->component('sales')->has('serverCommerce.returns', 1)->where('serverCommerce.returns.0.saleId', $original));
});

test('POS permission cannot be removed while a cashier still needs to close a shift', function () {
    $f = commerceFixture();
    commerceOpen($this, $f);
    $admin = User::factory()->create();
    $admin->businessRoles()->attach(BusinessRole::query()->firstOrCreate(['name' => 'Administrator']));
    $this->actingAs($admin)->patch('/team/roles', ['role' => 'Cashier', 'paths' => []])->assertSessionHasErrors('paths');
    $this->assertDatabaseMissing('workspace_role_permissions', ['role' => 'Cashier']);
});
