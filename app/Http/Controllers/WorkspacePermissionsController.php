<?php

namespace App\Http\Controllers;

use App\Services\InventoryPosting;
use App\Support\Audit;
use App\Support\WorkspaceAccess;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class WorkspacePermissionsController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()->workspaceRole() === 'Administrator', 403);

        return Inertia::render('workspace-permissions', [
            'defaults' => WorkspaceAccess::defaults(),
            'permissions' => WorkspaceAccess::routes(),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        abort_unless($request->user()->workspaceRole() === 'Administrator', 403);
        $defaults = WorkspaceAccess::defaults();
        $data = $request->validate([
            'role' => ['required', Rule::in(array_diff(array_keys($defaults), ['Administrator']))],
            'paths' => ['present', 'array'],
            'paths.*' => ['string', 'distinct'],
        ]);
        $request->validate(['paths.*' => [Rule::in($defaults[$data['role']])]]);

        DB::transaction(function () use ($request, $data, $defaults) {
            InventoryPosting::lock($request->user(), 'Administrator', '/team/roles');
            DB::select('SELECT pg_advisory_xact_lock(?, ?)', [73421, 3]);
            $before = WorkspaceAccess::routes()[$data['role']] ?? ($defaults[$data['role']] ?? []);
            $after = array_values($data['paths']);
            if ($data['role'] === 'Cashier' && ! in_array('/pos', $after, true) && DB::table('register_shifts')->whereNull('closed_at')->exists()) {
                throw ValidationException::withMessages(['paths' => 'Close active cashier shifts before removing POS access.']);
            }

            DB::table('workspace_role_permissions')->upsert([
                ['role' => $data['role'], 'paths' => json_encode($after, JSON_THROW_ON_ERROR)],
            ], ['role'], ['paths']);

            Audit::record(
                'Record',
                'Permissions',
                'Updated role permissions',
                $data['role'],
                [['field' => 'paths', 'before' => implode(', ', $before), 'after' => implode(', ', $after)]],
                'Role permissions updated by administrator.',
                actor: $request->user(),
            );
        });

        return back();
    }
}
