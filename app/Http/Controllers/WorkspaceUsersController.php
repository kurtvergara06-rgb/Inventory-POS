<?php

namespace App\Http\Controllers;

use App\Models\Branch;
use App\Models\User;
use App\Support\WorkspaceAccess;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceUsersController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $roles = array_keys(WorkspaceAccess::routes());
        $query = $request->validate([
            'q' => ['nullable', 'string', 'max:150'],
            'role' => ['nullable', Rule::in(['all', 'unassigned', ...$roles])],
            'branch' => ['nullable', 'integer', 'min:1'],
            'verification' => ['nullable', Rule::in(['all', 'verified', 'pending'])],
            'sort' => ['nullable', Rule::in(['name', 'name-desc', 'recent'])],
        ]);
        $search = trim($query['q'] ?? '');
        $role = $query['role'] ?? 'all';
        $branch = $query['branch'] ?? null;
        $verification = $query['verification'] ?? 'all';
        $sort = $query['sort'] ?? 'name';

        $pending = $request->is('team/pending');
        $users = User::query();
        if ($pending) {
            $users->whereDoesntHave('businessRoles')->whereNull('registration_rejected_at');
        }
        $records = (clone $users)
            ->select(['id', 'name', 'email', 'email_verified_at', 'suspended_at', 'registration_rejected_at'])
            ->with(['businessRoles:id,name', 'assignedBranches:id,name'])
            ->when($search !== '', function (Builder $users) use ($search) {
                $pattern = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $search).'%';
                $users->where(fn (Builder $accounts) => $accounts
                    ->whereRaw("LOWER(name) LIKE LOWER(?) ESCAPE '!'", [$pattern])
                    ->orWhereRaw("LOWER(email) LIKE LOWER(?) ESCAPE '!'", [$pattern]));
            })
            ->when($role === 'unassigned', fn (Builder $users) => $users->whereDoesntHave('businessRoles', fn (Builder $rolesQuery) => $rolesQuery->whereIn('roles.name', $roles)))
            ->when(in_array($role, $roles, true), fn (Builder $users) => $users->whereHas('businessRoles', fn (Builder $rolesQuery) => $rolesQuery->where('roles.name', $role)))
            ->when($branch, fn (Builder $users) => $users->whereHas('assignedBranches', fn (Builder $branches) => $branches->where('branches.id', $branch)))
            ->when($verification === 'verified', fn (Builder $users) => $users->whereNotNull('email_verified_at'))
            ->when($verification === 'pending', fn (Builder $users) => $users->whereNull('email_verified_at'));

        if ($sort === 'recent') {
            $records->orderByDesc('id');
        } else {
            $records->orderBy('name', $sort === 'name-desc' ? 'desc' : 'asc')->orderBy('id');
        }

        return Inertia::render('workspace-users', [
            'title' => $pending ? 'Pending Requests' : 'Users',
            'pending' => $pending,
            'criteria' => ['q' => $search, 'role' => $role, 'branch' => $branch ? (string) $branch : 'all', 'verification' => $verification, 'sort' => $sort],
            'roleOptions' => $roles,
            'branchOptions' => Branch::query()->where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'summary' => [
                'accounts' => (clone $users)->count(),
                'verified' => (clone $users)->whereNotNull('email_verified_at')->count(),
                'unassigned' => (clone $users)->whereDoesntHave('businessRoles', fn (Builder $rolesQuery) => $rolesQuery->whereIn('roles.name', $roles))->count(),
                'branches' => (clone $users)->whereHas('assignedBranches')->count(),
            ],
            'users' => $records->paginate(25)->withQueryString()
                ->through(fn (User $user) => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'verified' => $user->hasVerifiedEmail(),
                    'suspended' => $user->suspended_at !== null,
                    'rejected' => $user->registration_rejected_at !== null,
                    'roles' => $user->businessRoles->pluck('name')->all(),
                    'branches' => $user->assignedBranches->pluck('name')->all(),
                    'branchIds' => $user->assignedBranches->pluck('id')->all(),
                ]),
        ]);
    }
}
