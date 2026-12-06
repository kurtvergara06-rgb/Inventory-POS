<?php

use App\Models\BusinessRole;
use App\Models\User;
use App\Services\BusinessSettings;
use App\Services\FinancialReporting;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

function phaseFiveUser(string $role): User
{
    $user = User::factory()->create();
    $user->businessRoles()->attach(BusinessRole::query()->firstOrCreate(['name' => $role]));

    return $user;
}
function phaseFiveSettings(string $page, array $changes = [], int $revision = 0): array
{
    $values = [];
    foreach (BusinessSettings::schema()['pages'][$page]['parts'] as $part) {
        $values = [...$values, ...BusinessSettings::snapshot()['configuration'][$part]];
    }

    return ['revision' => $revision, 'values' => array_replace($values, $changes)];
}
function phaseFiveCommerce(?string $cost = '5.2500'): array
{
    $branch = DB::table('branches')->insertGetId(['code' => 'P5-B', 'name' => 'Reporting branch', 'address' => 'Test']);
    $warehouse = DB::table('warehouses')->insertGetId(['code' => 'P5-W', 'name' => 'Reporting warehouse', 'branch_id' => $branch, 'type' => 'Stockroom']);
    $register = DB::table('pos_registers')->insertGetId(['code' => 'P5-R', 'name' => 'Reporting counter', 'branch_id' => $branch, 'selling_warehouse_id' => $warehouse]);
    $manager = phaseFiveUser('Manager');
    $cashier = phaseFiveUser('Cashier');
    foreach ([$manager, $cashier] as $user) {
        $user->assignedBranches()->attach($branch);
    }
    $category = DB::table('product_categories')->insertGetId(['name' => 'Reporting category']);
    $unit = DB::table('units_of_measure')->insertGetId(['code' => 'P5-U', 'name' => 'Piece']);
    $product = DB::table('products')->insertGetId(['sku' => 'P5-SKU', 'name' => 'Reporting product', 'category_id' => $category, 'unit_id' => $unit]);
    DB::table('product_prices')->insert(['product_id' => $product, 'retail_price' => '10.00']);
    DB::table('inventory_balances')->insert(['warehouse_id' => $warehouse, 'product_id' => $product, 'quantity_on_hand' => 10]);
    DB::table('inventory_batches')->insert(['warehouse_id' => $warehouse, 'product_id' => $product, 'received_qty' => 10, 'remaining_qty' => 10, 'unit_cost' => $cost, 'received_at' => now()]);

    return compact('branch', 'warehouse', 'register', 'manager', 'cashier', 'product');
}
function phaseFiveSale($test, array $f): string
{
    $test->actingAs($f['cashier'])->postJson('/commerce-api/open', ['requestKey' => (string) Str::uuid(), 'registerId' => $f['register'], 'opening' => '100.00'])->assertOk();

    return $test->postJson('/commerce-api/checkout', ['requestKey' => (string) Str::uuid(), 'sessionId' => DB::table('register_shifts')->value('id'), 'pricing' => 'Retail', 'method' => 'Cash', 'totalCents' => 2000, 'receivedCents' => 2000, 'verified' => false, 'lines' => [['sku' => 'P5-SKU', 'quantity' => 2]]])->assertOk()->json('sale.id');
}

test('administrator configuration persists with atomic audit and revision', function () {
    $this->actingAs(phaseFiveUser('Administrator'))->patchJson('/business-settings-api/business', phaseFiveSettings('business', ['name' => 'Configured business']))->assertOk()->assertJsonPath('revision', 1)->assertJsonPath('configuration.business.name', 'Configured business');
    expect(BusinessSettings::snapshot()['configuration']['business']['name'])->toBe('Configured business');
    $this->assertDatabaseHas('audit_logs', ['module' => 'Business settings', 'action' => 'Updated configuration']);
    $this->assertDatabaseCount('business_settings', 1);
});
test('settings deny unauthorized roles stale writes unknown fields and invalid logos', function () {
    $this->actingAs(phaseFiveUser('Manager'))->patchJson('/business-settings-api/business', phaseFiveSettings('business'))->assertForbidden();
    $this->actingAs(phaseFiveUser('Administrator'))->patchJson('/business-settings-api/business', phaseFiveSettings('business', ['logoImage' => 'data:image/svg+xml;base64,PHN2Zz4=']))->assertUnprocessable();
    $this->patchJson('/business-settings-api/business', phaseFiveSettings('business', ['unexpected' => 'injected']))->assertUnprocessable();
    $this->patchJson('/business-settings-api/business', phaseFiveSettings('business', ['name' => 'First write']))->assertOk();
    $this->patchJson('/business-settings-api/business', phaseFiveSettings('business', ['name' => 'Stale overwrite']))->assertConflict();
    expect(BusinessSettings::snapshot()['configuration']['business']['name'])->toBe('First write');
});
test('settings cannot disable all supported tenders', function () {
    $this->actingAs(phaseFiveUser('Administrator'))->patchJson('/business-settings-api/pos', phaseFiveSettings('pos', ['cash' => false, 'card' => false, 'gcash' => false, 'maya' => false]))->assertUnprocessable();
    $this->assertDatabaseCount('business_settings', 0);
});
test('checkout enforces shared payment availability even from an old client', function () {
    $f = phaseFiveCommerce();
    $this->actingAs(phaseFiveUser('Administrator'))->patchJson('/business-settings-api/pos', phaseFiveSettings('pos', ['cash' => false]))->assertOk();
    $this->actingAs($f['cashier'])->postJson('/commerce-api/open', ['requestKey' => (string) Str::uuid(), 'registerId' => $f['register'], 'opening' => '100.00'])->assertOk()->assertJsonPath('data.payments.cash', false);
    $this->postJson('/commerce-api/checkout', ['requestKey' => (string) Str::uuid(), 'sessionId' => DB::table('register_shifts')->value('id'), 'pricing' => 'Retail', 'method' => 'Cash', 'totalCents' => 2000, 'receivedCents' => 2000, 'verified' => false, 'lines' => [['sku' => 'P5-SKU', 'quantity' => 2]]])->assertUnprocessable();
    $this->assertDatabaseCount('sales', 0);
    $this->assertDatabaseHas('inventory_balances', ['product_id' => $f['product'], 'quantity_on_hand' => 10]);
});
test('historical reporting uses sale acquisition snapshots and remaining batch value', function () {
    $f = phaseFiveCommerce();
    phaseFiveSale($this, $f);
    DB::table('product_prices')->where('product_id', $f['product'])->update(['retail_price' => '99.00']);
    $data = FinancialReporting::snapshot($f['manager']);
    expect($data['costEvents'][0]['costCents'])->toBe(1050)->and($data['costEvents'][0]['costMicros'])->toBe('105000');
    expect($data['stockValues'][$f['warehouse'].':'.$f['product']]['valuationCents'])->toBe(4200);
});
test('missing acquisition costs never become zero COGS', function () {
    $f = phaseFiveCommerce(null);
    phaseFiveSale($this, $f);
    $data = FinancialReporting::snapshot($f['manager']);
    expect($data['costEvents'][0]['costCents'])->toBeNull()->and($data['costEvents'][0]['costMicros'])->toBeNull()->and($data['costEvents'][0]['unknownCostUnits'])->toBe(2);
    expect($data['stockValues'][$f['warehouse'].':'.$f['product']]['unknownCostUnits'])->toBe(8);
});
test('refund costing reverses sellable original allocations and retains non sellable cost', function (bool $sellable, int $expected) {
    $f = phaseFiveCommerce();
    $sale = phaseFiveSale($this, $f);
    $this->postJson('/commerce-api/request-return', ['requestKey' => (string) Str::uuid(), 'saleId' => $sale, 'reason' => 'Inspected return', 'items' => [['sku' => 'P5-SKU', 'quantity' => 1, 'restock' => $sellable]]])->assertOk();
    $reference = DB::table('sales_returns')->value('reference');
    $this->actingAs($f['manager'])->postJson('/commerce-api/review-return', ['requestKey' => (string) Str::uuid(), 'id' => $reference, 'approve' => true])->assertOk();
    $this->actingAs($f['cashier'])->postJson('/commerce-api/refund', ['requestKey' => (string) Str::uuid(), 'id' => $reference])->assertOk();
    $data = FinancialReporting::snapshot($f['manager']);
    $refund = collect($data['costEvents'])->firstWhere('type', 'Refund');
    expect($refund['costCents'])->toBe($expected)->and($refund['revenueCents'])->toBe(-1000);
})->with([[true, -525], [false, 0]]);
test('report costs enforce branch and effective permission scope', function () {
    $f = phaseFiveCommerce();
    phaseFiveSale($this, $f);
    $other = phaseFiveUser('Manager');
    expect(FinancialReporting::snapshot($other)['costEvents'])->toBeEmpty();
    DB::table('workspace_role_permissions')->insert(['role' => 'Manager', 'paths' => '[]']);
    expect(FinancialReporting::snapshot($f['manager'])['costEvents'])->toBeEmpty()->and(FinancialReporting::snapshot($f['cashier'])['stockValues'])->toBeEmpty();
});
