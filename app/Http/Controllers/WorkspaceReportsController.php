<?php

namespace App\Http\Controllers;

use App\Services\CommerceWorkspace;
use App\Services\FinancialReporting;
use App\Services\InventoryWorkspace;
use App\Services\WorkspaceReadSnapshot;
use App\Support\WorkspaceAccess;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

final class WorkspaceReportsController extends Controller
{
    public function __invoke(Request $request): Response
    {
        return WorkspaceReadSnapshot::run(function () use ($request) {
            $actor = $request->user()->fresh();
            abort_unless($actor && $actor->suspended_at === null && $actor->registration_rejected_at === null && $actor->hasVerifiedEmail()
                && in_array('/'.$request->path(), WorkspaceAccess::routes()[$actor->workspaceRole() ?? ''] ?? [], true), 403);
            $inventory = InventoryWorkspace::snapshot($actor);
            $props = ['path' => '/'.$request->path(), 'serverInventory' => $inventory, 'serverFinancials' => FinancialReporting::snapshot($actor)];
            if (! $request->is('inventory-reports')) {
                $props['serverCommerce'] = CommerceWorkspace::snapshot($actor);
            }

            return Inertia::render('reports', $props);
        });
    }
}
