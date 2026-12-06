<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Validation\ValidationException;

final class BranchAccess
{
    public static function canAccessBranch(User $user, int $branchId): bool
    {
        if ($user->suspended_at !== null || $user->registration_rejected_at !== null || ! $user->hasVerifiedEmail()) {
            return false;
        }

        $role = $user->workspaceRole();
        if ($role === 'Administrator') {
            return true;
        }

        if ($role === null) {
            return false;
        }

        return $user->assignedBranches()
            ->where('branches.id', $branchId)
            ->where('branches.is_active', true)
            ->exists();
    }

    /**
     * @template TModel of \Illuminate\Database\Eloquent\Model
     *
     * @param  Builder<TModel>  $query
     * @return Builder<TModel>
     */
    public static function scopeByBranch(Builder $query, User $user, string $column = 'branch_id'): Builder
    {
        $role = $user->workspaceRole();
        if ($role === null || $user->suspended_at !== null || $user->registration_rejected_at !== null || ! $user->hasVerifiedEmail()) {
            return $query->whereRaw('1 = 0');
        }
        if ($role === 'Administrator') {
            return $query;
        }

        $ids = $user->assignedBranches()
            ->where('branches.is_active', true)
            ->pluck('branches.id')
            ->all();

        return $query->whereIn($column, $ids ?: [0]);
    }

    public static function requireBranchAccess(User $user, int $branchId): void
    {
        if (! self::canAccessBranch($user, $branchId)) {
            throw ValidationException::withMessages([
                'branch' => 'You do not have access to this branch.',
            ]);
        }
    }

    /** @param list<int> $branchIds */
    public static function requireBranchIdsAccess(User $user, array $branchIds): void
    {
        foreach (array_unique($branchIds) as $id) {
            self::requireBranchAccess($user, (int) $id);
        }
    }
}
