<?php

namespace App\Http\Controllers;

use App\Models\Branch;
use App\Models\PosRegister;
use App\Models\User;
use App\Services\CommerceWorkspace;
use App\Services\InventoryPosting;
use App\Support\Audit;
use App\Support\BranchAccess;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceBranchesController extends Controller
{
    public function index(Request $request): Response
    {
        $path = '/'.$request->path();
        $role = $request->user()?->workspaceRole();

        if ($path === '/branches/sessions') {
            abort_unless($role === 'Manager', 403);

            return $this->sessions($request);
        }

        abort_unless($role === 'Administrator', 403);

        $branches = Branch::query()
            ->withCount('registers')
            ->orderByDesc('is_main')
            ->orderBy('name')
            ->get(['id', 'code', 'name', 'address', 'contact_number', 'email', 'manager_id', 'is_active', 'is_main', 'opening_time', 'closing_time']);

        $registers = PosRegister::query()
            ->with('branch:id,name,is_active')
            ->orderBy('name')
            ->get(['id', 'branch_id', 'selling_warehouse_id', 'code', 'name', 'description', 'is_active', 'allow_cash_movements', 'description']);

        $managers = User::query()
            ->whereHas('businessRoles', fn ($q) => $q->where('name', 'Manager'))
            ->whereNull('suspended_at')
            ->whereNull('registration_rejected_at')
            ->whereNotNull('email_verified_at')
            ->with(['assignedBranches:id,name'])
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'branches' => $user->assignedBranches->pluck('name')->all(),
            ])
            ->values();

        $openShiftRegisterIds = DB::table('register_shifts')
            ->whereNull('closed_at')
            ->pluck('register_id')
            ->map(fn ($id) => (int) $id)
            ->all();

        return Inertia::render('branches', [
            'title' => $this->title($request),
            'path' => $path,
            'branches' => $branches->map(fn (Branch $branch) => [
                'id' => $branch->id,
                'code' => $branch->code,
                'name' => $branch->name,
                'address' => $branch->address,
                'phone' => $branch->contact_number ?? '',
                'email' => $branch->email ?? '',
                'managerId' => $branch->manager_id,
                'status' => $branch->is_active ? 'Active' : 'Inactive',
                'opening' => $branch->opening_time ? substr((string) $branch->opening_time, 0, 5) : '08:00',
                'closing' => $branch->closing_time ? substr((string) $branch->closing_time, 0, 5) : '20:00',
                'main' => (bool) $branch->is_main,
                'registersCount' => $branch->registers_count,
            ])->values(),
            'registers' => $registers->map(fn (PosRegister $register) => [
                'id' => $register->id,
                'code' => $register->code,
                'name' => $register->name,
                'branchId' => $register->branch_id,
                'sellingWarehouseId' => $register->selling_warehouse_id,
                'cashierId' => null,
                'status' => $register->is_active ? 'Active' : 'Inactive',
                'description' => $register->description ?? '',
                'allowCashMovements' => (bool) $register->allow_cash_movements,
                'hasOpenShift' => in_array($register->id, $openShiftRegisterIds, true),
            ])->values(),
            'managers' => $managers,
            'activeWarehouseOptions' => DB::table('warehouses')
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'branch_id', 'name'])
                ->map(fn ($w) => ['id' => (int) $w->id, 'branchId' => (int) $w->branch_id, 'name' => $w->name])
                ->values(),
            'sessions' => [],
        ]);
    }

    private function sessions(Request $request): Response
    {
        $user = $request->user();
        $branches = BranchAccess::scopeByBranch(Branch::query(), $user, 'branches.id')
            ->orderBy('name')
            ->get(['id', 'name', 'is_active']);

        $branchIds = $branches->pluck('id')->all();
        $registers = PosRegister::query()
            ->whereIn('branch_id', $branchIds ?: [0])
            ->orderBy('name')
            ->get(['id', 'branch_id', 'selling_warehouse_id', 'code', 'name', 'is_active', 'allow_cash_movements', 'description']);

        $sessionRows = DB::table('register_shifts')
            ->leftJoin('shift_reconciliations', 'shift_reconciliations.register_shift_id', '=', 'register_shifts.id')
            ->leftJoin('users as cashiers', 'cashiers.id', '=', 'register_shifts.cashier_id')
            ->leftJoin('users as reviewers', 'reviewers.id', '=', 'shift_reconciliations.reviewed_by')
            ->whereIn('register_shifts.branch_id', $branchIds ?: [0])
            ->orderByDesc('register_shifts.opened_at')
            ->limit(200)
            ->get([
                'register_shifts.id',
                'register_shifts.branch_id',
                'register_shifts.register_id',
                'register_shifts.cashier_id',
                'register_shifts.warehouse_id as selling_warehouse_id',
                'register_shifts.register_code_snapshot as register_code',
                'register_shifts.branch_name_snapshot as branch_name',
                'cashiers.name as cashier_name',
                'register_shifts.opened_at',
                'register_shifts.closed_at',
                'register_shifts.opening_cash as opening',
                'register_shifts.opening_remarks',
                'shift_reconciliations.counted_cash as counted',
                'shift_reconciliations.expected_cash',
                'shift_reconciliations.closing_remarks',
                'shift_reconciliations.review_remarks',
                'shift_reconciliations.reviewed_at',
                'reviewers.name as reviewed_by',
            ]);

        $sessionIds = $sessionRows->pluck('id');
        $cashMovements = DB::table('cash_movements')->whereIn('register_shift_id', $sessionIds)->orderBy('occurred_at')->get()->groupBy('register_shift_id');
        $cashPayments = DB::table('sale_payments')->join('sales', 'sales.id', '=', 'sale_payments.sale_id')
            ->whereIn('sales.register_shift_id', $sessionIds)->where('sale_payments.method', 'cash')
            ->get(['sales.register_shift_id', 'sales.reference', 'sale_payments.amount', 'sale_payments.paid_at'])->groupBy('register_shift_id');
        $cashRefunds = DB::table('refunds')->whereIn('register_shift_id', $sessionIds)->where('method', 'cash')->get()->groupBy('register_shift_id');

        $sessions = $sessionRows->map(function ($row) use ($cashMovements, $cashPayments, $cashRefunds) {
            $movements = ($cashMovements[$row->id] ?? collect())->map(fn ($movement) => [
                'kind' => $movement->type === 'cash_out' ? 'Cash out' : 'Cash in',
                'amount' => $this->cents($movement->amount), 'reason' => $movement->reason, 'at' => $movement->occurred_at,
            ])->concat(($cashPayments[$row->id] ?? collect())->map(fn ($payment) => [
                'kind' => 'POS cash sale', 'amount' => $this->cents($payment->amount), 'reason' => $payment->reference, 'at' => $payment->paid_at,
            ]))->concat(($cashRefunds[$row->id] ?? collect())->map(fn ($refund) => [
                'kind' => 'POS cash refund', 'amount' => $this->cents($refund->amount), 'reason' => 'Refund '.$refund->id, 'at' => $refund->completed_at,
            ]))->sortBy('at')->values()->all();

            return [
                'id' => (int) $row->id,
                'branchId' => (int) $row->branch_id,
                'branchName' => $row->branch_name,
                'registerId' => (int) $row->register_id,
                'registerCode' => $row->register_code,
                'sellingWarehouseId' => (int) $row->selling_warehouse_id,
                'cashierId' => (int) $row->cashier_id,
                'cashierName' => $row->cashier_name ?? 'Unknown',
                'openedAt' => (string) $row->opened_at,
                'closedAt' => $row->closed_at ? (string) $row->closed_at : null,
                'opening' => $this->cents($row->opening),
                'counted' => $row->counted !== null ? $this->cents($row->counted) : null,
                'expected' => $row->expected_cash !== null ? $this->cents($row->expected_cash) : $this->cents($row->opening) + array_sum(array_map(fn ($movement) => in_array($movement['kind'], ['Cash out', 'POS cash refund'], true) ? -$movement['amount'] : $movement['amount'], $movements)),
                'openingRemarks' => $row->opening_remarks,
                'closingRemarks' => $row->closing_remarks,
                'reviewRemarks' => $row->review_remarks,
                'reviewedAt' => $row->reviewed_at ? (string) $row->reviewed_at : null,
                'reviewedBy' => $row->reviewed_by,
                'movements' => $movements,
            ];
        })->values();

        return Inertia::render('branches', [
            'serverCommerce' => CommerceWorkspace::snapshot($user),
            'title' => 'Register Sessions',
            'path' => '/branches/sessions',
            'branches' => $branches->map(fn (Branch $b) => [
                'id' => $b->id, 'code' => '', 'name' => $b->name, 'address' => '', 'phone' => '', 'email' => '', 'managerId' => null,
                'status' => $b->is_active ? 'Active' : 'Inactive', 'opening' => '08:00', 'closing' => '20:00', 'main' => false, 'registersCount' => 0,
            ])->values(),
            'registers' => $registers->map(fn (PosRegister $r) => [
                'id' => $r->id, 'code' => $r->code, 'name' => $r->name, 'branchId' => $r->branch_id, 'sellingWarehouseId' => $r->selling_warehouse_id,
                'cashierId' => null, 'status' => $r->is_active ? 'Active' : 'Inactive', 'description' => $r->description ?? '',
                'allowCashMovements' => (bool) $r->allow_cash_movements, 'hasOpenShift' => false,
            ])->values(),
            'managers' => [],
            'activeWarehouseOptions' => [],
            'sessions' => $sessions,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorizeAdmin($request);
        $data = $this->validateBranch($request);

        DB::transaction(function () use ($request, $data) {
            InventoryPosting::lock($request->user(), 'Administrator', '/branches');
            $this->lockBranchConfiguration();
            $this->assertBranchIdentity($data);
            $this->assertManagerEligible($data['manager_id'], $data['name'], $data['is_active']);
            $this->assertMainBranchRules(null, $data['is_main'], $data['is_active']);

            if ($data['is_main']) {
                $this->replaceMainBranch($request);
            }
            $branch = Branch::query()->create($data);

            Audit::record(
                'Record',
                'Branches',
                'Created branch',
                $branch->code,
                [
                    ['field' => 'name', 'before' => null, 'after' => $branch->name],
                    ['field' => 'status', 'before' => null, 'after' => $branch->is_active ? 'Active' : 'Inactive'],
                    ['field' => 'main', 'before' => null, 'after' => $branch->is_main ? 'Yes' : 'No'],
                ],
                'Branch created by administrator.',
                actor: $request->user(),
            );
        });

        return back();
    }

    public function update(Request $request, Branch $branch): RedirectResponse
    {
        $this->authorizeAdmin($request);
        $data = $this->validateBranch($request, $branch);

        DB::transaction(function () use ($request, $branch, $data) {
            InventoryPosting::lock($request->user(), 'Administrator', '/branches');
            $this->lockBranchConfiguration();
            $locked = $branch->newQuery()->lockForUpdate()->findOrFail($branch->id);
            $this->assertBranchIdentity($data, $locked->id);
            $before = $locked->only(['code', 'name', 'address', 'contact_number', 'email', 'manager_id', 'is_active', 'is_main', 'opening_time', 'closing_time']);

            $assignedUsers = DB::table('user_branches')->where('branch_id', $locked->id)->exists();
            if ($assignedUsers && strcasecmp($locked->name, $data['name']) !== 0) {
                throw ValidationException::withMessages(['name' => 'Name is locked while users are assigned to this branch.']);
            }

            if (! $data['is_active']) {
                $activeUsers = DB::table('user_branches')
                    ->join('users', 'users.id', '=', 'user_branches.user_id')
                    ->where('user_branches.branch_id', $locked->id)
                    ->whereNull('users.suspended_at')
                    ->whereNull('users.registration_rejected_at')
                    ->exists();
                $activeRegisters = PosRegister::query()->where('branch_id', $locked->id)->where('is_active', true)->exists();
                if ($activeUsers || $activeRegisters) {
                    throw ValidationException::withMessages(['status' => 'Reassign active users and disable registers before deactivating this branch.']);
                }
            }

            $this->assertManagerEligible($data['manager_id'], $data['name'], $data['is_active'], $locked->id);
            $this->assertMainBranchRules($locked->id, $data['is_main'], $data['is_active'], $locked->is_main);

            if ($data['is_main']) {
                $this->replaceMainBranch($request, $locked->id);
            }
            $locked->fill($data)->save();

            Audit::record(
                'Record',
                'Branches',
                'Updated branch',
                $locked->code,
                array_values(collect($data)->map(fn ($value, $field) => ['field' => $field, 'before' => $before[$field] ?? null, 'after' => $locked->getAttribute($field)])->all()),
                'Branch updated by administrator.',
                actor: $request->user(),
            );
        });

        return back();
    }

    public function storeRegister(Request $request): RedirectResponse
    {
        $this->authorizeAdmin($request);
        $data = $this->validateRegister($request);

        DB::transaction(function () use ($request, $data) {
            InventoryPosting::lock($request->user(), 'Administrator', '/branches/registers');
            $this->assertRegisterCode($data['code']);
            $this->assertRegisterBranchWarehouse($data['branch_id'], $data['selling_warehouse_id'], $data['is_active']);
            $register = PosRegister::query()->create($data);
            Audit::record('Record', 'POS Registers', 'Created POS register', $register->code, [
                ['field' => 'name', 'before' => null, 'after' => $register->name],
                ['field' => 'branch_id', 'before' => null, 'after' => $register->branch_id],
                ['field' => 'status', 'before' => null, 'after' => $register->is_active ? 'Active' : 'Inactive'],
            ], 'POS register created by administrator.', actor: $request->user());
        });

        return back();
    }

    public function updateRegister(Request $request, PosRegister $register): RedirectResponse
    {
        $this->authorizeAdmin($request);
        $data = $this->validateRegister($request, $register);

        DB::transaction(function () use ($request, $register, $data) {
            InventoryPosting::lock($request->user(), 'Administrator', '/branches/registers');
            $this->assertRegisterCode($data['code'], $register->id);
            $locked = PosRegister::query()->lockForUpdate()->findOrFail($register->id);
            $openShift = DB::table('register_shifts')->where('register_id', $locked->id)->whereNull('closed_at')->exists();
            if ($openShift) {
                if ((int) $data['branch_id'] !== (int) $locked->branch_id || (bool) $data['is_active'] !== (bool) $locked->is_active || strtoupper($data['code']) !== strtoupper($locked->code)) {
                    throw ValidationException::withMessages(['register' => 'Close the current shift before moving, renaming code, or disabling this register.']);
                }
                if ((bool) $data['allow_cash_movements'] !== (bool) $locked->allow_cash_movements) {
                    throw ValidationException::withMessages(['allowCashMovements' => 'Close the current shift before changing drawer configuration.']);
                }
                if ((int) $data['selling_warehouse_id'] !== (int) $locked->selling_warehouse_id) {
                    throw ValidationException::withMessages(['sellingWarehouseId' => 'Close the current shift before changing the selling warehouse.']);
                }
            }
            $this->assertRegisterBranchWarehouse($data['branch_id'], $data['selling_warehouse_id'], $data['is_active']);
            $before = $locked->only(['code', 'name', 'branch_id', 'selling_warehouse_id', 'is_active', 'allow_cash_movements', 'description']);
            $locked->fill($data)->save();
            Audit::record('Record', 'POS Registers', 'Updated POS register', $locked->code, array_values(collect($data)->map(fn ($value, $field) => ['field' => $field, 'before' => $before[$field] ?? null, 'after' => $locked->getAttribute($field)])->all()), 'POS register updated by administrator.', actor: $request->user());
        });

        return back();
    }

    /** @return array<string, mixed> */
    private function validateBranch(Request $request, ?Branch $branch = null): array
    {
        $request->merge(['code' => strtoupper(trim((string) $request->input('code')))]);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'code' => ['required', 'string', 'max:30', Rule::unique('branches', 'code')->ignore($branch?->id)],
            'address' => ['required', 'string', 'max:300'],
            'phone' => ['nullable', 'string', 'max:25'],
            'email' => ['nullable', 'email', 'max:255'],
            'managerId' => ['nullable', 'integer', Rule::exists('users', 'id')],
            'status' => ['required', Rule::in(['Active', 'Inactive'])],
            'opening' => ['nullable', 'date_format:H:i'],
            'closing' => ['nullable', 'date_format:H:i'],
            'main' => ['required', 'boolean'],
        ]);

        $name = trim($validated['name']);
        if (strcasecmp($name, 'All branches') === 0) {
            throw ValidationException::withMessages(['name' => 'This name is reserved.']);
        }

        $nameExists = Branch::query()
            ->when($branch, fn ($q) => $q->where('id', '!=', $branch->id))
            ->whereRaw('LOWER(name) = LOWER(?)', [$name])
            ->exists();
        if ($nameExists) {
            throw ValidationException::withMessages(['name' => 'Branch name already exists.']);
        }

        return [
            'name' => $name,
            'code' => strtoupper(trim($validated['code'])),
            'address' => trim($validated['address']),
            'contact_number' => ($validated['phone'] ?? '') ?: null,
            'email' => ($validated['email'] ?? '') ?: null,
            'manager_id' => $validated['managerId'] ?? null,
            'is_active' => $validated['status'] === 'Active',
            'opening_time' => $validated['opening'] ?? null,
            'closing_time' => $validated['closing'] ?? null,
            'is_main' => (bool) $validated['main'],
        ];
    }

    /** @return array<string, mixed> */
    private function validateRegister(Request $request, ?PosRegister $register = null): array
    {
        $request->merge(['code' => strtoupper(trim((string) $request->input('code')))]);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'code' => ['required', 'string', 'max:30', Rule::unique('pos_registers', 'code')->ignore($register?->id)],
            'branchId' => ['required', 'integer', Rule::exists('branches', 'id')],
            'sellingWarehouseId' => ['required', 'integer', Rule::exists('warehouses', 'id')],
            'status' => ['required', Rule::in(['Active', 'Inactive'])],
            'description' => ['nullable', 'string', 'max:250'],
            'allowCashMovements' => ['nullable', 'boolean'],
        ]);

        return [
            'name' => trim($validated['name']),
            'code' => strtoupper(trim($validated['code'])),
            'branch_id' => (int) $validated['branchId'],
            'selling_warehouse_id' => isset($validated['sellingWarehouseId']) ? (int) $validated['sellingWarehouseId'] : null,
            'is_active' => $validated['status'] === 'Active',
            'description' => ($validated['description'] ?? '') !== '' ? trim($validated['description']) : null,
            'allow_cash_movements' => (bool) ($validated['allowCashMovements'] ?? true),
        ];
    }

    private function assertManagerEligible(?int $managerId, string $branchName, bool $branchActive, ?int $branchId = null): void
    {
        if ($managerId === null) {
            return;
        }
        $manager = User::query()->whereKey($managerId)->with('businessRoles:id,name')->first();
        if (! $manager || $manager->suspended_at || $manager->registration_rejected_at || ! $manager->hasVerifiedEmail() || ! $manager->businessRoles->contains('name', 'Manager')) {
            throw ValidationException::withMessages(['managerId' => 'Choose an active verified manager.']);
        }
        $assigned = $manager->assignedBranches()->where(function ($query) use ($branchName, $branchId) {
            $query->where('branches.name', $branchName);
            if ($branchId !== null) {
                $query->orWhere('branches.id', $branchId);
            }
        })->exists();
        if (! $assigned) {
            throw ValidationException::withMessages(['managerId' => 'Choose an active manager assigned to this branch.']);
        }
    }

    private function assertMainBranchRules(?int $branchId, bool $isMain, bool $isActive, bool $wasMain = false): void
    {
        if ($isMain && ! $isActive) {
            throw ValidationException::withMessages(['main' => 'The main branch must remain active.']);
        }
        if ($wasMain && ! $isMain) {
            $otherMain = Branch::query()->when($branchId, fn ($q) => $q->where('id', '!=', $branchId))->where('is_main', true)->where('is_active', true)->exists();
            if (! $otherMain) {
                throw ValidationException::withMessages(['main' => 'Designate another active branch as main first.']);
            }
        }
    }

    private function assertRegisterBranchWarehouse(int $branchId, ?int $warehouseId, bool $isActive): void
    {
        $branch = Branch::query()->lockForUpdate()->find($branchId);
        if (! $branch) {
            throw ValidationException::withMessages(['branchId' => 'Selected branch was not found.']);
        }
        if ($isActive && ! $branch->is_active) {
            throw ValidationException::withMessages(['branchId' => 'Choose an active branch.']);
        }
        if ($warehouseId !== null) {
            $ok = DB::table('warehouses')->where('id', $warehouseId)->where('branch_id', $branchId)->where('is_active', true)->lockForUpdate()->first();
            if (! $ok) {
                throw ValidationException::withMessages(['sellingWarehouseId' => 'Select an active selling warehouse in this branch.']);
            }
        }
    }

    /** @param array<string, mixed> $data */
    private function assertBranchIdentity(array $data, ?int $exceptId = null): void
    {
        foreach (['code', 'name'] as $field) {
            $duplicate = Branch::query()->when($exceptId, fn ($query) => $query->where('id', '!=', $exceptId))
                ->whereRaw('LOWER('.$field.') = LOWER(?)', [$data[$field]])->exists();
            if ($duplicate) {
                throw ValidationException::withMessages([$field => 'Branch '.$field.' already exists.']);
            }
        }
    }

    private function replaceMainBranch(Request $request, ?int $exceptId = null): void
    {
        $previous = Branch::query()->where('is_main', true)->when($exceptId, fn ($query) => $query->where('id', '!=', $exceptId))->get();
        foreach ($previous as $branch) {
            $branch->update(['is_main' => false]);
            Audit::record('Record', 'Branches', 'Changed main branch', $branch->code, [
                ['field' => 'is_main', 'before' => true, 'after' => false],
            ], 'Another location was designated as main.', actor: $request->user());
        }
    }

    private function assertRegisterCode(string $code, ?int $exceptId = null): void
    {
        DB::select('SELECT pg_advisory_xact_lock(?, ?)', [73421, 2]);
        if (PosRegister::query()->when($exceptId, fn ($query) => $query->where('id', '!=', $exceptId))->whereRaw('LOWER(code) = LOWER(?)', [$code])->exists()) {
            throw ValidationException::withMessages(['code' => 'Register code already exists.']);
        }
    }

    private function cents(string $amount): int
    {
        $negative = str_starts_with($amount, '-');
        [$whole, $fraction] = array_pad(explode('.', ltrim($amount, '-'), 2), 2, '');
        $cents = (int) $whole * 100 + (int) str_pad(substr($fraction, 0, 2), 2, '0');

        return $negative ? -$cents : $cents;
    }

    private function lockBranchConfiguration(): void
    {
        // Serialize creation and main-branch selection, including an initially empty table.
        DB::select('SELECT pg_advisory_xact_lock(?, ?)', [73421, 1]);
    }

    private function authorizeAdmin(Request $request): void
    {
        abort_unless($request->user()?->workspaceRole() === 'Administrator', 403);
    }

    private function title(Request $request): string
    {
        return match ('/'.$request->path()) {
            '/branches/registers' => 'POS Registers',
            default => 'Branches',
        };
    }
}
