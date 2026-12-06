<?php

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

test('the administrator can filter and search the database users directory', function () {
    $administrator = User::factory()->create();
    $administrator->businessRoles()->attach(DB::table('roles')->insertGetId(['name' => 'Administrator']));
    $cashierRole = DB::table('roles')->insertGetId(['name' => 'Cashier']);
    $branch = DB::table('branches')->insertGetId(['name' => 'Main Branch', 'code' => 'BR-001', 'address' => 'Test']);
    $cashier = User::factory()->create(['name' => 'Till_One']);
    $cashier->businessRoles()->attach($cashierRole);
    $cashier->assignedBranches()->attach($branch);
    $other = User::factory()->unverified()->create(['name' => 'TillXOne']);
    $other->businessRoles()->attach($cashierRole);

    $this->withoutVite()->actingAs($administrator);
    $this->get(route('preview.team', ['q' => 'till_one']))
        ->assertInertia(fn (Assert $page) => $page
            ->component('workspace-users')
            ->where('users.total', 1)
            ->where('users.data.0.id', $cashier->id)
            ->missing('users.data.0.password'));

    $this->get(route('preview.team', ['role' => 'Cashier', 'branch' => $branch, 'verification' => 'verified', 'sort' => 'recent']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('users.total', 1)
            ->where('users.data.0.branches.0', 'Main Branch')
            ->where('summary.accounts', 3)
            ->where('summary.verified', 2)
            ->where('summary.branches', 1));

    $this->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('accountOverview.verified', 2)
            ->where('accountOverview.roles.Cashier', 1));
});
