<?php

use App\Models\BusinessRole;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

function purchasingFixture(): array
{
    $branch = DB::table('branches')->insertGetId(['code' => 'PUR-B', 'name' => 'Purchasing branch', 'address' => 'Test']);
    $warehouse = DB::table('warehouses')->insertGetId(['code' => 'PUR-W', 'name' => 'Purchasing warehouse', 'branch_id' => $branch, 'type' => 'Stockroom']);
    $io = User::factory()->create();
    $manager = User::factory()->create();
    foreach ([[$io, 'Inventory Officer'], [$manager, 'Manager']] as [$user,$role]) {
        $user->businessRoles()->attach(BusinessRole::query()->firstOrCreate(['name' => $role]));
        $user->assignedBranches()->attach($branch);
    }
    $category = DB::table('product_categories')->insertGetId(['name' => 'Purchasing category']);
    $unit = DB::table('units_of_measure')->insertGetId(['code' => 'PUR-U', 'name' => 'Piece']);
    $product = DB::table('products')->insertGetId(['sku' => 'PUR-SKU', 'name' => 'Purchasing product', 'category_id' => $category, 'unit_id' => $unit]);
    $supplier = DB::table('suppliers')->insertGetId(['code' => 'SUP-TEST', 'name' => 'Purchasing supplier']);

    return compact('branch', 'warehouse', 'io', 'manager', 'product', 'supplier');
}
function purchasingPayload(array $payload): array
{
    return ['requestKey' => (string) Str::uuid(), ...$payload];
}
function purchasingOrder($test, array $f): string
{
    $response = $test->actingAs($f['io'])->postJson('/purchasing-api/request', purchasingPayload(['warehouse' => 'Purchasing warehouse', 'reason' => 'Replenishment', 'lines' => [['sku' => 'PUR-SKU', 'qty' => 10]]]))->assertOk();
    $pr = $response->json('requests.0.id');
    $test->actingAs($f['manager'])->postJson('/purchasing-api/review', purchasingPayload(['id' => $pr, 'decision' => 'Approved']))->assertOk();
    $response = $test->postJson('/purchasing-api/order', purchasingPayload(['pr' => $pr, 'supplierId' => 'SUP-'.$f['supplier'], 'lines' => [['sku' => 'PUR-SKU', 'qty' => 10, 'cost' => '25.5000']]]))->assertOk();

    return $response->json('orders.0.id');
}

test('purchasing connects approvals authorization and accepted receipt stock atomically', function () {
    $f = purchasingFixture();
    $po = purchasingOrder($this, $f);
    $payload = purchasingPayload(['po' => $po, 'date' => now('Asia/Manila')->toDateString(), 'reference' => 'DEL-001', 'remarks' => 'Two units damaged', 'lines' => [['sku' => 'PUR-SKU', 'delivered' => 8, 'rejected' => 2, 'batch' => '', 'expiry' => null]]]);
    $this->actingAs($f['io'])->postJson('/purchasing-api/receive', $payload)->assertOk();
    $this->assertDatabaseHas('inventory_balances', ['warehouse_id' => $f['warehouse'], 'product_id' => $f['product'], 'quantity_on_hand' => 6]);
    $this->assertDatabaseHas('goods_receipt_items', ['delivered_qty' => 8, 'rejected_qty' => 2, 'received_qty' => 6, 'unit_cost' => '25.5000']);
    $batch = DB::table('inventory_batches')->first();
    expect($batch->goods_receipt_item_id)->not->toBeNull();
    $this->postJson('/purchasing-api/receive', $payload)->assertOk();
    $this->assertDatabaseCount('goods_receipts', 1);
    $this->assertDatabaseCount('stock_movement_items', 1);
    $this->postJson('/purchasing-api/receive', purchasingPayload(['po' => $po, 'date' => now('Asia/Manila')->toDateString(), 'reference' => 'DEL-002', 'lines' => [['sku' => 'PUR-SKU', 'delivered' => 5, 'rejected' => 0]]]))->assertUnprocessable();
    $this->assertDatabaseCount('goods_receipts', 1);
});

test('duplicate conversion and unauthorized purchasing mutations are rejected', function () {
    $f = purchasingFixture();
    $po = purchasingOrder($this, $f);
    $pr = DB::table('purchase_requests')->value('reference');
    $payload = purchasingPayload(['pr' => $pr, 'supplierId' => 'SUP-'.$f['supplier'], 'lines' => [['sku' => 'PUR-SKU', 'qty' => 10, 'cost' => '20.00']]]);
    $this->actingAs($f['manager'])->postJson('/purchasing-api/order', $payload)->assertUnprocessable();
    $this->actingAs($f['io'])->postJson('/purchasing-api/order', $payload)->assertForbidden();
    $this->assertDatabaseCount('purchase_orders', 1);
    $this->assertDatabaseCount('inventory_batches', 0);
});

test('receipts require tracked lot expiry and cannot cross branch scope', function () {
    $f = purchasingFixture();
    $po = purchasingOrder($this, $f);
    DB::table('products')->where('id', $f['product'])->update(['tracks_batches' => true, 'tracks_expiration' => true]);
    $payload = ['po' => $po, 'date' => now('Asia/Manila')->toDateString(), 'reference' => 'TRACKED', 'lines' => [['sku' => 'PUR-SKU', 'delivered' => 1, 'rejected' => 0]]];
    $this->actingAs($f['io'])->postJson('/purchasing-api/receive', purchasingPayload($payload))->assertUnprocessable();
    $this->assertDatabaseCount('goods_receipts', 0);
    $f['io']->assignedBranches()->detach();
    $this->postJson('/purchasing-api/receive', purchasingPayload($payload))->assertUnprocessable();
    $this->assertDatabaseCount('goods_receipts', 0);
});

test('suppliers with open orders stay active and covered requests cannot be duplicated', function () {
    $f = purchasingFixture();
    $po = purchasingOrder($this, $f);
    $this->actingAs($f['manager'])->postJson('/purchasing-api/supplier', purchasingPayload(['id' => 'SUP-'.$f['supplier'], 'code' => 'SUP-TEST', 'name' => 'Purchasing supplier', 'status' => 'Inactive']))->assertUnprocessable();
    $this->assertDatabaseHas('suppliers', ['id' => $f['supplier'], 'is_active' => true]);
    $this->actingAs($f['io'])->postJson('/purchasing-api/request', purchasingPayload(['warehouse' => 'Purchasing warehouse', 'reason' => 'Duplicate covered request', 'lines' => [['sku' => 'PUR-SKU', 'qty' => 1]]]))->assertUnprocessable();
    $this->assertDatabaseCount('purchase_requests', 1);
});

test('supplier retry after a later edit cannot recreate the original supplier', function () {
    $f = purchasingFixture();
    $original = purchasingPayload(['code' => 'SUP-ORIGINAL', 'name' => 'Original supplier', 'status' => 'Active']);
    $this->actingAs($f['manager'])->postJson('/purchasing-api/supplier', $original)->assertOk();
    $id = DB::table('suppliers')->where('code', 'SUP-ORIGINAL')->value('id');
    $this->postJson('/purchasing-api/supplier', purchasingPayload(['id' => 'SUP-'.$id, 'code' => 'SUP-UPDATED', 'name' => 'Updated supplier', 'status' => 'Active']))->assertOk();
    $this->postJson('/purchasing-api/supplier', array_reverse($original, true))->assertOk();
    $this->assertDatabaseCount('suppliers', 2);
    $this->assertDatabaseHas('suppliers', ['id' => $id, 'code' => 'SUP-UPDATED', 'name' => 'Updated supplier']);
    $this->assertDatabaseCount('audit_logs', 2);
});

test('receiving accepts the Manila business date when the UTC day is earlier', function () {
    $this->travelTo(Carbon::parse('2026-12-06T16:30:00Z'));
    $f = purchasingFixture();
    $po = purchasingOrder($this, $f);
    $createdAt = DB::table('purchase_orders')->where('reference', $po)->value('created_at');
    expect(Carbon::parse($createdAt)->utc()->toIso8601String())->toBe('2026-12-06T16:30:00+00:00');
    $this->actingAs($f['io'])->postJson('/purchasing-api/receive', purchasingPayload(['po' => $po, 'date' => '2026-12-07', 'reference' => 'MANILA-DAY', 'lines' => [['sku' => 'PUR-SKU', 'delivered' => 1, 'rejected' => 0]]]))->assertOk()->assertJsonPath('orders.0.date', '2026-12-07')->assertJsonPath('receipts.0.date', '2026-12-07');
    $this->assertDatabaseHas('inventory_balances', ['warehouse_id' => $f['warehouse'], 'quantity_on_hand' => 1]);
});
