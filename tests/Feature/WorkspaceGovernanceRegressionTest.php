<?php

use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\BusinessRole;
use App\Models\PosRegister;
use App\Models\User;
use App\Support\Audit;
use App\Support\BranchAccess;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

function phaseOneUser(?string $role = null, ?Branch $branch = null): User
{
    $user = User::factory()->create();
    if ($role !== null) {
        $user->businessRoles()->attach(BusinessRole::query()->firstOrCreate(['name' => $role])->id);
    }
    if ($branch !== null) {
        $user->assignedBranches()->attach($branch);
    }

    return $user;
}

function phaseOneBranch(string $code = 'A'): Branch
{
    return Branch::query()->create(['code' => $code, 'name' => 'Branch '.$code, 'address' => 'Test address', 'is_active' => true]);
}

function phaseOnePayload(Branch $branch, array $overrides = []): array
{
    return array_replace(['name' => $branch->name, 'code' => $branch->code, 'address' => $branch->address, 'status' => 'Active', 'main' => false], $overrides);
}

function phaseOneShift(User $cashier, Branch $branch): PosRegister
{
    $warehouse = DB::table('warehouses')->insertGetId(['branch_id' => $branch->id, 'code' => 'W-'.$branch->code, 'name' => 'Warehouse', 'type' => 'Retail']);
    $register = PosRegister::query()->create(['branch_id' => $branch->id, 'selling_warehouse_id' => $warehouse, 'code' => 'R-'.$branch->code, 'name' => 'Register']);
    DB::table('register_shifts')->insert(['register_id' => $register->id, 'cashier_id' => $cashier->id, 'branch_id' => $branch->id, 'warehouse_id' => $warehouse, 'register_code_snapshot' => $register->code, 'branch_name_snapshot' => $branch->name, 'opening_cash' => 0, 'opened_at' => now()]);

    return $register;
}

test('revocation suspension and reassignment preserve access during an open shift', function () {
    $branch = phaseOneBranch();
    $cashier = phaseOneUser('Cashier', $branch);
    $admin = phaseOneUser('Administrator');
    phaseOneShift($cashier, $branch);
    $this->actingAs($admin)->patch(route('team.assignment.reject', $cashier))->assertSessionHasErrors('account');
    $this->patch(route('team.account.status', $cashier), ['suspended' => true])->assertSessionHasErrors('account');
    $this->patch(route('team.assignment.update', $cashier), ['role' => 'Cashier', 'branch_ids' => [$branch->id]])->assertSessionHasErrors('role');
    expect($cashier->fresh()->workspaceRole())->toBe('Cashier');
    expect($cashier->fresh()->registration_rejected_at)->toBeNull();
    expect($cashier->fresh()->suspended_at)->toBeNull();
    expect($cashier->assignedBranches()->pluck('branches.id')->all())->toBe([$branch->id]);
    $this->assertDatabaseCount('audit_logs', 0);
});

test('rejected applicants can be reconsidered and repeat rejection does not duplicate audit', function () {
    $admin = phaseOneUser('Administrator');
    $branch = phaseOneBranch();
    $applicant = phaseOneUser();
    BusinessRole::query()->create(['name' => 'Cashier']);
    $this->actingAs($admin)->patch(route('team.assignment.reject', $applicant))->assertSessionHasNoErrors();
    $this->patch(route('team.assignment.reject', $applicant))->assertSessionHasNoErrors();
    $this->assertDatabaseCount('audit_logs', 1);
    $this->patch(route('team.assignment.update', $applicant), ['role' => 'Cashier', 'branch_ids' => [$branch->id]])->assertSessionHasNoErrors();
    expect($applicant->fresh()->registration_rejected_at)->toBeNull();
    expect($applicant->workspaceRole())->toBe('Cashier');
    $this->assertDatabaseCount('audit_logs', 2);
});

test('missing seeded roles and inactive branches return validation errors without changing access', function () {
    $admin = phaseOneUser('Administrator');
    $branch = phaseOneBranch();
    $user = phaseOneUser();
    $this->actingAs($admin)->patch(route('team.assignment.update', $user), ['role' => 'Manager', 'branch_ids' => [$branch->id]])->assertSessionHasErrors('role');
    BusinessRole::query()->create(['name' => 'Manager']);
    $branch->update(['is_active' => false]);
    $this->patch(route('team.assignment.update', $user), ['role' => 'Manager', 'branch_ids' => [$branch->id]])->assertSessionHasErrors('branch_ids');
    expect($user->businessRoles()->exists())->toBeFalse();
    $this->assertDatabaseCount('audit_logs', 0);
});

test('administrator and self access cannot be suspended or reassigned', function () {
    $admin = phaseOneUser('Administrator');
    $otherAdmin = phaseOneUser('Administrator');
    foreach ([$admin, $otherAdmin] as $target) {
        $this->actingAs($admin)->patch(route('team.account.status', $target), ['suspended' => true])->assertSessionHasErrors('account');
        $this->patch(route('team.assignment.update', $target), ['role' => 'Administrator', 'branch_ids' => []])->assertSessionHasErrors('account');
    }
    $this->assertDatabaseCount('audit_logs', 0);
});

test('suspended accounts cannot log in and existing sessions are invalidated', function () {
    $user = phaseOneUser('Cashier');
    $user->forceFill(['suspended_at' => now()])->save();
    $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])->assertSessionHasErrors('email');
    $this->assertGuest();
    $this->actingAs($user)->get('/dashboard')->assertRedirect(route('login'));
    $this->assertGuest();
});

test('branch scope fails closed for missing role inactive rejected and suspended accounts', function () {
    $branch = phaseOneBranch();
    $user = phaseOneUser(null, $branch);
    expect(BranchAccess::canAccessBranch($user, $branch->id))->toBeFalse();
    expect(BranchAccess::scopeByBranch(Branch::query(), $user, 'branches.id')->count())->toBe(0);
    $user->businessRoles()->attach(BusinessRole::query()->create(['name' => 'Manager']));
    expect(BranchAccess::canAccessBranch($user, $branch->id))->toBeTrue();
    foreach (['suspended_at', 'registration_rejected_at'] as $field) {
        $user->forceFill([$field => now()])->save();
        expect(BranchAccess::canAccessBranch($user, $branch->id))->toBeFalse();
        expect(BranchAccess::scopeByBranch(Branch::query(), $user, 'branches.id')->count())->toBe(0);
        $user->forceFill([$field => null])->save();
    }
    $branch->update(['is_active' => false]);
    expect(BranchAccess::canAccessBranch($user, $branch->id))->toBeFalse();
});

test('empty effective permissions deny protected routes and are shared with navigation', function () {
    $admin = phaseOneUser('Administrator');
    $manager = phaseOneUser('Manager');
    $this->actingAs($admin)->patch(route('team.roles.update'), ['role' => 'Manager', 'paths' => []])->assertSessionHasNoErrors();
    $this->actingAs($manager)->get('/sales')->assertForbidden();
    $this->get('/dashboard')->assertInertia(fn (Assert $page) => $page->where('workspace.paths', []));
    expect(AuditLog::query()->where('module', 'Permissions')->count())->toBe(1);
});

test('permissions cannot grant administrator routes or modify administrator defaults', function () {
    $admin = phaseOneUser('Administrator');
    $this->actingAs($admin)->patch(route('team.roles.update'), ['role' => 'Manager', 'paths' => ['/team']])->assertSessionHasErrors('paths.0');
    $this->patch(route('team.roles.update'), ['role' => 'Administrator', 'paths' => []])->assertSessionHasErrors('role');
    $this->actingAs(phaseOneUser('Cashier'))->patch(route('team.roles.update'), ['role' => 'Manager', 'paths' => []])->assertForbidden();
    $this->assertDatabaseCount('workspace_role_permissions', 0);
    $this->assertDatabaseCount('audit_logs', 0);
});

test('permission changes roll back if audit persistence fails', function () {
    $admin = phaseOneUser('Administrator');
    AuditLog::creating(fn () => throw new RuntimeException('Audit unavailable'));
    $this->withoutExceptionHandling();
    try {
        expect(fn () => $this->actingAs($admin)->patch(route('team.roles.update'), ['role' => 'Manager', 'paths' => []]))->toThrow(RuntimeException::class, 'Audit unavailable');
        $this->assertDatabaseCount('workspace_role_permissions', 0);
    } finally {
        AuditLog::flushEventListeners();
    }
});

test('branch creation accepts omitted optional contacts and rejects normalized duplicate codes', function () {
    $admin = phaseOneUser('Administrator');
    $branch = phaseOneBranch('BR-A');
    $this->actingAs($admin)->post(route('branches.store'), ['code' => 'br-a', 'name' => 'Different branch', 'address' => 'Address', 'status' => 'Active', 'main' => false])->assertSessionHasErrors('code');
    $this->post(route('branches.store'), ['code' => 'br-b', 'name' => 'New branch', 'address' => 'Address', 'status' => 'Active', 'main' => false])->assertSessionHasNoErrors();
    $this->assertDatabaseHas('branches', ['code' => 'BR-B', 'contact_number' => null, 'email' => null]);
});

test('selecting a main branch preserves a single active main location', function () {
    $admin = phaseOneUser('Administrator');
    $a = phaseOneBranch('A');
    $a->update(['is_main' => true]);
    $b = phaseOneBranch('B');
    $this->actingAs($admin)->patch(route('branches.update', $b), phaseOnePayload($b, ['main' => true]))->assertSessionHasNoErrors();
    expect($a->fresh()->is_main)->toBeFalse();
    expect($b->fresh()->is_main)->toBeTrue();
    $this->patch(route('branches.update', $b), phaseOnePayload($b))->assertSessionHasErrors('main');
    $this->patch(route('branches.update', $b), phaseOnePayload($b, ['main' => true, 'status' => 'Inactive']))->assertSessionHasErrors('main');
});

test('branch deactivation protects assigned users and branch rename protects assignments', function () {
    $admin = phaseOneUser('Administrator');
    $branch = phaseOneBranch();
    phaseOneUser('Cashier', $branch);
    $this->actingAs($admin)->patch(route('branches.update', $branch), phaseOnePayload($branch, ['status' => 'Inactive']))->assertSessionHasErrors('status');
    $this->patch(route('branches.update', $branch), phaseOnePayload($branch, ['name' => 'Renamed']))->assertSessionHasErrors('name');
    expect($branch->fresh()->is_active)->toBeTrue();
    $this->assertDatabaseCount('audit_logs', 0);
});

test('a manager assigned elsewhere cannot be selected through another users branch assignment', function () {
    $admin = phaseOneUser('Administrator');
    $a = phaseOneBranch('A');
    $b = phaseOneBranch('B');
    $wrong = phaseOneUser('Manager', $b);
    phaseOneUser('Manager', $a);
    $this->actingAs($admin)->patch(route('branches.update', $a), phaseOnePayload($a, ['managerId' => $wrong->id]))->assertSessionHasErrors('managerId');
    expect($a->fresh()->manager_id)->toBeNull();
});

test('register creation requires a warehouse in its branch and normalized unique code', function () {
    $admin = phaseOneUser('Administrator');
    $a = phaseOneBranch('A');
    $b = phaseOneBranch('B');
    $warehouse = DB::table('warehouses')->insertGetId(['branch_id' => $b->id, 'code' => 'WB', 'name' => 'B warehouse', 'type' => 'Retail']);
    $payload = ['name' => 'Counter', 'code' => 'R1', 'branchId' => $a->id, 'status' => 'Active'];
    $this->actingAs($admin)->post(route('branches.registers.store'), $payload)->assertSessionHasErrors('sellingWarehouseId');
    $this->post(route('branches.registers.store'), $payload + ['sellingWarehouseId' => $warehouse])->assertSessionHasErrors('sellingWarehouseId');
    $payload['branchId'] = $b->id;
    $this->post(route('branches.registers.store'), $payload + ['sellingWarehouseId' => $warehouse])->assertSessionHasNoErrors();
    $payload['code'] = 'r1';
    $this->post(route('branches.registers.store'), $payload + ['sellingWarehouseId' => $warehouse])->assertSessionHasErrors('code');
    $this->assertDatabaseCount('pos_registers', 1);
});

test('dashboard summaries and audit screens reflect persisted governance data', function () {
    $admin = phaseOneUser('Administrator');
    $branch = phaseOneBranch();
    phaseOneUser('Manager', $branch);
    phaseOneUser();
    $this->actingAs($admin)->patch(route('branches.update', $branch), phaseOnePayload($branch, ['address' => 'Updated address']))->assertSessionHasNoErrors();
    $this->get('/dashboard')->assertInertia(fn (Assert $page) => $page->where('accountOverview.pending', 1)->where('accountOverview.branches.0.activeAccounts', 1)->where('accountOverview.branches.0.name', $branch->name)->has('accountOverview.recent', 1));
    $this->get('/audit-logs/records')->assertInertia(fn (Assert $page) => $page->has('events', 1)->where('events.0.user', $admin->name)->where('events.0.changes.0.field', 'address')->where('events.0.changes.0.after', 'Updated address'));
    $this->actingAs(phaseOneUser('Manager'))->get('/audit-logs')->assertForbidden();
});

test('audit helper excludes credentials and unchanged fields', function () {
    $log = Audit::record('Account', 'Test', 'Test change', changes: [
        ['field' => 'password', 'before' => 'old secret', 'after' => 'new secret'],
        ['field' => 'remember_token', 'before' => null, 'after' => 'secret token'],
        ['field' => 'name', 'before' => 'Before', 'after' => 'After'],
        ['field' => 'unchanged', 'before' => 'same', 'after' => 'same'],
    ]);
    expect($log->changes)->toBe([['field' => 'name', 'before' => 'Before', 'after' => 'After']]);
});

test('audit migration preserves legacy rows and payloads instead of replacing the ledger', function () {
    // PostgreSQL transactional DDL is rolled back with this isolated test.
    DB::statement('CREATE SCHEMA phase_one_audit_migration_test');
    DB::statement('SET LOCAL search_path TO phase_one_audit_migration_test, public');
    $schema = DB::connection()->getSchemaBuilder();
    $schema->create('phase_one_audit_migration_test.audit_logs', function ($table) {
        $table->id();
        $table->unsignedBigInteger('actor_id')->nullable();
        $table->string('action');
        $table->string('entity_type');
        $table->string('entity_id')->nullable();
        $table->jsonb('change_payload')->nullable();
        $table->timestampTz('occurred_at');
    });
    DB::table('phase_one_audit_migration_test.audit_logs')->insert([
        'action' => 'Original event', 'entity_type' => 'Branches', 'entity_id' => 'legacy-1',
        'change_payload' => json_encode(['name' => ['before' => 'Old', 'after' => 'New']]), 'occurred_at' => now(),
    ]);
    // The migration resolves its unqualified table against the transaction-local schema.
    $migration = require database_path('migrations/2026_12_06_033150_create_audit_logs_table.php');
    $migration->up();
    $row = DB::table('phase_one_audit_migration_test.audit_logs')->first();
    expect($row->action)->toBe('Original event');
    expect(json_decode($row->change_payload, true))->toEqual(['name' => ['before' => 'Old', 'after' => 'New']]);
    expect($row->actor_name)->toBe('System');
    expect($row->reference)->toBe('legacy-1');
    $migration->down();
    expect(DB::table('phase_one_audit_migration_test.audit_logs')->count())->toBe(1);
});

test('session reads include only assigned branches and use exact recorded drawer amounts', function () {
    $a = phaseOneBranch('A');
    $b = phaseOneBranch('B');
    $cashier = phaseOneUser('Cashier', $a);
    $other = phaseOneUser('Cashier', $b);
    phaseOneShift($cashier, $a);
    phaseOneShift($other, $b);
    $shiftId = DB::table('register_shifts')->where('cashier_id', $cashier->id)->value('id');
    DB::table('register_shifts')->where('id', $shiftId)->update(['opening_cash' => '100.10']);
    DB::table('cash_movements')->insert(['register_shift_id' => $shiftId, 'actor_id' => $cashier->id, 'type' => 'cash_in', 'amount' => '0.29', 'reason' => 'Recorded deposit', 'occurred_at' => now()]);
    $manager = phaseOneUser('Manager', $a);
    $this->actingAs($manager)->get('/branches/sessions')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('sessions', 1)->where('sessions.0.cashierId', $cashier->id)->where('sessions.0.opening', 10010)
        ->where('sessions.0.expected', 10039)->where('sessions.0.movements.0.amount', 29)
        ->has('registers', 1));
});

test('register configuration changes during open shifts fail without audit or database changes', function () {
    $branch = phaseOneBranch();
    $cashier = phaseOneUser('Cashier', $branch);
    $register = phaseOneShift($cashier, $branch);
    $admin = phaseOneUser('Administrator');
    $this->actingAs($admin)->patch(route('branches.registers.update', $register), [
        'name' => $register->name, 'code' => 'CHANGED', 'branchId' => $branch->id,
        'sellingWarehouseId' => $register->selling_warehouse_id, 'status' => 'Active', 'allowCashMovements' => true,
    ])->assertSessionHasErrors('register');
    expect($register->fresh()->code)->toBe($register->code);
    $this->assertDatabaseCount('audit_logs', 0);
});

test('branch writes roll back when the audit cannot be stored', function () {
    $admin = phaseOneUser('Administrator');
    $branch = phaseOneBranch();
    AuditLog::creating(fn () => throw new RuntimeException('Audit unavailable'));
    $this->withoutExceptionHandling();
    try {
        expect(fn () => $this->actingAs($admin)->patch(route('branches.update', $branch), phaseOnePayload($branch, ['address' => 'Must roll back'])))
            ->toThrow(RuntimeException::class, 'Audit unavailable');
        expect($branch->fresh()->address)->toBe('Test address');
    } finally {
        AuditLog::flushEventListeners();
    }
});
