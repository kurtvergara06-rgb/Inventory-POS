<?php

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

test('restored workspace routes render their dedicated screens', function () {
    $this->withoutVite();
    $screens = [
        'Administrator' => ['/dashboard' => 'dashboard', '/branches' => 'branches', '/team' => 'workspace-users', '/team/roles' => 'workspace-permissions', '/team/pending' => 'workspace-users', '/business-settings' => 'business-settings', '/audit-logs' => 'audit-logs'],
        'Manager' => ['/sales' => 'sales', '/purchase-orders' => 'purchasing', '/sales-reports' => 'reports'],
        'Inventory Officer' => ['/products' => 'products', '/inventory' => 'inventory', '/stock-movements' => 'stock-movements', '/stock-count' => 'stock-count', '/batches' => 'batches', '/warehouses' => 'warehouses'],
        'Cashier' => ['/dashboard' => 'dashboard', '/pos' => 'pos', '/returns' => 'returns'],
    ];

    foreach ($screens as $role => $routes) {
        $user = User::factory()->create();
        $user->businessRoles()->attach(DB::table('roles')->insertGetId(['name' => $role]));
        $this->actingAs($user);

        foreach ($routes as $path => $screen) {
            $this->get($path)->assertInertia(fn (Assert $page) => $page->component($screen));
        }
    }
});

test('default seeding leaves actual accounts intact and adds no sample records', function () {
    $user = User::factory()->create();
    $this->seed(DatabaseSeeder::class);

    $this->assertDatabaseCount('users', 1);
    $this->assertDatabaseHas('users', ['id' => $user->id]);
});
