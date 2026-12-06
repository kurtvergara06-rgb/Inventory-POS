<?php

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

test('workspace access uses the database role and branch', function () {
    $user = User::factory()->create();
    $role = DB::table('roles')->insertGetId(['name' => 'Cashier']);
    $branch = DB::table('branches')->insertGetId([
        'code' => 'BR-001',
        'name' => 'Main Branch',
        'address' => 'Local test branch',
    ]);
    $user->businessRoles()->attach($role);
    $user->assignedBranches()->attach($branch);

    $this->withoutVite()->actingAs($user)
        ->get('/pos')
        ->assertInertia(fn (Assert $page) => $page
            ->component('pos')
            ->where('workspace.role', 'Cashier')
            ->where('workspace.branches.0.name', 'Main Branch'));

    $this->get('/team')->assertForbidden();
});

test('unassigned users do not inherit administrator access', function () {
    $this->withoutVite()->actingAs(User::factory()->create())
        ->get('/dashboard')
        ->assertInertia(fn (Assert $page) => $page->where('workspace.role', null));

    $this->get('/pos')->assertForbidden();
});

test('the users directory lists database accounts and never shares password hashes', function () {
    $administrator = User::factory()->create();
    $role = DB::table('roles')->insertGetId(['name' => 'Administrator']);
    $administrator->businessRoles()->attach($role);

    $this->withoutVite()->actingAs($administrator)
        ->get('/team')
        ->assertInertia(fn (Assert $page) => $page
            ->component('workspace-users')
            ->where('users.data.0.email', $administrator->email)
            ->where('users.data.0.roles.0', 'Administrator')
            ->missing('users.data.0.password'));
});
