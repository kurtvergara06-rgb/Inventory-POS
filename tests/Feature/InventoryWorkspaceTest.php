<?php

use App\Models\BusinessRole;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

function inventoryFixture(): array
{
    $branch = DB::table('branches')->insertGetId(['code' => 'INV-B', 'name' => 'Inventory branch', 'address' => 'Test']);
    $io = User::factory()->create();
    $manager = User::factory()->create();
    foreach ([[$io, 'Inventory Officer'], [$manager, 'Manager']] as [$user,$role]) {
        $user->businessRoles()->attach(BusinessRole::query()->firstOrCreate(['name' => $role]));
        $user->assignedBranches()->attach($branch);
    }
    $warehouse = DB::table('warehouses')->insertGetId(['code' => 'INV-W', 'name' => 'Inventory warehouse', 'branch_id' => $branch, 'type' => 'Stockroom']);
    $destination = DB::table('warehouses')->insertGetId(['code' => 'INV-D', 'name' => 'Destination', 'branch_id' => $branch, 'type' => 'Stockroom']);
    $category = DB::table('product_categories')->insertGetId(['name' => 'Inventory category']);
    $unit = DB::table('units_of_measure')->insertGetId(['code' => 'INV-U', 'name' => 'Piece']);
    $product = DB::table('products')->insertGetId(['sku' => 'INV-SKU', 'name' => 'Inventory product', 'category_id' => $category, 'unit_id' => $unit]);

    return compact('io', 'manager', 'branch', 'warehouse', 'destination', 'product');
}

function inventoryMovement(array $changes = []): array
{
    return array_replace(['requestKey' => (string) Str::uuid(), 'type' => 'Stock In', 'date' => now()->toDateString(), 'warehouse' => 'Inventory warehouse', 'reference' => (string) Str::uuid(), 'reason' => 'Regression fixture', 'destination' => '', 'lines' => [['sku' => 'INV-SKU', 'quantity' => 10]], 'versions' => []], $changes);
}

function approveInventoryReceipt($test, array $fixture): void
{
    $test->actingAs($fixture['io'])->postJson('/inventory-api/movements', inventoryMovement())->assertOk();
    $id = DB::table('stock_movements')->where('type', 'Stock In')->value('id');
    $test->actingAs($fixture['manager'])->postJson('/inventory-api/movements/M-'.$id.'/review', ['decision' => 'Approved'])->assertOk();
}

test('stock in posts only after approval and is shared across authenticated counters', function () {
    $f = inventoryFixture();
    $this->actingAs($f['io'])->postJson('/inventory-api/movements', inventoryMovement())->assertOk();
    $this->assertDatabaseCount('inventory_balances', 0);
    $id = DB::table('stock_movements')->value('id');
    $this->actingAs($f['manager'])->postJson('/inventory-api/movements/M-'.$id.'/review', ['decision' => 'Approved'])->assertOk();
    $this->assertDatabaseHas('inventory_balances', ['warehouse_id' => $f['warehouse'], 'product_id' => $f['product'], 'quantity_on_hand' => 10]);
    $this->actingAs($f['io'])->get('/inventory')->assertInertia(fn ($page) => $page->component('inventory')->where('serverInventory.catalog.0.stock', 10));
    $this->actingAs($f['manager'])->postJson('/inventory-api/movements/M-'.$id.'/review', ['decision' => 'Approved'])->assertUnprocessable();
    $this->assertDatabaseCount('stock_movement_items', 1);
});

test('posting retries with the same request key cannot duplicate routine withdrawals', function () {
    $f = inventoryFixture();
    approveInventoryReceipt($this, $f);
    $version = DB::table('stock_movement_items')->max('id');
    $payload = inventoryMovement(['type' => 'Stock Out', 'purpose' => 'Internal use', 'lines' => [['sku' => 'INV-SKU', 'quantity' => 2]], 'versions' => [$f['warehouse'].':'.$f['product'] => $version]]);
    $this->actingAs($f['io'])->postJson('/inventory-api/movements', $payload)->assertOk();
    $this->postJson('/inventory-api/movements', $payload)->assertOk();
    $this->assertDatabaseHas('inventory_balances', ['warehouse_id' => $f['warehouse'], 'quantity_on_hand' => 8]);
    $this->assertDatabaseCount('stock_movement_items', 2);
});

test('failed transfer rolls back headers allocations balances and audit together', function () {
    $f = inventoryFixture();
    approveInventoryReceipt($this, $f);
    $audits = DB::table('audit_logs')->count();
    $version = DB::table('stock_movement_items')->max('id');
    $this->actingAs($f['io'])->postJson('/inventory-api/movements', inventoryMovement(['type' => 'Stock Transfer', 'destination' => 'Destination', 'lines' => [['sku' => 'INV-SKU', 'quantity' => 11]], 'versions' => [$f['warehouse'].':'.$f['product'] => $version]]))->assertUnprocessable();
    $this->assertDatabaseCount('stock_transfers', 0);
    $this->assertDatabaseCount('audit_logs', $audits);
    $this->assertDatabaseHas('inventory_balances', ['warehouse_id' => $f['warehouse'], 'quantity_on_hand' => 10]);
});

test('transfer receipt preserves original batch identity and cannot post twice', function () {
    $f = inventoryFixture();
    approveInventoryReceipt($this, $f);
    $source = DB::table('inventory_batches')->first();
    $version = DB::table('stock_movement_items')->max('id');
    $this->actingAs($f['io'])->postJson('/inventory-api/movements', inventoryMovement(['type' => 'Stock Transfer', 'destination' => 'Destination', 'lines' => [['sku' => 'INV-SKU', 'quantity' => 3]], 'versions' => [$f['warehouse'].':'.$f['product'] => $version]]))->assertOk();
    $this->assertDatabaseHas('inventory_balances', ['warehouse_id' => $f['warehouse'], 'quantity_on_hand' => 7]);
    $this->assertDatabaseMissing('inventory_balances', ['warehouse_id' => $f['destination']]);
    $id = DB::table('stock_transfers')->value('id');
    $this->postJson('/inventory-api/transfers/T-'.$id.'/receive', ['reference' => 'Received transfer', 'acknowledged' => true])->assertOk();
    $this->assertDatabaseHas('inventory_balances', ['warehouse_id' => $f['destination'], 'quantity_on_hand' => 3]);
    $this->assertDatabaseHas('inventory_batches', ['warehouse_id' => $f['destination'], 'source_batch_id' => $source->id, 'remaining_qty' => 3]);
    $this->postJson('/inventory-api/transfers/T-'.$id.'/receive', ['reference' => 'Retry', 'acknowledged' => true])->assertUnprocessable();
});

test('stock counts reject stale posting versions even if quantity is restored', function () {
    $f = inventoryFixture();
    approveInventoryReceipt($this, $f);
    $version = DB::table('stock_movement_items')->max('id');
    $this->actingAs($f['io'])->postJson('/inventory-api/counts', ['requestKey' => (string) Str::uuid(), 'warehouse' => 'Inventory warehouse', 'reason' => 'Physical count', 'lines' => [['sku' => 'INV-SKU', 'expected' => 10, 'counted' => 9]], 'versions' => [$f['warehouse'].':'.$f['product'] => $version]])->assertOk();
    $count = DB::table('stock_counts')->value('id');
    $this->postJson('/inventory-api/movements', inventoryMovement(['type' => 'Stock Out', 'purpose' => 'Internal use', 'lines' => [['sku' => 'INV-SKU', 'quantity' => 1]], 'versions' => [$f['warehouse'].':'.$f['product'] => $version]]))->assertOk();
    $newVersion = DB::table('stock_movement_items')->max('id');
    $this->postJson('/inventory-api/movements', inventoryMovement(['lines' => [['sku' => 'INV-SKU', 'quantity' => 1]], 'versions' => [$f['warehouse'].':'.$f['product'] => $newVersion]]))->assertOk();
    $receipt = DB::table('stock_movements')->where('type', 'Stock In')->max('id');
    $this->actingAs($f['manager'])->postJson('/inventory-api/movements/M-'.$receipt.'/review', ['decision' => 'Approved'])->assertOk();
    $this->actingAs($f['manager'])->postJson('/inventory-api/counts/'.$count.'/review', ['approve' => true])->assertUnprocessable();
    $this->assertDatabaseHas('stock_counts', ['id' => $count, 'status' => 'pending']);
    $this->assertDatabaseHas('inventory_balances', ['warehouse_id' => $f['warehouse'], 'quantity_on_hand' => 10]);
});

test('branch scope and persisted permissions protect reads and writes', function () {
    $f = inventoryFixture();
    $f['io']->assignedBranches()->detach();
    $this->actingAs($f['io'])->postJson('/inventory-api/movements', inventoryMovement())->assertUnprocessable();
    $this->get('/inventory')->assertInertia(fn ($page) => $page->where('serverInventory.warehouses', []));
    DB::table('workspace_role_permissions')->insert(['role' => 'Inventory Officer', 'paths' => '[]']);
    $this->postJson('/inventory-api/products', ['sku' => 'X'])->assertForbidden();
    $this->get('/inventory')->assertForbidden();
});

test('products start at zero and referenced attributes cannot be removed', function () {
    $f = inventoryFixture();
    $payload = ['sku' => 'NEW-SKU', 'name' => 'New product', 'category' => 'Inventory category', 'unit' => 'Piece', 'active' => true, 'batchTracking' => false, 'expirationTracking' => false, 'reorderLevel' => 0];
    $this->actingAs($f['io'])->postJson('/inventory-api/products', $payload)->assertOk();
    $this->assertDatabaseCount('inventory_balances', 0);
    $this->deleteJson('/inventory-api/attributes', ['kind' => 'category', 'name' => 'Inventory category'])->assertUnprocessable();
    $this->assertDatabaseHas('product_categories', ['name' => 'Inventory category']);
    $this->patchJson('/inventory-api/products/'.DB::table('products')->where('sku', 'NEW-SKU')->value('id').'/pricing', ['price' => '10.00', 'reason' => 'Unauthorized'])->assertForbidden();
});

test('tracked stock requires lot and expiry and preserves them in the batch view', function () {
    $f = inventoryFixture();
    DB::table('products')->where('id', $f['product'])->update(['tracks_batches' => true, 'tracks_expiration' => true]);
    $this->actingAs($f['io'])->postJson('/inventory-api/movements', inventoryMovement())->assertUnprocessable();
    $this->postJson('/inventory-api/movements', inventoryMovement(['lines' => [['sku' => 'INV-SKU', 'quantity' => 10, 'lot' => 'LOT-001', 'expiry' => '2030-12-31']]]))->assertOk();
    $id = DB::table('stock_movements')->value('id');
    $this->actingAs($f['manager'])->postJson('/inventory-api/movements/M-'.$id.'/review', ['decision' => 'Approved'])->assertOk();
    $this->actingAs($f['io'])->get('/batches')->assertInertia(fn ($page) => $page->where('serverInventory.batches.0.id', 'LOT-001')->where('serverInventory.batches.0.expires', '2030-12-31')->where('serverInventory.batches.0.quantity', 10));
});

test('only managers can change prices and each committed change records its reason', function () {
    $f = inventoryFixture();
    $this->actingAs($f['io'])->patchJson('/inventory-api/products/'.$f['product'].'/pricing', ['price' => '24.50', 'reason' => 'Pricing setup'])->assertForbidden();
    $this->actingAs($f['manager'])->patchJson('/inventory-api/products/'.$f['product'].'/pricing', ['price' => '24.50', 'reason' => 'Pricing setup'])->assertOk();
    $this->assertDatabaseHas('product_prices', ['product_id' => $f['product'], 'retail_price' => '24.50']);
    $this->assertDatabaseHas('product_price_histories', ['product_id' => $f['product'], 'changed_by' => $f['manager']->id, 'reason' => 'Pricing setup']);
    $this->patchJson('/inventory-api/products/'.$f['product'].'/pricing', ['price' => '1.001', 'reason' => 'Invalid precision'])->assertUnprocessable();
    $this->assertDatabaseCount('product_price_histories', 1);
});

test('warehouses with stock cannot be disabled', function () {
    $f = inventoryFixture();
    approveInventoryReceipt($this, $f);
    $this->actingAs($f['io'])->patchJson('/inventory-api/warehouses/'.$f['warehouse'], ['name' => 'Inventory warehouse', 'branchId' => $f['branch'], 'type' => 'Stockroom', 'address' => 'Test address', 'status' => 'Inactive'])->assertUnprocessable();
    $this->assertDatabaseHas('warehouses', ['id' => $f['warehouse'], 'is_active' => true]);
});

test('returned movement retries preserve the later revision instead of recreating old contents', function () {
    $f = inventoryFixture();
    $original = inventoryMovement();
    $this->actingAs($f['io'])->postJson('/inventory-api/movements', $original)->assertOk();
    $id = DB::table('stock_movements')->value('id');
    $review = ['requestKey' => (string) Str::uuid(), 'decision' => 'Returned', 'remarks' => 'Clarify source'];
    $this->actingAs($f['manager'])->postJson('/inventory-api/movements/M-'.$id.'/review', $review)->assertOk();
    $revised = array_replace($original, ['requestKey' => (string) Str::uuid(), 'reason' => 'Revised source']);
    $this->actingAs($f['io'])->patchJson('/inventory-api/movements/M-'.$id, $revised)->assertOk();
    $this->postJson('/inventory-api/movements', $original)->assertOk();
    $this->assertDatabaseCount('stock_movements', 1);
    $this->assertDatabaseHas('stock_movements', ['id' => $id, 'reason' => 'Revised source', 'status' => 'Pending approval']);
    $this->assertDatabaseCount('audit_logs', 3);
});

test('keyed approval retry posts stock only once and rejects changed decisions', function () {
    $f = inventoryFixture();
    $this->actingAs($f['io'])->postJson('/inventory-api/movements', inventoryMovement())->assertOk();
    $id = DB::table('stock_movements')->value('id');
    $payload = ['requestKey' => (string) Str::uuid(), 'decision' => 'Approved'];
    $this->actingAs($f['manager'])->postJson('/inventory-api/movements/M-'.$id.'/review', $payload)->assertOk();
    $this->postJson('/inventory-api/movements/M-'.$id.'/review', $payload)->assertOk();
    $payload['decision'] = 'Rejected';
    $payload['remarks'] = 'Changed after commit';
    $this->postJson('/inventory-api/movements/M-'.$id.'/review', $payload)->assertConflict();
    $this->assertDatabaseHas('inventory_balances', ['warehouse_id' => $f['warehouse'], 'quantity_on_hand' => 10]);
    $this->assertDatabaseCount('stock_movement_items', 1);
    $this->assertDatabaseCount('audit_logs', 2);
});
