<?php

use App\Models\AuditLog;
use App\Models\BusinessRole;
use App\Models\User;
use App\Support\WorkspaceAccess;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    config([
        'deployment.render' => true,
        'deployment.staging_test_accounts.enabled' => true,
        'deployment.staging_test_accounts.password' => 'fixture-only-credential',
    ]);
    foreach (array_keys(WorkspaceAccess::defaults()) as $role) {
        BusinessRole::query()->firstOrCreate(['name' => $role]);
    }
});

test('staging account creation requires an explicit opt-in', function () {
    config(['deployment.staging_test_accounts.enabled' => false]);

    $this->artisan('workspace:provision-test-accounts')->assertExitCode(1);
    $this->assertDatabaseCount('users', 0);
});

test('staging accounts cannot be provisioned outside Render', function () {
    config(['deployment.render' => false]);

    $this->artisan('workspace:provision-test-accounts')->assertExitCode(1);
    $this->assertDatabaseCount('users', 0);
});

test('staging account provisioning refuses an operational database name', function () {
    $connection = DB::connection();
    $database = $connection->getDatabaseName();
    try {
        $connection->setDatabaseName('inventory_pos');
        $this->artisan('workspace:provision-test-accounts')->assertExitCode(1);
    } finally {
        $connection->setDatabaseName($database);
    }
    $this->assertDatabaseCount('users', 0);
});

test('staging account setup creates hashed approved role accounts and atomic audit records', function () {
    Notification::fake();

    $this->artisan('workspace:provision-test-accounts')->assertExitCode(0);
    foreach ([
        'admin@test.com' => 'Administrator',
        'manager@test.com' => 'Manager',
        'inventory@test.com' => 'Inventory Officer',
        'cashier@test.com' => 'Cashier',
    ] as $email => $role) {
        $user = User::query()->where('email', $email)->firstOrFail();
        expect($user->workspaceRole())->toBe($role)
            ->and($user->hasVerifiedEmail())->toBeTrue()
            ->and(Hash::check('fixture-only-credential', $user->password))->toBeTrue()
            ->and($user->assignedBranches()->exists())->toBeFalse();
    }
    $this->assertDatabaseCount('users', 4);
    $this->assertDatabaseCount('audit_logs', 4);
    expect(json_encode(AuditLog::query()->get()->toArray()))->not->toContain('fixture-only-credential');
    Notification::assertNothingSent();
});

test('rerunning staging setup does not reset credentials or reactivate accounts', function () {
    $this->artisan('workspace:provision-test-accounts')->assertExitCode(0);
    $admin = User::query()->where('email', 'admin@test.com')->firstOrFail();
    $admin->forceFill(['password' => 'owner-changed-fixture', 'suspended_at' => now()])->save();
    config(['deployment.staging_test_accounts.password' => 'replacement-fixture']);

    $this->artisan('workspace:provision-test-accounts')->assertExitCode(0);
    expect(Hash::check('owner-changed-fixture', $admin->fresh()->password))->toBeTrue()
        ->and($admin->fresh()->suspended_at)->not->toBeNull();
    $this->assertDatabaseCount('users', 4);
    $this->assertDatabaseCount('audit_logs', 4);
});

test('preexisting accounts are not verified reassigned or overwritten by staging setup', function () {
    $existing = User::factory()->unverified()->create(['email' => 'admin@test.com', 'password' => 'existing-fixture']);
    $existing->businessRoles()->attach(BusinessRole::query()->where('name', 'Cashier')->firstOrFail()->id);

    $this->artisan('workspace:provision-test-accounts')->assertExitCode(0);
    expect($existing->fresh()->hasVerifiedEmail())->toBeFalse()
        ->and($existing->fresh()->workspaceRole())->toBe('Cashier')
        ->and(Hash::check('existing-fixture', $existing->fresh()->password))->toBeTrue();
    $this->assertDatabaseCount('audit_logs', 3);
});

test('an audit failure rolls back staging users and role assignments together', function () {
    $event = 'eloquent.creating: '.AuditLog::class;
    Event::listen($event, fn () => throw new RuntimeException('Audit unavailable'));
    try {
        $this->artisan('workspace:provision-test-accounts')->assertExitCode(1);
    } finally {
        Event::forget($event);
    }
    $this->assertDatabaseCount('users', 0);
    $this->assertDatabaseCount('user_roles', 0);
    $this->assertDatabaseCount('audit_logs', 0);
});
