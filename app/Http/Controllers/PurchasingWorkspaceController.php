<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\InventoryPosting as Posting;
use App\Services\InventoryWorkspace;
use App\Services\PurchasingWorkspace;
use App\Services\WorkspaceCommands;
use App\Support\Audit;
use App\Support\WorkspaceAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

final class PurchasingWorkspaceController extends Controller
{
    public function index(Request $request): Response
    {
        $path = '/'.$request->path();

        return Inertia::render($path === '/suppliers' ? 'suppliers' : 'purchasing', [
            'mode' => match ($path) {
                '/purchase-requests' => 'requests','/purchase-orders' => 'orders',default => 'receiving'
            },
            'serverPurchasing' => PurchasingWorkspace::snapshot($request->user()), 'serverInventory' => InventoryWorkspace::snapshot($request->user()),
        ]);
    }

    public function command(Request $request, string $action): JsonResponse
    {
        [$role,$path] = match ($action) {
            'supplier' => ['Manager', '/suppliers'],'request' => ['Inventory Officer', '/purchase-requests'],
            'review' => ['Manager', '/purchase-requests'],'order','approve' => ['Manager', '/purchase-orders'],
            'receive' => ['Inventory Officer', '/receiving'],default => abort(404),
        };
        $actor = $request->user();
        abort_unless($actor && $actor->workspaceRole() === $role && in_array($path, WorkspaceAccess::routes()[$role] ?? [], true), 403);
        $request->validate(['requestKey' => ['required', 'uuid']]);

        return DB::transaction(function () use ($request, $actor, $role, $path, $action) {
            Posting::lock($actor, $role, $path);
            if (WorkspaceCommands::find($request, $actor) !== null) {
                return response()->json(PurchasingWorkspace::snapshot($actor));
            }
            match ($action) {
                'supplier' => $this->supplier($request, $actor), 'request' => $this->purchaseRequest($request, $actor),
                'review' => $this->review($request, $actor),'order' => $this->order($request, $actor),
                'approve' => $this->approve($request, $actor),'receive' => $this->receive($request, $actor),
            };

            WorkspaceCommands::record($request, $actor);

            return response()->json(PurchasingWorkspace::snapshot($actor));
        });
    }

    private function replay(Request $request, string $table): bool
    {
        $hash = hash('sha256', json_encode($request->except('requestKey'), JSON_THROW_ON_ERROR));
        $row = DB::table($table)->where('request_key', $request->string('requestKey')->toString())->first();
        if ($row && $row->request_hash !== $hash) {
            abort(response()->json(['message' => 'Request key already belongs to different committed contents.'], 409));
        }

        return $row !== null;
    }

    /** @return array{request_key:string,request_hash:string} */
    private function key(Request $request): array
    {
        return ['request_key' => $request->string('requestKey')->toString(), 'request_hash' => hash('sha256', json_encode($request->except('requestKey'), JSON_THROW_ON_ERROR))];
    }

    private function supplier(Request $request, User $actor): void
    {
        $data = $request->validate(['id' => ['nullable', 'string'], 'code' => ['required', 'string', 'max:80'], 'name' => ['required', 'string', 'max:180'], 'tin' => ['nullable', 'string', 'max:100'], 'contact' => ['nullable', 'string', 'max:180'], 'phone' => ['nullable', 'string', 'max:80'], 'email' => ['nullable', 'email', 'max:180'], 'terms' => ['nullable', 'string', 'max:180'], 'leadTime' => ['nullable', 'integer', 'min:0', 'max:3650'], 'address' => ['nullable', 'string', 'max:1000'], 'remarks' => ['nullable', 'string', 'max:2000'], 'status' => ['required', Rule::in(['Active', 'Inactive'])]]);
        if ($this->replay($request, 'suppliers')) {
            return;
        }
        $old = isset($data['id']) ? DB::table('suppliers')->where('id', $this->supplierId($data['id']))->lockForUpdate()->first() : null;
        if (isset($data['id']) && ! $old) {
            abort(404);
        }
        foreach (['code', 'name'] as $field) {
            if (DB::table('suppliers')->when($old, fn ($q) => $q->where('id', '!=', $old->id))->whereRaw('LOWER('.$field.') = LOWER(?)', [$data[$field]])->exists()) {
                Posting::fail('Supplier '.$field.' already exists.');
            }
        }
        if ($old && $data['status'] === 'Inactive' && DB::table('purchase_orders')->where('supplier_id', $old->id)->whereNotIn('status', ['Completed', 'completed'])->exists()) {
            Posting::fail('Complete outstanding supplier orders before deactivation.');
        }
        $values = ['code' => $data['code'], 'name' => $data['name'], 'tin' => $data['tin'] ?? null, 'contact_name' => $data['contact'] ?? null, 'phone' => $data['phone'] ?? null, 'email' => $data['email'] ?? null, 'payment_terms' => $data['terms'] ?? null, 'lead_time_days' => $data['leadTime'] ?? null, 'address' => $data['address'] ?? null, 'remarks' => $data['remarks'] ?? null, 'is_active' => $data['status'] === 'Active', 'updated_at' => now(), ...$this->key($request)];
        if ($old) {
            DB::table('suppliers')->where('id', $old->id)->update($values);
        } else {
            DB::table('suppliers')->insert([...$values, 'created_at' => now()]);
        }
        Audit::record('Record', 'Suppliers', $old ? 'Updated supplier' : 'Created supplier', $data['code'], [['field' => 'supplier', 'before' => $old, 'after' => $values]], actor: $actor);
    }

    private function supplierId(string $id): int
    {
        abort_unless(preg_match('/^SUP-([0-9]+)$/', $id, $matches) === 1, 422);

        return (int) $matches[1];
    }

    private function purchaseRequest(Request $request, User $actor): void
    {
        $data = $request->validate(['id' => ['nullable', 'string'], 'warehouse' => ['required', 'string'], 'reason' => ['required', 'string', 'max:2000'], 'lines' => ['required', 'array', 'min:1', 'max:200'], 'lines.*.sku' => ['required', 'string', 'distinct'], 'lines.*.qty' => ['required', 'integer', 'min:1', 'max:1000000000']]);
        if ($this->replay($request, 'purchase_requests')) {
            return;
        }
        $warehouse = Posting::warehouse($actor, $data['warehouse']);
        $old = isset($data['id']) ? DB::table('purchase_requests')->where('reference', $data['id'])->lockForUpdate()->first() : null;
        if (isset($data['id'])) {
            abort_unless($old !== null, 404);
            $this->scope($actor, $old->warehouse_id);
            if (! in_array($old->status, ['Returned', 'returned'], true)) {
                Posting::fail('Only returned requests may be revised.');
            }
        }
        $items = [];
        foreach ($data['lines'] as $line) {
            $product = Posting::product($line['sku']);
            $covered = DB::table('purchase_request_items')->join('purchase_requests', 'purchase_requests.id', '=', 'purchase_request_items.purchase_request_id')->where('purchase_requests.warehouse_id', $warehouse->id)->whereIn('purchase_requests.status', ['Pending approval', 'Approved', 'pending_approval', 'approved'])->where('product_id', $product->id)->when($old, fn ($q) => $q->where('purchase_requests.id', '!=', $old->id))->exists();
            $ordered = DB::table('purchase_order_items')->join('purchase_orders', 'purchase_orders.id', '=', 'purchase_order_items.purchase_order_id')->where('destination_warehouse_id', $warehouse->id)->where('product_id', $product->id)->whereNotIn('purchase_orders.status', ['Completed', 'completed'])->get(['purchase_order_items.id', 'ordered_qty']);
            foreach ($ordered as $orderLine) {
                if ($this->outstanding($orderLine->id, $orderLine->ordered_qty) > 0) {
                    $covered = true;
                }
            }
            if ($covered) {
                Posting::fail('This product is already covered by an outstanding request/order.');
            }
            $items[] = ['product_id' => $product->id, 'quantity' => $line['qty']];
        }
        $beforeLines = $old ? DB::table('purchase_request_items')->where('purchase_request_id', $old->id)->get() : null;
        $values = ['warehouse_id' => $warehouse->id, 'requested_by' => $old ? $old->requested_by : $actor->id, 'reason' => $data['reason'], 'status' => 'Pending approval', 'reviewed_by' => null, 'reviewed_at' => null, 'review_remarks' => null, 'updated_at' => now(), ...$this->key($request)];
        if ($old) {
            $id = $old->id;
            DB::table('purchase_requests')->where('id', $id)->update($values);
            DB::table('purchase_request_items')->where('purchase_request_id', $id)->delete();
        } else {
            $id = DB::table('purchase_requests')->insertGetId([...$values, 'reference' => 'PR-'.Str::uuid(), 'created_at' => now()]);
        }
        foreach ($items as $item) {
            DB::table('purchase_request_items')->insert([...$item, 'purchase_request_id' => $id]);
        }
        Audit::record('Record', 'Purchase requests', $old ? 'Resubmitted request' : 'Submitted request', (string) $id, [['field' => 'request', 'before' => ['header' => $old, 'lines' => $beforeLines], 'after' => ['reason' => $data['reason'], 'warehouse' => $data['warehouse'], 'lines' => $items]]], actor: $actor);
    }

    private function scope(User $actor, int $warehouse): \stdClass
    {
        $row = DB::table('warehouses')->where('id', $warehouse)->first();
        abort_unless($row !== null, 404);

        return Posting::warehouse($actor, $row->name);
    }

    private function review(Request $request, User $actor): void
    {
        $data = $request->validate(['id' => ['required', 'string'], 'decision' => ['required', Rule::in(['Approved', 'Returned', 'Rejected'])], 'remarks' => ['nullable', 'string', 'max:2000']]);
        $row = DB::table('purchase_requests')->where('reference', $data['id'])->lockForUpdate()->first();
        abort_unless($row !== null, 404);
        $this->scope($actor, $row->warehouse_id);
        if (! in_array($row->status, ['Pending approval', 'pending_approval'], true)) {
            Posting::fail('Request is no longer pending review.');
        }
        if ($data['decision'] !== 'Approved' && empty(trim($data['remarks'] ?? ''))) {
            Posting::fail('Review remarks are required.');
        }
        $history = json_decode($row->review_history ?? '[]', true);
        $history[] = ['decision' => $data['decision'], 'remarks' => $data['remarks'] ?? '', 'actor' => $actor->id, 'at' => now()->toIso8601String()];
        DB::table('purchase_requests')->where('id', $row->id)->update(['status' => $data['decision'], 'reviewed_by' => $actor->id, 'reviewed_at' => now(), 'review_remarks' => $data['remarks'] ?? null, 'review_history' => json_encode($history, JSON_THROW_ON_ERROR), 'updated_at' => now()]);
        Audit::record('Record', 'Purchase requests', 'Reviewed request', $row->reference, [['field' => 'status', 'before' => $row->status, 'after' => $data['decision']]], $data['remarks'] ?? null, actor: $actor);
    }

    private function order(Request $request, User $actor): void
    {
        $data = $request->validate(['pr' => ['required', 'string'], 'supplierId' => ['required', 'string'], 'lines' => ['required', 'array', 'min:1', 'max:200'], 'lines.*.sku' => ['required', 'string', 'distinct'], 'lines.*.qty' => ['required', 'integer', 'min:1', 'max:1000000000'], 'lines.*.cost' => ['required', 'decimal:0,4', 'gt:0', 'max:999999999']]);
        if ($this->replay($request, 'purchase_orders')) {
            return;
        }
        $pr = DB::table('purchase_requests')->where('reference', $data['pr'])->lockForUpdate()->first();
        abort_unless($pr !== null, 404);
        $this->scope($actor, $pr->warehouse_id);
        if (! in_array($pr->status, ['Approved', 'approved'], true) || DB::table('purchase_orders')->where('purchase_request_id', $pr->id)->exists()) {
            Posting::fail('Request must be approved and not already converted.');
        }
        $supplier = DB::table('suppliers')->where('id', $this->supplierId($data['supplierId']))->where('is_active', true)->lockForUpdate()->first();
        if (! $supplier) {
            Posting::fail('Select an active supplier.');
        }
        $lines = DB::table('purchase_request_items')->join('products', 'products.id', '=', 'purchase_request_items.product_id')->where('purchase_request_id', $pr->id)->get(['purchase_request_items.*', 'products.sku', 'products.is_active']);
        if (count($data['lines']) !== $lines->count()) {
            Posting::fail('Order must match approved request lines.');
        }
        $id = DB::table('purchase_orders')->insertGetId(['reference' => 'PO-'.Str::uuid(), 'purchase_request_id' => $pr->id, 'destination_warehouse_id' => $pr->warehouse_id, 'supplier_id' => $supplier->id, 'created_by' => $actor->id, 'approved_by' => $actor->id, 'approved_at' => now(), 'status' => 'Awaiting delivery', 'created_at' => now(), 'updated_at' => now(), ...$this->key($request)]);
        foreach ($data['lines'] as $line) {
            $approved = $lines->firstWhere('sku', $line['sku']);
            if (! $approved || ! $approved->is_active || (int) $approved->quantity !== (int) $line['qty']) {
                Posting::fail('Order quantities must match the approved request.');
            }DB::table('purchase_order_items')->insert(['purchase_order_id' => $id, 'product_id' => $approved->product_id, 'ordered_qty' => $approved->quantity, 'unit_cost' => $line['cost']]);
        }
        DB::table('purchase_requests')->where('id', $pr->id)->update(['status' => 'Converted to PO', 'updated_at' => now()]);
        Audit::record('Record', 'Purchase orders', 'Created and authorized order', (string) $id, [['field' => 'order', 'before' => null, 'after' => $data]], actor: $actor);
    }

    private function approve(Request $request, User $actor): void
    {
        $data = $request->validate(['id' => ['required', 'string']]);
        $order = DB::table('purchase_orders')->where('reference', $data['id'])->lockForUpdate()->first();
        abort_unless($order !== null, 404);
        $this->scope($actor, $order->destination_warehouse_id);
        $pr = DB::table('purchase_requests')->where('id', $order->purchase_request_id)->first();
        if (! $pr || ! in_array($pr->status, ['Approved', 'Converted to PO', 'approved', 'converted'], true)) {
            Posting::fail('Approve the purchase request before authorizing this order.');
        }
        $approvedLines = DB::table('purchase_request_items')->where('purchase_request_id', $pr->id)->get()->keyBy('product_id');
        $orderLines = DB::table('purchase_order_items')->where('purchase_order_id', $order->id)->get();
        if ($approvedLines->count() !== $orderLines->count() || $orderLines->isEmpty()) {
            Posting::fail('Order must match the approved request.');
        }
        foreach ($orderLines as $line) {
            if (! isset($approvedLines[$line->product_id]) || (int) $approvedLines[$line->product_id]->quantity !== (int) $line->ordered_qty || $line->unit_cost <= 0) {
                Posting::fail('Order quantities and positive acquisition costs must match the approved request.');
            }
        }
        if ($order->approved_at !== null) {
            Posting::fail('Order already authorized.');
        }
        if (! DB::table('suppliers')->where('id', $order->supplier_id)->where('is_active', true)->exists()) {
            Posting::fail('Supplier is inactive.');
        }
        DB::table('purchase_orders')->where('id', $order->id)->update(['approved_at' => now(), 'approved_by' => $actor->id, 'status' => 'Awaiting delivery', 'updated_at' => now()]);
        Audit::record('Record', 'Purchase orders', 'Authorized order', $order->reference, [['field' => 'approved', 'before' => false, 'after' => true]], actor: $actor);
    }

    private function outstanding(int $line, int $ordered): int
    {
        return $ordered - (int) DB::table('goods_receipt_items')->where('purchase_order_item_id', $line)->sum('received_qty');
    }

    private function receive(Request $request, User $actor): void
    {
        $data = $request->validate(['po' => ['required', 'string'], 'date' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.now('Asia/Manila')->toDateString()], 'reference' => ['required', 'string', 'max:180'], 'remarks' => ['nullable', 'string', 'max:2000'], 'lines' => ['required', 'array', 'min:1', 'max:200'], 'lines.*.sku' => ['required', 'string', 'distinct'], 'lines.*.delivered' => ['required', 'integer', 'min:1', 'max:1000000000'], 'lines.*.rejected' => ['required', 'integer', 'min:0', 'max:1000000000'], 'lines.*.batch' => ['nullable', 'string', 'max:100'], 'lines.*.expiry' => ['nullable', 'date_format:Y-m-d']]);
        if ($this->replay($request, 'goods_receipts')) {
            return;
        }
        $order = DB::table('purchase_orders')->where('reference', $data['po'])->lockForUpdate()->first();
        abort_unless($order !== null, 404);
        $warehouse = $this->scope($actor, $order->destination_warehouse_id);
        if (! $order->approved_at || $order->status === 'Completed') {
            Posting::fail('Select an authorized order with outstanding quantities.');
        }
        if ($data['date'] < ($order->created_at ? Carbon::parse($order->created_at)->timezone('Asia/Manila')->toDateString() : '')) {
            Posting::fail('Receiving date cannot precede the order date.');
        }
        $reference = mb_strtoupper(trim($data['reference']));
        if (DB::table('goods_receipts')->where('supplier_id', $order->supplier_id)->whereRaw('UPPER(delivery_reference) = ?', [$reference])->exists()) {
            Posting::fail('Delivery reference already used for this supplier.');
        }
        $receipt = DB::table('goods_receipts')->insertGetId(['reference' => 'RCV-'.Str::uuid(), 'purchase_order_id' => $order->id, 'supplier_id' => $order->supplier_id, 'received_by' => $actor->id, 'delivery_reference' => $reference, 'remarks' => $data['remarks'] ?? null, 'received_at' => $data['date'].' 12:00:00+00', ...$this->key($request)]);
        $movement = Posting::movement($actor, $warehouse->id, 'RECEIPT-'.$receipt, 'Receiving', $reference);
        $orderLines = DB::table('purchase_order_items')->where('purchase_order_id', $order->id)->get()->keyBy('product_id');
        foreach ($data['lines'] as $line) {
            $product = Posting::product($line['sku']);
            $ordered = $orderLines[$product->id] ?? null;
            if (! $ordered || $line['delivered'] > $this->outstanding($ordered->id, $ordered->ordered_qty) || $line['rejected'] > $line['delivered']) {
                Posting::fail('Delivered quantities exceed the outstanding balance or rejection is invalid.');
            }
            if ($line['rejected'] > 0 && empty(trim($data['remarks'] ?? ''))) {
                Posting::fail('Describe rejected delivery quantities.');
            }
            $accepted = (int) $line['delivered'] - (int) $line['rejected'];
            if ($accepted > 0 && (($product->tracks_batches && empty($line['batch'])) || ($product->tracks_expiration && (empty($line['expiry']) || $line['expiry'] < $data['date'])))) {
                Posting::fail('Accepted tracked products require valid lot and expiration details.');
            }
            $item = DB::table('goods_receipt_items')->insertGetId(['goods_receipt_id' => $receipt, 'purchase_order_item_id' => $ordered->id, 'purchase_order_id' => $order->id, 'delivered_qty' => $line['delivered'], 'rejected_qty' => $line['rejected'], 'received_qty' => $accepted, 'unit_cost' => $ordered->unit_cost, 'lot_number' => $line['batch'] ?? null, 'expiration_date' => $line['expiry'] ?? null, 'rejection_reason' => $line['rejected'] > 0 ? $data['remarks'] : null]);
            $allocations = Posting::post($movement, $warehouse->id, $product, $accepted, ['lot_number' => $line['batch'] ?? null, 'expiration_date' => $line['expiry'] ?? null, 'unit_cost' => $ordered->unit_cost, 'received_at' => $data['date'].' 12:00:00+00']);
            foreach ($allocations as $allocation) {
                DB::table('inventory_batches')->where('id', $allocation['batch'])->update(['goods_receipt_item_id' => $item]);
            }
        }
        $complete = $orderLines->every(fn ($line) => $this->outstanding($line->id, $line->ordered_qty) === 0);
        DB::table('purchase_orders')->where('id', $order->id)->update(['status' => $complete ? 'Completed' : 'Partially received', 'updated_at' => now()]);
        Audit::record('Record', 'Receiving', 'Posted supplier delivery', (string) $receipt, [['field' => 'receipt', 'before' => null, 'after' => $data]], actor: $actor);
    }
}
