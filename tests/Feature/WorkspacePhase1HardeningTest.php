<?php

use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\BusinessRole;
use App\Models\User;

function ensureRole(string $name): BusinessRole
{
    return BusinessRole::query()->firstOrCreate(['name' => $name]);
}
function adminUser(): User
{
    $user = User::factory()->create();
    $user->businessRoles()->sync([ensureRole('Administrator')->id]);

    return $user;
}
function managerUser(Branch $branch): User
{
    $user = User::factory()->create();
    $user->businessRoles()->sync([ensureRole('Manager')->id]);
    $user->assignedBranches()->sync([$branch->id]);

    return $user;
}

test('administrator can create and update branches in database', function () {
    $admin = adminUser();
    $this->actingAs($admin)->post(route('branches.store'), ['name' => 'Main Branch', 'code' => 'BR-001', 'address' => '1 Main St', 'phone' => '0917', 'email' => 'main@example.com', 'managerId' => null, 'status' => 'Active', 'opening' => '08:00', 'closing' => '20:00', 'main' => true])->assertSessionHasNoErrors()->assertRedirect();
    $branch = Branch::query()->firstOrFail();
    expect($branch->name)->toBe('Main Branch');
    expect($branch->is_main)->toBeTrue();
    expect(AuditLog::query()->where('module', 'Branches')->where('action', 'Created branch')->exists())->toBeTrue();
    $this->actingAs($admin)->patch(route('branches.update', $branch), ['name' => 'Main Branch Updated', 'code' => 'BR-001', 'address' => '2 Main St', 'phone' => '0917', 'email' => 'main@example.com', 'managerId' => null, 'status' => 'Active', 'opening' => '09:00', 'closing' => '21:00', 'main' => true])->assertSessionHasNoErrors()->assertRedirect();
    expect($branch->fresh()->name)->toBe('Main Branch Updated');
    expect(AuditLog::query()->where('action', 'Updated branch')->where('reference', 'BR-001')->exists())->toBeTrue();
});

test('manager cannot access branch admin routes', function () {
    $branch = Branch::query()->create(['code' => 'BR-100', 'name' => 'Branch A', 'address' => 'Addr', 'is_active' => true, 'is_main' => true]);
    $manager = managerUser($branch);
    $this->actingAs($manager)->get('/branches')->assertForbidden();
    $this->actingAs($manager)->post(route('branches.store'), ['name' => 'X', 'code' => 'BR-X', 'address' => 'A', 'phone' => '', 'email' => null, 'managerId' => null, 'status' => 'Active', 'opening' => '08:00', 'closing' => '20:00', 'main' => false])->assertForbidden();
});

test('branch sessions page only returns manager assigned branches', function () {
    $a = Branch::query()->create(['code' => 'BR-A', 'name' => 'A', 'address' => 'A', 'is_active' => true, 'is_main' => true]);
    Branch::query()->create(['code' => 'BR-B', 'name' => 'B', 'address' => 'B', 'is_active' => true, 'is_main' => false]);
    $manager = managerUser($a);
    $this->actingAs($manager)->get('/branches/sessions')->assertOk()->assertInertia(fn ($page) => $page->component('branches')->where('title', 'Register Sessions')->has('branches', 1)->where('branches.0.name', 'A'));
});

test('account assignment writes audit log and validates active branches', function () {
    $admin = adminUser();
    ensureRole('Manager');
    $branch = Branch::query()->create(['code' => 'BR-200', 'name' => 'B200', 'address' => 'A', 'is_active' => true, 'is_main' => true]);
    $applicant = User::factory()->create();
    $response = $this->actingAs($admin)->patch(route('team.assignment.update', $applicant), ['role' => 'Manager', 'branch_ids' => [$branch->id]]);
    $response->assertSessionHasNoErrors();
    $response->assertRedirect();
    $applicant->refresh()->load('businessRoles', 'assignedBranches');
    expect($applicant->businessRoles->pluck('name')->all())->toBe(['Manager']);
    expect($applicant->assignedBranches->pluck('id')->all())->toBe([$branch->id]);
    $log = AuditLog::query()->where('module', 'Role assignment')->latest('id')->first();
    expect($log)->not->toBeNull();
    expect($log->action)->toContain('Approved registration');
});

test('suspension and reactivation write audit logs', function () {
    $admin = adminUser();
    $user = User::factory()->create();
    $user->businessRoles()->sync([ensureRole('Cashier')->id]);
    $this->actingAs($admin)->patch(route('team.account.status', $user), ['suspended' => true])->assertSessionHasNoErrors();
    expect($user->fresh()->suspended_at)->not->toBeNull();
    $this->actingAs($admin)->patch(route('team.account.status', $user), ['suspended' => false])->assertSessionHasNoErrors();
    expect($user->fresh()->suspended_at)->toBeNull();
    expect(AuditLog::query()->where('module', 'Suspension')->count())->toBe(2);
});
