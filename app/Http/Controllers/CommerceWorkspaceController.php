<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\BusinessSettings;
use App\Services\CommerceMoney as Money;
use App\Services\CommerceWorkspace;
use App\Services\InventoryPosting as Posting;
use App\Services\WorkspaceCommands;
use App\Support\Audit;
use App\Support\BranchAccess;
use App\Support\WorkspaceAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

final class CommerceWorkspaceController extends Controller
{
    public function index(Request $request): Response
    {
        $data = CommerceWorkspace::snapshot($request->user(), $request->is('returns'));

        return Inertia::render(str_ends_with($request->path(), '-reports') ? 'reports' : ltrim($request->path(), '/'), ['path' => '/'.$request->path(), 'serverCommerce' => $data, 'serverInventory' => $data['inventory']]);
    }

    public function command(Request $request, string $action): JsonResponse
    {
        [$role,$path] = match ($action) {
            'customer' => ['Manager', '/customers'],'reconcile' => ['Manager', '/branches/sessions'],'review-return' => ['Manager', '/returns'],'request-return','refund' => ['Cashier', '/returns'],'open','close','cash','checkout','hold','resume' => ['Cashier', '/pos'],default => abort(404)
        };
        $actor = $request->user();
        abort_unless($actor && $actor->workspaceRole() === $role && in_array($path, WorkspaceAccess::routes()[$role] ?? [], true), 403);
        $request->validate(['requestKey' => ['required', 'uuid']]);

        return DB::transaction(function () use ($request, $action, $actor, $role, $path) {
            Posting::lock($actor, $role, $path);
            $saved = WorkspaceCommands::find($request, $actor);
            if ($saved !== null) {
                $sale = isset($saved['saleId']) ? DB::table('sales')->where('id', $saved['saleId'])->where('cashier_id', $actor->id)->first() : null;
                if ($sale) {
                    BranchAccess::requireBranchAccess($actor, $sale->branch_id);
                }

                return response()->json(['data' => CommerceWorkspace::snapshot($actor, $path === '/returns'), 'sale' => $sale ? CommerceWorkspace::sale($sale) : null]);
            }
            $sale = null;
            match ($action) {
                'customer' => $this->customer($request, $actor),'open' => $this->open($request, $actor),'close' => $this->close($request, $actor),'cash' => $this->cash($request, $actor),'reconcile' => $this->reconcile($request, $actor),'checkout' => $sale = $this->checkout($request, $actor),'hold' => $this->hold($request, $actor),'resume' => $this->resume($request, $actor),'request-return' => $this->requestReturn($request, $actor),'review-return' => $this->reviewReturn($request, $actor),'refund' => $this->refund($request, $actor)
            };

            WorkspaceCommands::record($request, $actor, $sale ? ['saleId' => $sale->id] : []);

            return response()->json(['data' => CommerceWorkspace::snapshot($actor, $path === '/returns'), 'sale' => $sale ? CommerceWorkspace::sale($sale) : null]);
        });
    }

    /** @return array{request_key:string,request_hash:string} */
    private function key(Request $r): array
    {
        return ['request_key' => (string) $r->input('requestKey'), 'request_hash' => hash('sha256', json_encode($r->except('requestKey'), JSON_THROW_ON_ERROR))];
    }

    private function replay(Request $r, string $table, string $column = 'request_key'): ?\stdClass
    {
        $row = DB::table($table)->where($column, $r->input('requestKey'))->first();
        if ($row && $row->request_hash !== $this->key($r)['request_hash']) {
            abort(response()->json(['message' => 'This request key already belongs to a committed transaction. Refresh and reconcile it before retrying.'], 409));
        }

        if ($row) {
            $owner = match ($table) {
                'register_shifts', 'sales' => $row->cashier_id,
                'refunds' => $row->actor_id,
                'sales_returns' => $row->requested_by,
                'cash_movements', 'held_orders' => DB::table('register_shifts')->where('id', $row->register_shift_id)->value('cashier_id'),
                default => $r->user()->id,
            };
            abort_unless($owner === $r->user()->id, 403);
            if (isset($row->branch_id)) {
                BranchAccess::requireBranchAccess($r->user(), $row->branch_id);
            }
        }

        return $row;
    }

    private function shift(User $actor, ?int $id = null): \stdClass
    {
        $shift = DB::table('register_shifts')->where('cashier_id', $actor->id)->whereNull('closed_at')->when($id, fn ($q) => $q->where('id', $id))->lockForUpdate()->first();
        if (! $shift) {
            Posting::fail('An eligible open shift belonging to your account is required.');
        }
        BranchAccess::requireBranchAccess($actor, $shift->branch_id);
        $register = DB::table('pos_registers')->where('id', $shift->register_id)->lockForUpdate()->first();
        $warehouse = DB::table('warehouses')->where('id', $shift->warehouse_id)->lockForUpdate()->first();
        if (! $register || ! $register->is_active || ! $warehouse || ! $warehouse->is_active || $register->selling_warehouse_id !== $shift->warehouse_id) {
            Posting::fail('Register or selling warehouse configuration changed.');
        }

        return $shift;
    }

    private function open(Request $r, User $actor): void
    {
        $d = $r->validate(['registerId' => ['required', 'integer'], 'opening' => ['required', 'string'], 'remarks' => ['nullable', 'string', 'max:1000']]);
        if ($this->replay($r, 'register_shifts')) {
            return;
        }
        $existing = DB::table('register_shifts')->where('cashier_id', $actor->id)->whereNull('closed_at')->exists();
        if ($existing) {
            Posting::fail('Resume your existing open shift.');
        }
        $register = DB::table('pos_registers')->where('id', $d['registerId'])->lockForUpdate()->first();
        if (! $register || ! $register->is_active) {
            Posting::fail('Choose an active register.');
        }
        BranchAccess::requireBranchAccess($actor, $register->branch_id);
        $branch = DB::table('branches')->where('id', $register->branch_id)->where('is_active', true)->lockForUpdate()->first();
        $warehouse = DB::table('warehouses')->where('id', $register->selling_warehouse_id)->where('branch_id', $register->branch_id)->where('is_active', true)->first();
        if (! $branch || ! $warehouse || DB::table('register_shifts')->where('register_id', $register->id)->whereNull('closed_at')->exists()) {
            Posting::fail('Register is unavailable or already in use.');
        }
        $id = DB::table('register_shifts')->insertGetId(['register_id' => $register->id, 'cashier_id' => $actor->id, 'cashier_name_snapshot' => $actor->name, 'branch_id' => $branch->id, 'warehouse_id' => $warehouse->id, 'register_code_snapshot' => $register->code, 'branch_name_snapshot' => $branch->name, 'opening_cash' => Money::decimal(Money::minor($d['opening'])), 'opening_remarks' => $d['remarks'] ?? null, 'opened_at' => now(), ...$this->key($r)]);
        Audit::record('Record', 'Register shifts', 'Opened shift', (string) $id, [['field' => 'register', 'before' => null, 'after' => $register->code]], actor: $actor);
    }

    private function close(Request $r, User $actor): void
    {
        $d = $r->validate(['shiftId' => ['required', 'integer'], 'counted' => ['required', 'string'], 'remarks' => ['nullable', 'string', 'max:1000']]);
        $shift = $this->shift($actor, $d['shiftId']);
        if (DB::table('held_orders')->where('register_shift_id', $shift->id)->where('status', 'held')->exists()) {
            Posting::fail('Resume or complete held orders before closing.');
        }
        $expected = Money::expected($shift->id);
        $counted = Money::minor($d['counted']);
        if ($counted !== $expected && empty(trim($d['remarks'] ?? ''))) {
            Posting::fail('Explain the cash discrepancy before closing.');
        }
        DB::table('shift_reconciliations')->insert(['register_shift_id' => $shift->id, 'expected_cash' => Money::decimal($expected), 'counted_cash' => Money::decimal($counted), 'closing_remarks' => $d['remarks'] ?? null, 'created_at' => now(), 'updated_at' => now()]);
        DB::table('register_shifts')->where('id', $shift->id)->update(['closed_at' => now()]);
        Audit::record('Record', 'Register shifts', 'Closed shift', (string) $shift->id, [['field' => 'cash', 'before' => $expected, 'after' => $counted]], $d['remarks'] ?? null, actor: $actor);
    }

    private function cash(Request $r, User $actor): void
    {
        $d = $r->validate(['shiftId' => ['required', 'integer'], 'kind' => ['required', Rule::in(['Cash in', 'Cash out'])], 'amount' => ['required', 'string'], 'reason' => ['required', 'string', 'max:1000']]);
        if ($this->replay($r, 'cash_movements')) {
            return;
        }
        $shift = $this->shift($actor, $d['shiftId']);
        $amount = Money::minor($d['amount']);
        if ($d['kind'] === 'Cash in' && Money::expected($shift->id) + $amount > Money::MAX) {
            Posting::fail('Drawer amount exceeds the supported range.');
        }
        if (! DB::table('pos_registers')->where('id', $shift->register_id)->value('allow_cash_movements') || $amount <= 0 || ($d['kind'] === 'Cash out' && $amount > Money::expected($shift->id))) {
            Posting::fail('Drawer movement is disabled or cash is insufficient.');
        }
        DB::table('cash_movements')->insert(['register_shift_id' => $shift->id, 'actor_id' => $actor->id, 'type' => $d['kind'] === 'Cash out' ? 'cash_out' : 'cash_in', 'amount' => Money::decimal($amount), 'reason' => $d['reason'], 'occurred_at' => now(), ...$this->key($r)]);
        Audit::record('Record', 'Cash movements', $d['kind'], (string) $shift->id, [['field' => 'amount', 'before' => null, 'after' => $amount]], $d['reason'], actor: $actor);
    }

    private function reconcile(Request $r, User $actor): void
    {
        $d = $r->validate(['shiftId' => ['required', 'integer'], 'remarks' => ['nullable', 'string', 'max:1000']]);
        $shift = DB::table('register_shifts')->where('id', $d['shiftId'])->first();
        abort_unless($shift !== null, 404);
        BranchAccess::requireBranchAccess($actor, $shift->branch_id);
        $record = DB::table('shift_reconciliations')->where('register_shift_id', $shift->id)->lockForUpdate()->first();
        if (! $shift->closed_at || ! $record || $record->reviewed_at) {
            Posting::fail('Select an unreviewed closed shift.');
        }
        if ($record->expected_cash !== $record->counted_cash && empty(trim($d['remarks'] ?? ''))) {
            Posting::fail('Discrepancy review requires remarks.');
        }
        DB::table('shift_reconciliations')->where('id', $record->id)->update(['reviewed_by' => $actor->id, 'reviewed_at' => now(), 'review_remarks' => $d['remarks'] ?? null, 'updated_at' => now()]);
        Audit::record('Record', 'Reconciliation', 'Reviewed closed shift', (string) $shift->id, [['field' => 'reviewed', 'before' => false, 'after' => true]], $d['remarks'] ?? null, actor: $actor);
    }

    private function customer(Request $r, User $actor): void
    {
        $d = $r->validate(['id' => ['nullable', 'string'], 'name' => ['required', 'string', 'max:120'], 'type' => ['required', Rule::in(['Retail', 'Wholesale'])], 'status' => ['required', Rule::in(['Active', 'Inactive'])], 'email' => ['nullable', 'email', 'max:150'], 'phone' => ['nullable', 'string', 'max:40'], 'address' => ['nullable', 'string', 'max:300']]);
        if ($this->replay($r, 'customers')) {
            return;
        }
        $old = isset($d['id']) ? DB::table('customers')->where('code', $d['id'])->first() : null;
        if (isset($d['id']) && ! $old) {
            abort(404);
        }
        if (strcasecmp($d['name'], 'Walk-in customer') === 0 || DB::table('customers')->when($old, fn ($q) => $q->where('id', '!=', $old->id))->where(fn ($q) => $q->whereRaw('LOWER(name)=LOWER(?)', [$d['name']])->when(! empty($d['email']), fn ($q) => $q->orWhereRaw('LOWER(email)=LOWER(?)', [$d['email']])))->exists()) {
            Posting::fail('Customer name/email is reserved or already used.');
        }
        $values = ['name' => $d['name'], 'classification' => $d['type'], 'is_active' => $d['status'] === 'Active', 'email' => $d['email'] ?? null, 'phone' => $d['phone'] ?? null, 'address' => $d['address'] ?? null, 'updated_at' => now(), ...$this->key($r)];
        if ($old) {
            DB::table('customers')->where('id', $old->id)->update($values);
        } else {
            DB::table('customers')->insert([...$values, 'code' => 'CUS-'.Str::uuid(), 'created_at' => now()]);
        }
        Audit::record('Record', 'Customers', $old ? 'Updated customer' : 'Created customer', $d['name'], [['field' => 'customer', 'before' => $old, 'after' => $values]], actor: $actor);
    }

    private function checkout(Request $r, User $actor): \stdClass
    {
        $d = $r->validate(['sessionId' => ['required', 'integer'], 'customerId' => ['nullable', 'string'], 'pricing' => ['required', Rule::in(['Retail', 'Wholesale'])], 'method' => ['required', Rule::in(['Cash', 'Card', 'GCash', 'Maya'])], 'totalCents' => ['required', 'integer', 'min:1'], 'receivedCents' => ['nullable', 'integer', 'min:0'], 'paymentReference' => ['nullable', 'string', 'min:3', 'max:100'], 'verified' => ['required', 'boolean'], 'lines' => ['required', 'array', 'min:1', 'max:200'], 'lines.*.sku' => ['required', 'string', 'distinct'], 'lines.*.quantity' => ['required', 'integer', 'min:1', 'max:1000000000']]);
        $replay = $this->replay($r, 'sales', 'idempotency_key');
        if ($replay) {
            abort_unless($replay->cashier_id === $actor->id, 403);
            BranchAccess::requireBranchAccess($actor, $replay->branch_id);

            return $replay;
        }
        $shift = $this->shift($actor, $d['sessionId']);
        $customer = ! empty($d['customerId']) ? DB::table('customers')->where('code', $d['customerId'])->where('is_active', true)->first() : null;
        if (! empty($d['customerId']) && ! $customer) {
            Posting::fail('Choose an active customer or Walk-in.');
        }
        $items = [];
        $total = 0;
        foreach ($d['lines'] as $line) {
            $product = Posting::product($line['sku']);
            $price = DB::table('product_prices')->where('product_id', $product->id)->first();
            if (! $price || ! $price->retail_price) {
                Posting::fail('Product has no selling price.');
            }
            $unit = Money::minor($d['pricing'] === 'Wholesale' && $price->wholesale_price !== null && (int) $line['quantity'] >= $price->wholesale_min_qty ? $price->wholesale_price : $price->retail_price);
            if ($unit <= 0 || (int) $line['quantity'] > intdiv(Money::MAX, $unit)) {
                Posting::fail('Sale amount exceeds the supported range.');
            }
            $gross = $unit * (int) $line['quantity'];
            $total += $gross;
            if ($total > Money::MAX) {
                Posting::fail('Sale total exceeds the supported range.');
            }
            if (DB::table('inventory_batches')->where('warehouse_id', $shift->warehouse_id)->where('product_id', $product->id)->where('remaining_qty', '>', 0)->whereNotNull('expiration_date')->where('expiration_date', '<', now('Asia/Manila')->toDateString())->exists()) {
                Posting::fail('Remove or dispose of expired batches before selling this product.');
            }
            if (DB::table('inventory_batches')->where('warehouse_id', $shift->warehouse_id)->where('product_id', $product->id)->where('remaining_qty', '>', 0)->where(function ($query) use ($product) {
                $query->whereRaw('1 = 0');
                if ($product->tracks_batches) {
                    $query->orWhereNull('lot_number')->orWhere('lot_number', '');
                }
                if ($product->tracks_expiration) {
                    $query->orWhereNull('expiration_date');
                }
            })->exists()) {
                Posting::fail('Required batch or expiration identity is missing. Reconcile stock before checkout.');
            }
            $items[] = ['product' => $product, 'quantity' => (int) $line['quantity'], 'unit' => $unit, 'gross' => $gross];
        }
        if ($total !== (int) $d['totalCents']) {
            Posting::fail('Selling prices changed. Refresh the catalog before confirming payment.');
        }
        $method = strtolower($d['method']);
        if (! (BusinessSettings::payments()[$method] ?? false)) {
            Posting::fail('This payment method is disabled. Choose an enabled method.');
        }
        $reference = $method === 'cash' ? null : mb_strtoupper(trim($d['paymentReference'] ?? ''));
        if ($method === 'cash' && (! isset($d['receivedCents']) || $d['receivedCents'] < $total)) {
            Posting::fail('Enter sufficient cash tendered.');
        }
        if ($method !== 'cash' && (! $reference || empty($d['verified']) || DB::table('sale_payments')->where('method', $method)->where('normalized_external_reference', $reference)->exists())) {
            Posting::fail('Confirm a unique manually recorded payment reference.');
        }
        if ($method === 'cash' && Money::expected($shift->id) + $total > Money::MAX) {
            Posting::fail('Drawer amount exceeds the supported range.');
        }
        $movement = Posting::movement($actor, $shift->warehouse_id, 'SALE', 'sale', 'Checkout');
        $id = DB::table('sales')->insertGetId(['reference' => 'SAL-'.Str::uuid(), 'idempotency_key' => $r->input('requestKey'), 'request_hash' => $this->key($r)['request_hash'], 'register_shift_id' => $shift->id, 'cashier_id' => $actor->id, 'cashier_name_snapshot' => $actor->name, 'branch_id' => $shift->branch_id, 'warehouse_id' => $shift->warehouse_id, 'customer_id' => $customer?->id, 'customer_name_snapshot' => $customer ? $customer->name : 'Walk-in customer', 'customer_type_snapshot' => $customer?->classification, 'stock_movement_id' => $movement, 'pricing_mode' => strtolower($d['pricing']), 'subtotal' => Money::decimal($total), 'grand_total' => Money::decimal($total), 'discount_total' => '0.00', 'tax_total' => '0.00', 'completed_at' => now()]);
        foreach ($items as $item) {
            $product = $item['product'];
            $lineId = DB::table('sale_items')->insertGetId(['sale_id' => $id, 'warehouse_id' => $shift->warehouse_id, 'product_id' => $product->id, 'sku_snapshot' => $product->sku, 'name_snapshot' => $product->name, 'quantity' => $item['quantity'], 'unit_price' => Money::decimal($item['unit']), 'line_total' => Money::decimal($item['gross'])]);
            foreach (Posting::post($movement, $shift->warehouse_id, $product, -$item['quantity']) as $allocation) {
                $batch = DB::table('inventory_batches')->where('id', $allocation['batch'])->first();
                DB::table('sale_item_allocations')->insert(['sale_item_id' => $lineId, 'inventory_batch_id' => $batch->id, 'warehouse_id' => $shift->warehouse_id, 'product_id' => $product->id, 'quantity' => -$allocation['quantity'], 'unit_cost' => $batch->unit_cost]);
            }
        }
        DB::table('sale_payments')->insert(['sale_id' => $id, 'method' => $method, 'amount' => Money::decimal($total), 'cash_tendered' => $method === 'cash' ? Money::decimal($d['receivedCents']) : null, 'change_given' => $method === 'cash' ? Money::decimal($d['receivedCents'] - $total) : null, 'normalized_external_reference' => $reference, 'paid_at' => now()]);
        Audit::record('Record', 'Sales', 'Completed checkout', (string) $id, [['field' => 'total', 'before' => null, 'after' => $total]], actor: $actor);

        return DB::table('sales')->where('id', $id)->first();
    }

    private function hold(Request $r, User $actor): void
    {
        $d = $r->validate(['cart' => ['required', 'array', 'min:1', 'max:200'], 'cart.*' => ['integer', 'min:1', 'max:1000000000'], 'pricing' => ['required', Rule::in(['Retail', 'Wholesale'])], 'customerId' => ['nullable', 'string']]);
        if ($this->replay($r, 'held_orders')) {
            return;
        }$shift = $this->shift($actor);
        $customer = ! empty($d['customerId']) ? DB::table('customers')->where('code', $d['customerId'])->where('is_active', true)->first() : null;
        if (! empty($d['customerId']) && ! $customer) {
            Posting::fail('Customer is inactive.');
        }
        $id = DB::table('held_orders')->insertGetId(['reference' => 'HOLD-'.Str::uuid(), 'register_shift_id' => $shift->id, 'customer_id' => $customer?->id, 'pricing_mode' => strtolower($d['pricing']), 'status' => 'held', 'workspace_data' => json_encode($d, JSON_THROW_ON_ERROR), 'created_at' => now(), 'updated_at' => now(), ...$this->key($r)]);
        foreach ($d['cart'] as $sku => $quantity) {
            DB::table('held_order_items')->insert(['held_order_id' => $id, 'product_id' => Posting::product((string) $sku)->id, 'quantity' => $quantity]);
        }
        Audit::record('Record', 'Held orders', 'Held transaction', (string) $id, actor: $actor);
    }

    private function resume(Request $r, User $actor): void
    {
        $d = $r->validate(['id' => ['required', 'integer']]);
        $shift = $this->shift($actor);
        $row = DB::table('held_orders')->where('id', $d['id'])->where('register_shift_id', $shift->id)->where('status', 'held')->first();
        if (! $row) {
            Posting::fail('Held order is no longer available.');
        }
        DB::table('held_orders')->where('id', $row->id)->update(['status' => 'resumed', 'updated_at' => now()]);
        Audit::record('Record', 'Held orders', 'Resumed transaction', (string) $row->id, actor: $actor);
    }

    private function requestReturn(Request $r, User $actor): void
    {
        $d = $r->validate(['saleId' => ['required', 'string'], 'reason' => ['required', 'string', 'max:1000'], 'items' => ['required', 'array', 'min:1', 'max:200'], 'items.*.sku' => ['required', 'string', 'distinct'], 'items.*.quantity' => ['required', 'integer', 'min:1', 'max:1000000000'], 'items.*.restock' => ['required', 'boolean']]);
        if ($this->replay($r, 'sales_returns')) {
            return;
        }
        $shift = $this->shift($actor);
        $sale = DB::table('sales')->where('reference', $d['saleId'])->where('branch_id', $shift->branch_id)->first();
        abort_unless($sale !== null, 404);
        if (Money::minor($sale->discount_total) !== 0 || Money::minor($sale->tax_total) !== 0) {
            Posting::fail('This historical sale requires a reconciled discount/tax allocation before returns.');
        }
        if (DB::table('sales_returns')->where('sale_id', $sale->id)->whereIn('status', ['pending_approval', 'approved'])->exists()) {
            Posting::fail('Resolve the outstanding return for this sale first.');
        }
        $id = DB::table('sales_returns')->insertGetId(['reference' => 'RET-'.Str::uuid(), 'sale_id' => $sale->id, 'branch_id' => $sale->branch_id, 'warehouse_id' => $sale->warehouse_id, 'requested_by' => $actor->id, 'requester_name_snapshot' => $actor->name, 'reason' => $d['reason'], 'status' => 'pending_approval', 'created_at' => now(), 'updated_at' => now(), ...$this->key($r)]);
        foreach ($d['items'] as $item) {
            $line = DB::table('sale_items')->where('sale_id', $sale->id)->where('sku_snapshot', $item['sku'])->first();
            if (! $line) {
                Posting::fail('Return item is not on the original sale.');
            }
            $reserved = (int) DB::table('sales_return_items')->join('sales_returns', 'sales_returns.id', '=', 'sales_return_items.sales_return_id')->where('sale_item_id', $line->id)->where('sales_returns.status', '!=', 'rejected')->sum('quantity');
            if ($reserved + (int) $item['quantity'] > $line->quantity) {
                Posting::fail('Return quantity exceeds the remaining original quantity.');
            }
            DB::table('sales_return_items')->insert(['sales_return_id' => $id, 'sale_id' => $sale->id, 'sale_item_id' => $line->id, 'quantity' => $item['quantity'], 'sellable' => $item['restock'], 'condition_remarks' => $d['reason']]);
        }
        Audit::record('Record', 'Returns', 'Requested return', (string) $id, [['field' => 'request', 'before' => null, 'after' => $d]], actor: $actor);
    }

    private function reviewReturn(Request $r, User $actor): void
    {
        $d = $r->validate(['id' => ['required', 'string'], 'approve' => ['required', 'boolean'], 'remarks' => ['nullable', 'string', 'max:1000']]);
        $row = DB::table('sales_returns')->where('reference', $d['id'])->lockForUpdate()->first();
        abort_unless($row !== null, 404);
        BranchAccess::requireBranchAccess($actor, $row->branch_id);
        if ($row->status !== 'pending_approval') {
            Posting::fail('Return is no longer pending.');
        }if (! $d['approve'] && empty(trim($d['remarks'] ?? ''))) {
            Posting::fail('Rejection requires remarks.');
        }
        DB::table('sales_returns')->where('id', $row->id)->update(['status' => $d['approve'] ? 'approved' : 'rejected', 'reviewed_by' => $actor->id, 'reviewed_at' => now(), 'review_remarks' => $d['remarks'] ?? null, 'updated_at' => now()]);
        Audit::record('Record', 'Returns', 'Reviewed return', $row->reference, [['field' => 'status', 'before' => $row->status, 'after' => $d['approve'] ? 'approved' : 'rejected']], $d['remarks'] ?? null, actor: $actor);
    }

    private function refund(Request $r, User $actor): void
    {
        $d = $r->validate(['id' => ['required', 'string'], 'reference' => ['nullable', 'string', 'max:100']]);
        if ($this->replay($r, 'refunds', 'idempotency_key')) {
            return;
        }
        $shift = $this->shift($actor);
        $return = DB::table('sales_returns')->where('reference', $d['id'])->where('branch_id', $shift->branch_id)->lockForUpdate()->first();
        abort_unless($return !== null, 404);
        if ($return->status !== 'approved') {
            Posting::fail('Return must be approved and not yet refunded.');
        }
        $payment = DB::table('sale_payments')->where('sale_id', $return->sale_id)->first();
        if (! $payment) {
            Posting::fail('Original payment is unavailable.');
        }
        $lines = DB::table('sales_return_items')->where('sales_return_id', $return->id)->get();
        $total = 0;
        foreach ($lines as $line) {
            $original = DB::table('sale_items')->where('id', $line->sale_item_id)->first();
            $total += Money::minor($original->unit_price) * (int) $line->quantity;
        }
        $external = $payment->method === 'cash' ? null : mb_strtoupper(trim($d['reference'] ?? ''));
        if ($total <= 0 || ($payment->method === 'cash' && $total > Money::expected($shift->id))) {
            Posting::fail('Insufficient drawer cash for this refund.');
        }
        if ($payment->method !== 'cash' && (! $external || strlen($external) < 3 || DB::table('refunds')->where('method', $payment->method)->where('external_reference', $external)->exists())) {
            Posting::fail('Enter a unique manual refund reference for the original payment method.');
        }
        $movement = Posting::movement($actor, $return->warehouse_id, 'REFUND', 'refund', 'Approved sellable return');
        $id = DB::table('refunds')->insertGetId(['reference' => 'REF-'.Str::uuid(), 'idempotency_key' => $r->input('requestKey'), 'request_hash' => $this->key($r)['request_hash'], 'sales_return_id' => $return->id, 'sale_id' => $return->sale_id, 'branch_id' => $return->branch_id, 'warehouse_id' => $return->warehouse_id, 'register_shift_id' => $shift->id, 'actor_id' => $actor->id, 'actor_name_snapshot' => $actor->name, 'sale_payment_id' => $payment->id, 'stock_movement_id' => $movement, 'method' => $payment->method, 'amount' => Money::decimal($total), 'external_reference' => $external, 'completed_at' => now()]);
        foreach ($lines as $line) {
            $original = DB::table('sale_items')->where('id', $line->sale_item_id)->first();
            $remaining = (int) $line->quantity;
            $allocations = DB::table('sale_item_allocations')->where('sale_item_id', $original->id)->orderBy('id')->get();
            $movementItem = null;
            if ($line->sellable) {
                Posting::assertBalanced($return->warehouse_id, $original->product_id);
                $product = DB::table('products')->where('id', $original->product_id)->first();
                $warehouse = DB::table('warehouses')->where('id', $return->warehouse_id)->first();
                if (Posting::quantity($return->warehouse_id, $original->product_id) + $line->quantity > 9007199254740991) {
                    Posting::fail('Inventory quantity exceeds the supported range.');
                }
                if (! $product->is_active || ! $warehouse->is_active) {
                    Posting::fail('Original product/location is inactive; request a non-sellable return instead.');
                }$movementItem = DB::table('stock_movement_items')->insertGetId(['stock_movement_id' => $movement, 'warehouse_id' => $return->warehouse_id, 'product_id' => $original->product_id, 'signed_quantity' => $line->quantity]);
            }
            foreach ($allocations as $allocation) {
                $used = (int) DB::table('refund_allocations')->where('sale_item_allocation_id', $allocation->id)->sum('quantity');
                $take = min($remaining, $allocation->quantity - $used);
                if ($take <= 0) {
                    continue;
                }
                DB::table('refund_allocations')->insert(['refund_id' => $id, 'sales_return_id' => $return->id, 'sales_return_item_id' => $line->id, 'sale_item_id' => $original->id, 'sale_item_allocation_id' => $allocation->id, 'quantity' => $take, 'amount' => Money::decimal(Money::minor($original->unit_price) * $take)]);
                if ($line->sellable) {
                    $batch = DB::table('inventory_batches')->where('id', $allocation->inventory_batch_id)->lockForUpdate()->first();
                    if (($product->tracks_batches && ! $batch->lot_number) || ($product->tracks_expiration && ! $batch->expiration_date)) {
                        Posting::fail('Original batch tracking details are incomplete.');
                    }if (($batch->expiration_date && $batch->expiration_date < now('Asia/Manila')->toDateString()) || $batch->remaining_qty + $take > $batch->received_qty) {
                        Posting::fail('Original batch cannot be restored as sellable stock.');
                    }DB::table('inventory_batches')->where('id', $batch->id)->increment('remaining_qty', $take);
                    DB::table('stock_movement_allocations')->insert(['stock_movement_item_id' => $movementItem, 'inventory_batch_id' => $batch->id, 'warehouse_id' => $return->warehouse_id, 'product_id' => $original->product_id, 'signed_quantity' => $take]);
                }
                $remaining -= $take;
                if ($remaining === 0) {
                    break;
                }
            }
            if ($remaining !== 0) {
                Posting::fail('Original allocation history is incomplete; refund requires reconciliation.');
            }
            if ($line->sellable && DB::table('inventory_balances')->where('warehouse_id', $return->warehouse_id)->where('product_id', $original->product_id)->increment('quantity_on_hand', $line->quantity, ['updated_at' => now()]) !== 1) {
                Posting::fail('Original inventory balance is missing.');
            }
        }
        DB::table('sales_returns')->where('id', $return->id)->update(['status' => 'completed', 'updated_at' => now()]);
        Audit::record('Record', 'Refunds', 'Completed approved refund', $return->reference, [['field' => 'amount', 'before' => null, 'after' => $total]], actor: $actor);
    }
}
