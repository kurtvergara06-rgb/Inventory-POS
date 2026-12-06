<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

final class WorkspaceAccess
{
    /** @return array<string, list<string>> */
    public static function defaults(): array
    {
        return json_decode(File::get(resource_path('workspace-access.json')), true, 512, JSON_THROW_ON_ERROR);
    }

    /** @return array<string, list<string>> */
    public static function routes(): array
    {
        $routes = self::defaults();
        foreach (DB::table('workspace_role_permissions')->get() as $override) {
            if ($override->role !== 'Administrator' && isset($routes[$override->role])) {
                $routes[$override->role] = array_values(array_intersect($routes[$override->role], json_decode($override->paths, true, 512, JSON_THROW_ON_ERROR)));
            }
        }

        return $routes;
    }

    /** @return array{role: ?string, branches: list<array{id: int, name: string}>, paths?: list<string>} */
    public static function forRequest(Request $request): array
    {
        return $request->attributes->get('businessWorkspace') ?? self::resolve($request);
    }

    /** @return array{role: ?string, branches: list<array{id: int, name: string}>, paths: list<string>} */
    private static function resolve(Request $request): array
    {
        $user = $request->user();
        $workspace = ['role' => null, 'branches' => [], 'paths' => []];

        if ($user instanceof User) {
            $workspace['role'] = $user->workspaceRole();
            $workspace['paths'] = self::routes()[$workspace['role'] ?? ''] ?? [];
            $workspace['branches'] = array_values($user->assignedBranches()
                ->where('branches.is_active', true)
                ->orderBy('branches.name')
                ->get(['branches.id', 'branches.name'])
                ->map(fn ($branch) => ['id' => $branch->id, 'name' => $branch->name])
                ->all());
        }

        $request->attributes->set('businessWorkspace', $workspace);

        return $workspace;
    }
}
