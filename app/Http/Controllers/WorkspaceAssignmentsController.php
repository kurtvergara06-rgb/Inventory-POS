<?php

namespace App\Http\Controllers;

use App\Models\BusinessRole;
use App\Models\User;
use App\Services\InventoryPosting;
use App\Support\Audit;
use App\Support\WorkspaceAccess;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

final class WorkspaceAssignmentsController extends Controller
{
    public function status(Request $request, User $user): RedirectResponse
    {
        $this->authorizeAdmin($request);
        $data = $request->validate(['suspended' => ['required', 'boolean']]);

        DB::transaction(function () use ($request, $user, $data) {
            InventoryPosting::lock($request->user(), 'Administrator', '/team');
            $target = User::query()->lockForUpdate()->with('businessRoles:id,name')->findOrFail($user->id);
            $this->assertMutableTarget($request, $target);

            $before = $target->suspended_at !== null;
            $after = (bool) $data['suspended'];

            if ($after && DB::table('register_shifts')->where('cashier_id', $target->id)->whereNull('closed_at')->exists()) {
                throw ValidationException::withMessages(['account' => 'Close the active cashier shift first.']);
            }

            if ($before !== $after) {
                $target->suspended_at = $after ? now() : null;
                $target->save();

                Audit::record(
                    'Account',
                    'Suspension',
                    $after ? 'Suspended account' : 'Reactivated account',
                    $target->email,
                    [['field' => 'suspended', 'before' => $before ? 'Yes' : 'No', 'after' => $after ? 'Yes' : 'No']],
                    $after ? 'Account suspended by administrator.' : 'Account reactivated by administrator.',
                    actor: $request->user(),
                );
            }
        });

        return back();
    }

    public function reject(Request $request, User $user): RedirectResponse
    {
        $this->authorizeAdmin($request);

        DB::transaction(function () use ($request, $user) {
            InventoryPosting::lock($request->user(), 'Administrator', '/team');
            $target = User::query()->lockForUpdate()->with('businessRoles:id,name')->findOrFail($user->id);

            if ($target->is($request->user())) {
                throw ValidationException::withMessages(['role' => 'You cannot reject your own account.']);
            }

            $beforeRejected = $target->registration_rejected_at !== null;
            $wasAssigned = $target->businessRoles->isNotEmpty();

            if ($wasAssigned) {
                $this->assertMutableTarget($request, $target);
                if (DB::table('register_shifts')->where('cashier_id', $target->id)->whereNull('closed_at')->exists()) {
                    throw ValidationException::withMessages(['account' => 'Close the active cashier shift before revoking access.']);
                }
                $beforeRoles = $target->businessRoles->pluck('name')->values()->all();
                $beforeBranches = $target->assignedBranches()->orderBy('branches.name')->pluck('branches.name')->values()->all();
                $target->businessRoles()->sync([]);
                $target->assignedBranches()->sync([]);
                $target->registration_rejected_at = now();
                $target->save();

                Audit::record('Account', 'Account access', 'Revoked account access', $target->email, [
                    ['field' => 'roles', 'before' => implode(', ', $beforeRoles) ?: 'Unassigned', 'after' => 'Unassigned'],
                    ['field' => 'branches', 'before' => implode(', ', $beforeBranches) ?: '—', 'after' => '—'],
                    ['field' => 'rejected', 'before' => $beforeRejected ? 'Yes' : 'No', 'after' => 'Yes'],
                ], 'Account access revoked by administrator.', actor: $request->user());

                return;
            }

            if ($beforeRejected) {
                return;
            }

            $target->registration_rejected_at = now();
            $target->save();

            Audit::record('Account', 'Registration', 'Rejected registration request', $target->email, [
                ['field' => 'rejected', 'before' => 'No', 'after' => 'Yes'],
            ], 'Pending registration rejected by administrator.', actor: $request->user());
        });

        return back();
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        $this->authorizeAdmin($request);

        $data = $request->validate([
            'role' => ['required', Rule::in(array_keys(WorkspaceAccess::routes()))],
            'branch_ids' => ['present', 'array'],
            'branch_ids.*' => ['integer', 'distinct'],
        ]);

        DB::transaction(function () use ($request, $user, $data) {
            InventoryPosting::lock($request->user(), 'Administrator', '/team');
            $target = User::query()->lockForUpdate()->with('businessRoles:id,name')->findOrFail($user->id);
            $this->assertMutableTarget($request, $target);

            if (! $target->hasVerifiedEmail()) {
                throw ValidationException::withMessages(['role' => 'The account must verify its email first.']);
            }

            $branchIds = array_values(array_unique(array_map('intval', $data['branch_ids'])));
            if ($data['role'] !== 'Administrator' && empty($branchIds)) {
                throw ValidationException::withMessages(['branch_ids' => 'Assign at least one active branch.']);
            }

            $activeBranchIds = DB::table('branches')
                ->whereIn('id', $branchIds)
                ->where('is_active', true)
                ->orderBy('id')
                ->lockForUpdate()
                ->pluck('id')
                ->map(fn ($id) => (int) $id)
                ->all();
            if (count($activeBranchIds) !== count($branchIds)) {
                throw ValidationException::withMessages(['branch_ids' => 'Select active branches only.']);
            }

            if (DB::table('register_shifts')->where('cashier_id', $target->id)->whereNull('closed_at')->exists()) {
                throw ValidationException::withMessages(['role' => 'Close the active cashier shift before changing access.']);
            }

            $role = BusinessRole::query()->where('name', $data['role'])->first();
            if (! $role) {
                throw ValidationException::withMessages(['role' => 'The selected role is not configured. Run the business role seeder.']);
            }

            $beforeRoles = $target->businessRoles->pluck('name')->values()->all();
            $beforeBranches = $target->assignedBranches()->orderBy('branches.name')->pluck('branches.name')->values()->all();
            $wasRejected = $target->registration_rejected_at !== null;
            $wasUnassigned = empty($beforeRoles);

            $target->businessRoles()->sync([$role->id]);
            $target->assignedBranches()->sync($activeBranchIds);
            $target->registration_rejected_at = null;
            $target->save();

            $afterBranches = DB::table('branches')->whereIn('id', $activeBranchIds)->orderBy('name')->pluck('name')->values()->all();

            Audit::record('Account', 'Role assignment', $wasUnassigned ? 'Approved registration and assigned role' : 'Updated account assignment', $target->email, [
                ['field' => 'role', 'before' => implode(', ', $beforeRoles) ?: 'Unassigned', 'after' => $role->name],
                ['field' => 'branches', 'before' => implode(', ', $beforeBranches) ?: '—', 'after' => implode(', ', $afterBranches) ?: '—'],
                ['field' => 'rejected', 'before' => $wasRejected ? 'Yes' : 'No', 'after' => 'No'],
            ], $wasUnassigned ? 'Registration approved and access assigned.' : 'Account role/branch assignment updated.', actor: $request->user());
        });

        return back();
    }

    private function assertMutableTarget(Request $request, User $target): void
    {
        if ($target->is($request->user()) || $target->businessRoles->contains('name', 'Administrator')) {
            throw ValidationException::withMessages(['account' => 'Administrator accounts cannot be modified here.']);
        }
    }

    private function authorizeAdmin(Request $request): void
    {
        abort_unless($request->user()?->workspaceRole() === 'Administrator', 403);
    }
}
