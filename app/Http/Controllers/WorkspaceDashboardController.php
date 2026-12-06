<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\PosRegister;
use App\Models\User;
use App\Services\CommerceWorkspace;
use App\Services\FinancialReporting;
use App\Services\InventoryWorkspace;
use App\Services\PurchasingWorkspace;
use App\Support\WorkspaceAccess;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

final class WorkspaceDashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $props = [];
        if ($request->user()->workspaceRole() === 'Manager') {
            $props['serverFinancials'] = FinancialReporting::snapshot($request->user());
        }
        if (in_array($request->user()->workspaceRole(), ['Manager', 'Cashier'], true)) {
            $props['serverCommerce'] = CommerceWorkspace::snapshot($request->user());
        }
        if (in_array($request->user()->workspaceRole(), ['Manager', 'Inventory Officer'], true)) {
            $props['serverInventory'] = InventoryWorkspace::snapshot($request->user());
            $props['serverPurchasing'] = PurchasingWorkspace::snapshot($request->user());
        }

        if (WorkspaceAccess::forRequest($request)['role'] === 'Administrator') {
            $verified = User::query()->whereNotNull('email_verified_at');
            $counts = [];
            foreach (array_keys(WorkspaceAccess::routes()) as $role) {
                $counts[$role] = (clone $verified)->has('businessRoles', '=', 1)
                    ->whereHas('businessRoles', fn ($roles) => $roles->where('roles.name', $role))
                    ->count();
            }
            $props['accountOverview'] = [
                'verified' => $verified->count(),
                'roles' => $counts,
                'pending' => User::query()->whereDoesntHave('businessRoles')->whereNull('registration_rejected_at')->whereNull('suspended_at')->count(),
                'suspended' => User::query()->whereNotNull('suspended_at')->count(),
                'branches' => Branch::query()->withCount([
                    'assignedUsers as active_accounts_count' => fn ($users) => $users->whereNull('suspended_at')->whereNull('registration_rejected_at')->whereNotNull('email_verified_at')->whereHas('businessRoles'),
                    'registers as enabled_registers_count' => fn ($registers) => $registers->where('is_active', true),
                ])->orderBy('name')->get()->map(fn (Branch $branch) => [
                    'id' => $branch->id, 'name' => $branch->name, 'code' => $branch->code,
                    'main' => $branch->is_main, 'status' => $branch->is_active ? 'Active' : 'Inactive',
                    'activeAccounts' => $branch->getAttribute('active_accounts_count'), 'enabledRegisters' => $branch->getAttribute('enabled_registers_count'),
                ]),
                'activeRegisters' => PosRegister::query()->where('is_active', true)->whereHas('branch', fn ($branch) => $branch->where('is_active', true))->count(),
                'activityThrough' => now()->toDateString(),
                'activity' => AuditLog::query()->where('kind', 'Account')->where('occurred_at', '>=', now()->startOfDay()->subDays(13))
                    ->selectRaw('CAST(occurred_at AT TIME ZONE ? AS DATE) as date, COUNT(*) as events', [config('app.timezone')])->groupBy('date')->get(),
                'recent' => AuditLog::query()->latest('occurred_at')->latest('id')->limit(5)->get()->map(fn (AuditLog $event) => [
                    'id' => $event->id, 'time' => $event->occurred_at->toIso8601String(), 'user' => $event->actor_name,
                    'module' => $event->module, 'action' => $event->action, 'reference' => $event->reference ?? '-', 'status' => $event->status,
                ]),
            ];
        }

        return Inertia::render('dashboard', $props);
    }
}
