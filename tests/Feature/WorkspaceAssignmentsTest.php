<?php

use App\Models\BusinessRole;
use App\Models\User;

function governanceUser(string $role): User
{
    $user = User::factory()->create();
    $record = BusinessRole::query()->forceCreate(['name' => $role]);
    $user->businessRoles()->attach($record->id);

    return $user;
}

test('cashier cannot approve or reject accounts', function () {
    $cashier = governanceUser('Cashier');
    $applicant = User::factory()->create();

    $this->actingAs($cashier)
        ->patch(route('team.assignment.update', $applicant), ['role' => 'Administrator', 'branch_ids' => []])
        ->assertForbidden();
    $this->patch(route('team.assignment.reject', $applicant))->assertForbidden();
    expect($applicant->businessRoles()->exists())->toBeFalse();
});

test('administrator can approve verified applicant', function () {
    $admin = governanceUser('Administrator');
    $applicant = User::factory()->create();

    $this->actingAs($admin)->from('/team/pending')
        ->patch(route('team.assignment.update', $applicant), ['role' => 'Administrator', 'branch_ids' => []])
        ->assertSessionHasNoErrors()->assertRedirect('/team/pending');
    expect($applicant->workspaceRole())->toBe('Administrator');
});

test('administrator cannot approve unverified applicant', function () {
    $admin = governanceUser('Administrator');
    $applicant = User::factory()->unverified()->create();

    $this->actingAs($admin)->from('/team/pending')
        ->patch(route('team.assignment.update', $applicant), ['role' => 'Administrator', 'branch_ids' => []])
        ->assertSessionHasErrors('role');
    expect($applicant->businessRoles()->exists())->toBeFalse();
});

test('rejection is persisted and cannot remove assigned administrator', function () {
    $admin = governanceUser('Administrator');
    $applicant = User::factory()->create();

    $this->actingAs($admin)->from('/team/pending')
        ->patch(route('team.assignment.reject', $applicant))
        ->assertSessionHasNoErrors();
    expect($applicant->fresh()->registration_rejected_at)->not->toBeNull();

    $this->patch(route('team.assignment.reject', $admin))->assertSessionHasErrors('role');
    expect($admin->workspaceRole())->toBe('Administrator');
});
