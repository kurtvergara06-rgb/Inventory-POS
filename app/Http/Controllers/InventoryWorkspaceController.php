<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\InventoryPosting as Posting;
use App\Services\InventoryWorkspace;
use App\Services\WorkspaceCommands;
use App\Support\Audit;
use App\Support\BranchAccess;
use App\Support\WorkspaceAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

final class InventoryWorkspaceController extends Controller
{
    public function index(Request $request): Response
    {
        $path = '/'.$request->path();
        $component = match (true) {
            str_starts_with($path, '/stock-movements') => 'stock-movements',
            $path === '/inventory-reports' => 'reports',
            default => ltrim($path, '/'),
        };

        return Inertia::render($component, ['path' => $path, 'serverInventory' => InventoryWorkspace::snapshot($request->user())]);
    }

    private function authorizeWrite(Request $request, string $path, string $role): User
    {
        $user = $request->user();
        abort_unless($user && $user->workspaceRole() === $role && in_array($path, WorkspaceAccess::routes()[$role] ?? [], true), 403);

        return $user;
    }

    private function saved(Request $request, User $actor): JsonResponse
    {
        WorkspaceCommands::record($request, $actor);

        return response()->json(InventoryWorkspace::snapshot($actor));
    }

    public function attribute(Request $request): JsonResponse
    {
        $actor = $this->authorizeWrite($request, '/products', 'Inventory Officer');
        $data = $request->validate(['kind' => ['required', Rule::in(['category', 'brand', 'unit'])], 'name' => ['required', 'string', 'max:80', Rule::notIn(['All categories', 'All brands', 'All units', 'Unbranded'])], 'previous' => ['nullable', 'string', 'max:80']]);

        return DB::transaction(function () use ($data, $actor, $request) {
            Posting::lock($actor, 'Inventory Officer', '/products');
            if (WorkspaceCommands::find($request, $actor) !== null) {
                return response()->json(InventoryWorkspace::snapshot($actor));
            }
            if (in_array(strtolower(trim($data['name'])), ['all categories', 'all brands', 'all units', 'unbranded'], true)) {
                Posting::fail('This attribute name is reserved.');
            }
            $table = ['category' => 'product_categories', 'brand' => 'brands', 'unit' => 'units_of_measure'][$data['kind']];
            $old = isset($data['previous']) ? DB::table($table)->where('name', $data['previous'])->first() : null;
            if (isset($data['previous']) && ! $old) {
                Posting::fail('Attribute no longer exists.');
            }
            if (DB::table($table)->when($old, fn ($q) => $q->where('id', '!=', $old->id))->whereRaw('LOWER(name) = LOWER(?)', [$data['name']])->exists()) {
                Posting::fail('Attribute name already exists.');
            }
            $values = ['name' => $data['name'], 'updated_at' => now()];
            if ($old) {
                DB::table($table)->where('id', $old->id)->update($values);
            } else {
                DB::table($table)->insert([...$values, ...($data['kind'] === 'unit' ? ['code' => 'U-'.Str::uuid()] : []), 'created_at' => now()]);
            }
            Audit::record('Record', 'Catalog settings', $old ? 'Renamed attribute' : 'Created attribute', $data['kind'], [['field' => 'name', 'before' => $old?->name, 'after' => $data['name']]], actor: $actor);

            return $this->saved($request, $actor);
        });
    }

    public function deleteAttribute(Request $request): JsonResponse
    {
        $actor = $this->authorizeWrite($request, '/products', 'Inventory Officer');
        $data = $request->validate(['kind' => ['required', Rule::in(['category', 'brand', 'unit'])], 'name' => ['required', 'string', 'max:80']]);

        return DB::transaction(function () use ($actor, $data, $request) {
            Posting::lock($actor, 'Inventory Officer', '/products');
            if (WorkspaceCommands::find($request, $actor) !== null) {
                return response()->json(InventoryWorkspace::snapshot($actor));
            }
            [$table,$column] = ['category' => ['product_categories', 'category_id'], 'brand' => ['brands', 'brand_id'], 'unit' => ['units_of_measure', 'unit_id']][$data['kind']];
            $row = DB::table($table)->where('name', $data['name'])->first();
            abort_unless($row !== null, 404);
            if (DB::table('products')->where($column, $row->id)->exists()) {
                Posting::fail('This attribute is used by a product. Rename it instead.');
            }
            DB::table($table)->where('id', $row->id)->delete();
            Audit::record('Record', 'Catalog settings', 'Removed unused attribute', $data['kind'], [['field' => 'name', 'before' => $row->name, 'after' => null]], actor: $actor);

            return $this->saved($request, $actor);
        });
    }

    public function product(Request $request, ?int $id = null): JsonResponse
    {
        $actor = $this->authorizeWrite($request, '/products', 'Inventory Officer');
        $data = $request->validate([
            'sku' => ['required', 'string', 'max:80'], 'name' => ['required', 'string', 'max:255'],
            'category' => ['required', 'string'], 'brand' => ['nullable', 'string'], 'unit' => ['required', 'string'],
            'barcode' => ['nullable', 'string', 'max:120'], 'description' => ['nullable', 'string', 'max:3000'],
            'active' => ['required', 'boolean'], 'batchTracking' => ['required', 'boolean'], 'expirationTracking' => ['required', 'boolean'],
            'reorderLevel' => ['required', 'integer', 'min:0', 'max:1000000000'], 'photo' => ['nullable', 'string', 'max:3000000'],
        ]);
        $newPath = null;
        try {
            return DB::transaction(function () use ($data, $actor, $id, &$newPath, $request) {
                Posting::lock($actor, 'Inventory Officer', '/products');
                if (WorkspaceCommands::find($request, $actor) !== null) {
                    return response()->json(InventoryWorkspace::snapshot($actor));
                }
                $old = $id ? DB::table('products')->where('id', $id)->lockForUpdate()->first() : null;
                abort_if($id && ! $old, 404);
                if ($old && $old->sku !== $data['sku']) {
                    Posting::fail('Existing SKU cannot be changed.');
                }
                if (DB::table('products')->when($id, fn ($q) => $q->where('id', '!=', $id))->whereRaw('LOWER(sku) = LOWER(?)', [$data['sku']])->exists()) {
                    Posting::fail('SKU already exists.');
                }
                if (! empty($data['barcode']) && (DB::table('product_barcodes')->when($id, fn ($q) => $q->where('product_id', '!=', $id))->where('barcode', $data['barcode'])->exists() || DB::table('products')->when($id, fn ($q) => $q->where('id', '!=', $id))->where('sku', $data['barcode'])->exists())) {
                    Posting::fail('Barcode already identifies another product.');
                }
                if (DB::table('product_barcodes')->when($id, fn ($q) => $q->where('product_id', '!=', $id))->where('barcode', $data['sku'])->exists()) {
                    Posting::fail('SKU already identifies another barcode.');
                }
                $values = ['sku' => $data['sku'], 'name' => $data['name'], 'description' => $data['description'] ?? null, 'is_active' => $data['active'], 'tracks_batches' => $data['batchTracking'] || $data['expirationTracking'], 'tracks_expiration' => $data['expirationTracking'], 'reorder_level' => $data['reorderLevel'], 'updated_at' => now()];
                foreach (['category' => ['product_categories', 'category_id'], 'brand' => ['brands', 'brand_id'], 'unit' => ['units_of_measure', 'unit_id']] as $key => [$table, $column]) {
                    $attribute = empty($data[$key]) ? null : DB::table($table)->where('name', $data[$key])->first();
                    if (! $attribute && $key !== 'brand') {
                        Posting::fail('Select an existing '.$key.'.');
                    }
                    if (! empty($data[$key]) && ! $attribute) {
                        Posting::fail('Selected brand no longer exists.');
                    }
                    $values[$column] = $attribute?->id;
                }
                if ($old && (($values['tracks_batches'] && DB::table('inventory_batches')->where('product_id', $id)->where('remaining_qty', '>', 0)->whereNull('lot_number')->exists()) || ($values['tracks_expiration'] && DB::table('inventory_batches')->where('product_id', $id)->where('remaining_qty', '>', 0)->whereNull('expiration_date')->exists()))) {
                    Posting::fail('Reconcile existing batch details before enabling product tracking.');
                }
                if ($old && ($old->tracks_batches !== $values['tracks_batches'] || $old->tracks_expiration !== $values['tracks_expiration']) && DB::table('stock_transfer_items')->join('stock_transfers', 'stock_transfers.id', '=', 'stock_transfer_items.stock_transfer_id')->where('stock_transfer_items.product_id', $id)->where('stock_transfers.status', 'In transit')->exists()) {
                    Posting::fail('Receive outstanding transfers before changing product tracking.');
                }
                if ($old && ! $values['is_active'] && (
                    DB::table('purchase_request_items')->join('purchase_requests', 'purchase_requests.id', '=', 'purchase_request_items.purchase_request_id')->where('purchase_request_items.product_id', $id)->whereIn('purchase_requests.status', ['Pending approval', 'Approved', 'Returned', 'pending_approval', 'approved', 'returned'])->exists()
                    || DB::table('purchase_order_items')->join('purchase_orders', 'purchase_orders.id', '=', 'purchase_order_items.purchase_order_id')->where('purchase_order_items.product_id', $id)->whereNotIn('purchase_orders.status', ['Completed', 'completed'])->exists() ||
                    DB::table('inventory_balances')->where('product_id', $id)->where('quantity_on_hand', '>', 0)->exists()
                    || DB::table('stock_movements')->whereIn('status', ['Pending approval', 'Returned'])->whereJsonContains('workspace_data->lines', [['sku' => $old->sku]])->exists()
                    || DB::table('stock_count_items')->join('stock_counts', 'stock_counts.id', '=', 'stock_count_items.stock_count_id')->where('stock_count_items.product_id', $id)->where('stock_counts.status', 'pending')->exists()
                    || DB::table('stock_transfer_items')->join('stock_transfers', 'stock_transfers.id', '=', 'stock_transfer_items.stock_transfer_id')->where('stock_transfer_items.product_id', $id)->where('stock_transfers.status', 'In transit')->exists()
                )) {
                    Posting::fail('Resolve stock and pending inventory documents before deactivating this product.');
                }
                $photo = $data['photo'] ?? null;
                if ($photo && str_starts_with($photo, 'data:')) {
                    if (! preg_match('#^data:image/(png|jpeg|webp);base64,(.+)$#s', $photo, $matches)) {
                        Posting::fail('Use a PNG, JPEG or WebP product image.');
                    }
                    $bytes = base64_decode($matches[2], true);
                    $image = $bytes === false ? false : @getimagesizefromstring($bytes);
                    if (! $image || strlen($bytes) > 2097152 || ! in_array($image['mime'], ['image/png', 'image/jpeg', 'image/webp'], true) || $image[0] > 6000 || $image[1] > 6000) {
                        Posting::fail('Invalid product image or image exceeds supported dimensions.');
                    }
                    $extension = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'][$image['mime']];
                    $newPath = 'products/'.Str::uuid().'.'.$extension;
                    if (! Storage::disk('public')->put($newPath, $bytes)) {
                        Posting::fail('Unable to store product image.');
                    }
                    $values['image_path'] = $newPath;
                } elseif ($photo !== null && (! $old?->image_path || $photo !== Storage::disk('public')->url($old->image_path))) {
                    Posting::fail('Invalid product image reference.');
                } else {
                    $values['image_path'] = $photo === null ? null : $old->image_path;
                }
                if ($old) {
                    DB::table('products')->where('id', $id)->update($values);
                } else {
                    $id = DB::table('products')->insertGetId([...$values, 'created_at' => now()]);
                }
                // A product can retain additional scanner aliases; edit only its primary barcode.
                $primary = DB::table('product_barcodes')->where('product_id', $id)->orderBy('id')->first();
                if (! empty($data['barcode']) && DB::table('product_barcodes')->where('barcode', $data['barcode'])->when($primary, fn ($query) => $query->where('id', '!=', $primary->id))->exists()) {
                    Posting::fail('Barcode already exists.');
                }
                if ($primary && empty($data['barcode'])) {
                    DB::table('product_barcodes')->where('id', $primary->id)->delete();
                } elseif ($primary) {
                    DB::table('product_barcodes')->where('id', $primary->id)->update(['barcode' => $data['barcode'], 'updated_at' => now()]);
                } elseif (! empty($data['barcode'])) {
                    DB::table('product_barcodes')->insert(['product_id' => $id, 'barcode' => $data['barcode'], 'created_at' => now(), 'updated_at' => now()]);
                }
                $changes = [];
                foreach ($values as $field => $value) {
                    $changes[] = ['field' => $field, 'before' => $old?->{$field}, 'after' => $value];
                }
                Audit::record('Record', 'Products', $old ? 'Updated product' : 'Created product', $data['sku'], $changes, actor: $actor);

                return $this->saved($request, $actor);
            });
        } catch (\Throwable $error) {
            if ($newPath) {
                Storage::disk('public')->delete($newPath);
            }
            throw $error;
        }
    }

    public function price(Request $request, int $id): JsonResponse
    {
        $actor = $this->authorizeWrite($request, '/products', 'Manager');
        $data = $request->validate(['price' => ['required', 'decimal:0,2', 'gt:0', 'max:9999999999'], 'wholesalePrice' => ['nullable', 'decimal:0,2', 'gt:0', 'max:9999999999'], 'wholesaleMinimum' => ['nullable', 'integer', 'min:1', 'max:1000000000'], 'reason' => ['required', 'string', 'max:1000']]);

        return DB::transaction(function () use ($data, $id, $actor, $request) {
            Posting::lock($actor, 'Manager', '/products');
            if (WorkspaceCommands::find($request, $actor) !== null) {
                return response()->json(InventoryWorkspace::snapshot($actor));
            }
            abort_unless(DB::table('products')->where('id', $id)->exists(), 404);
            if ((! empty($data['wholesalePrice'])) !== (! empty($data['wholesaleMinimum']))) {
                Posting::fail('Wholesale price and minimum quantity must be configured together.');
            }
            $before = DB::table('product_prices')->where('product_id', $id)->first();
            $values = ['retail_price' => $data['price'], 'wholesale_price' => $data['wholesalePrice'] ?? null, 'wholesale_min_qty' => $data['wholesaleMinimum'] ?? null];
            DB::table('product_prices')->updateOrInsert(['product_id' => $id], [...$values, 'updated_at' => now()]);
            DB::table('product_price_histories')->insert(['product_id' => $id, 'changed_by' => $actor->id, 'old_prices' => json_encode($before ? collect((array) $before)->only(array_keys($values)) : null), 'new_prices' => json_encode($values), 'reason' => $data['reason'], 'changed_at' => now()]);
            Audit::record('Record', 'Pricing', 'Changed product prices', (string) $id, [['field' => 'prices', 'before' => $before, 'after' => $values]], $data['reason'], actor: $actor);

            return $this->saved($request, $actor);
        });
    }

    public function warehouse(Request $request, ?int $id = null): JsonResponse
    {
        $actor = $this->authorizeWrite($request, '/warehouses', 'Inventory Officer');
        $data = $request->validate(['name' => ['required', 'string', 'max:100'], 'branchId' => ['required', 'integer'], 'type' => ['required', Rule::in(['Main warehouse', 'Stockroom', 'Distribution center', 'Other'])], 'address' => ['required', 'string', 'max:500'], 'status' => ['required', Rule::in(['Active', 'Inactive'])], 'remarks' => ['nullable', 'string', 'max:1000']]);

        return DB::transaction(function () use ($data, $actor, $id, $request) {
            Posting::lock($actor, 'Inventory Officer', '/warehouses');
            if (WorkspaceCommands::find($request, $actor) !== null) {
                return response()->json(InventoryWorkspace::snapshot($actor));
            }
            BranchAccess::requireBranchAccess($actor, $data['branchId']);
            $before = $id ? DB::table('warehouses')->where('id', $id)->lockForUpdate()->first() : null;
            abort_if($id && ! $before, 404);
            if ($before) {
                BranchAccess::requireBranchAccess($actor, $before->branch_id);
                if ((int) $data['branchId'] !== (int) $before->branch_id) {
                    Posting::fail('Create a new warehouse rather than moving an existing location between branches.');
                }
                if ($before->name !== $data['name'] && DB::table('stock_movements')->where('warehouse_id', $id)->exists()) {
                    Posting::fail('Warehouse names with recorded movements are locked.');
                }
                if ($data['status'] === 'Inactive' && (DB::table('purchase_requests')->where('warehouse_id', $id)->whereIn('status', ['Pending approval', 'Approved', 'Returned', 'pending_approval', 'approved', 'returned'])->exists() || DB::table('purchase_orders')->where('destination_warehouse_id', $id)->whereNotIn('status', ['Completed', 'completed'])->exists() || DB::table('inventory_balances')->where('warehouse_id', $id)->where('quantity_on_hand', '>', 0)->exists() || DB::table('pos_registers')->where('selling_warehouse_id', $id)->where('is_active', true)->exists() || DB::table('stock_transfers')->where(fn ($q) => $q->where('source_warehouse_id', $id)->orWhere('destination_warehouse_id', $id))->where('status', 'In transit')->exists() || DB::table('stock_counts')->where('warehouse_id', $id)->where('status', 'pending')->exists() || DB::table('stock_movements')->where('warehouse_id', $id)->whereIn('status', ['Pending approval', 'Returned'])->exists())) {
                    Posting::fail('Resolve stock, active registers, transfers and pending counts before deactivating this warehouse.');
                }
            }
            if (DB::table('warehouses')->when($id, fn ($q) => $q->where('id', '!=', $id))->whereRaw('LOWER(name) = LOWER(?)', [$data['name']])->exists()) {
                Posting::fail('Warehouse name already exists.');
            }
            $values = ['name' => $data['name'], 'branch_id' => $data['branchId'], 'type' => $data['type'], 'address' => $data['address'], 'is_active' => $data['status'] === 'Active', 'remarks' => $data['remarks'] ?? null, 'updated_at' => now()];
            if ($before) {
                DB::table('warehouses')->where('id', $id)->update($values);
            } else {
                $id = DB::table('warehouses')->insertGetId([...$values, 'code' => 'WH-'.Str::uuid(), 'created_at' => now()]);
            }
            Audit::record('Record', 'Warehouses', $before ? 'Updated warehouse' : 'Created warehouse', (string) $id, [['field' => 'configuration', 'before' => $before, 'after' => $values]], actor: $actor);

            return $this->saved($request, $actor);
        });
    }

    public function movement(Request $request, ?string $document = null): JsonResponse
    {
        $actor = $this->authorizeWrite($request, '/stock-movements', 'Inventory Officer');
        $data = $request->validate([
            'requestKey' => ['required', 'uuid'], 'type' => ['required', Rule::in(['Stock In', 'Stock Out', 'Stock Transfer', 'Stock Adjustment'])],
            'date' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.now('Asia/Manila')->toDateString()], 'warehouse' => ['required', 'string'], 'destination' => ['nullable', 'string'],
            'reason' => ['required', 'string', 'max:1000'], 'reference' => ['required', 'string', 'max:120'],
            'purpose' => ['nullable', Rule::in(['Internal use', 'Damaged stock', 'Expired stock', 'Other withdrawal'])],
            'lines' => ['required', 'array', 'min:1', 'max:200'], 'lines.*.sku' => ['required', 'string', 'distinct'],
            'lines.*.quantity' => ['required', 'integer', 'min:0', 'max:1000000000'], 'lines.*.previous' => ['nullable', 'integer', 'min:0'],
            'lines.*.lot' => ['nullable', 'string', 'max:100'], 'lines.*.expiry' => ['nullable', 'date_format:Y-m-d'], 'versions' => ['present', 'array'],
        ]);

        return DB::transaction(function () use ($data, $actor, $document, $request) {
            Posting::lock($actor, 'Inventory Officer', '/stock-movements');
            if (WorkspaceCommands::find($request, $actor) !== null) {
                return response()->json(InventoryWorkspace::snapshot($actor));
            }
            $hash = hash('sha256', json_encode(Arr::except($data, ['requestKey']), JSON_THROW_ON_ERROR));
            $transfer = $data['type'] === 'Stock Transfer';
            $table = $transfer ? 'stock_transfers' : 'stock_movements';
            $replay = DB::table($table)->where('request_key', $data['requestKey'])->first();
            if ($replay) {
                if ($replay->request_hash !== $hash || ($replay->created_by !== $actor->id)) {
                    abort(response()->json(['message' => 'Request key already belongs to different committed contents.'], 409));
                }

                return $this->saved($request, $actor);
            }
            $warehouse = Posting::warehouse($actor, $data['warehouse']);
            $destination = $transfer ? Posting::warehouse($actor, $data['destination'] ?? '') : null;
            if ($destination && $destination->id === $warehouse->id) {
                Posting::fail('Transfer locations must differ.');
            }
            $old = null;
            $oldData = [];
            if ($document) {
                [$prefix,$id] = explode('-', $document, 2);
                abort_unless($prefix === 'M' && ! $transfer, 422);
                $old = DB::table($table)->where('id', $id)->lockForUpdate()->first();
                abort_unless($old !== null, 404);
                Posting::warehouse($actor, json_decode($old->workspace_data, true)['warehouse']);
                if ($old->status !== 'Returned') {
                    Posting::fail('Only returned movements can be revised.');
                } $oldData = json_decode($old->workspace_data, true);
            }
            if (DB::table($table)->when($old, fn ($q) => $q->where('id', '!=', $old->id))->where('reference', $data['reference'])->exists()) {
                Posting::fail('Reference already exists.');
            }
            $lines = [];
            foreach ($data['lines'] as $line) {
                $product = Posting::product($line['sku']);
                if ($data['type'] !== 'Stock Adjustment' && $line['quantity'] < 1) {
                    Posting::fail('Movement quantities must be positive.');
                }
                if ($data['type'] === 'Stock Adjustment' && (! isset($line['previous']) || Posting::quantity($warehouse->id, $product->id) !== $line['previous'])) {
                    Posting::fail('Adjustment is stale. Refresh the warehouse stock.');
                }
                $version = (int) ($data['versions'][$warehouse->id.':'.$product->id] ?? 0);
                if (Posting::version($warehouse->id, $product->id) !== $version) {
                    Posting::fail('Stock changed while this form was open. Refresh before saving.');
                }
                if ($data['type'] === 'Stock In' && $product->tracks_batches && empty($line['lot'])) {
                    Posting::fail('Enter a lot number for '.$product->sku.'.');
                }
                if ($data['type'] === 'Stock In' && $product->tracks_expiration && empty($line['expiry'])) {
                    Posting::fail('Enter an expiration date for '.$product->sku.'.');
                }
                if ($data['type'] === 'Stock Adjustment' && ($product->tracks_batches || $product->tracks_expiration) && $line['quantity'] > ($line['previous'] ?? 0)) {
                    Posting::fail('Use a batch-specific Stock In for positive adjustments to expiration-tracked products.');
                }
                $lines[] = [...$line, 'version' => $version];
            }
            $approval = $old || in_array($data['type'], ['Stock In', 'Stock Adjustment'], true) || ($data['type'] === 'Stock Out' && ($data['purpose'] ?? '') !== 'Internal use');
            $status = $approval ? 'Pending approval' : ($transfer ? 'In transit' : 'Completed');
            $view = [...Arr::except($data, ['requestKey', 'versions']), 'lines' => $lines, 'connected' => true, 'status' => $status, 'reviewHistory' => $oldData['reviewHistory'] ?? []];
            if ($transfer) {
                $id = DB::table($table)->insertGetId(['source_warehouse_id' => $warehouse->id, 'destination_warehouse_id' => $destination->id, 'reference' => $data['reference'], 'status' => $status, 'created_by' => $actor->id, 'dispatched_by' => $actor->id, 'dispatched_at' => now(), 'workspace_data' => json_encode($view), 'request_key' => $data['requestKey'], 'request_hash' => $hash, 'created_at' => now(), 'updated_at' => now()]);
                foreach ($lines as $line) {
                    DB::table('stock_transfer_items')->insert(['stock_transfer_id' => $id, 'product_id' => Posting::product($line['sku'])->id, 'quantity' => $line['quantity']]);
                }
                $movement = Posting::movement($actor, $warehouse->id, 'TRANSFER-OUT-'.$id, 'transfer_out', $data['reason'], $id);
                foreach ($lines as $line) {
                    Posting::post($movement, $warehouse->id, Posting::product($line['sku']), -(int) $line['quantity']);
                }
            } else {
                $values = ['warehouse_id' => $warehouse->id, 'reference' => $data['reference'], 'type' => $data['type'], 'status' => $status, 'created_by' => $actor->id, 'workspace_data' => json_encode($view), 'reason' => $data['reason'], 'request_key' => $data['requestKey'], 'request_hash' => $hash, 'updated_at' => now()];
                if ($old) {
                    $id = $old->id;
                    DB::table($table)->where('id', $id)->update($values);
                } else {
                    $id = DB::table($table)->insertGetId([...$values, 'created_at' => now()]);
                }
                if (! $approval) {
                    $this->postManual($actor, $id, $warehouse->id, $view);
                }
            }
            Audit::record('Record', 'Stock movements', $old ? 'Resubmitted movement' : 'Created movement', ($transfer ? 'T-' : 'M-').$id, [['field' => 'document', 'before' => $oldData ?: null, 'after' => $view]], actor: $actor);

            return $this->saved($request, $actor);
        });
    }

    /** @param array<string, mixed> $view */
    private function postManual(User $actor, int $id, int $warehouse, array $view): void
    {
        $validated = Validator::make($view, [
            'type' => ['required', Rule::in(['Stock In', 'Stock Out', 'Stock Adjustment'])],
            'lines' => ['required', 'array', 'min:1', 'max:200'], 'lines.*.sku' => ['required', 'string', 'distinct'],
            'lines.*.quantity' => ['required', 'integer', 'min:0', 'max:1000000000'],
            'lines.*.previous' => ['nullable', 'integer', 'min:0'], 'lines.*.version' => ['required', 'integer', 'min:0'],
            'lines.*.lot' => ['nullable', 'string', 'max:100'], 'lines.*.expiry' => ['nullable', 'date_format:Y-m-d'],
        ])->validate();
        foreach ($validated['lines'] as $line) {
            $line['quantity'] = (int) $line['quantity'];
            $product = Posting::product($line['sku']);
            $current = Posting::quantity($warehouse, $product->id);
            if ($view['type'] === 'Stock Adjustment' && (! isset($line['previous']) || $current !== (int) $line['previous'] || Posting::version($warehouse, $product->id) !== (int) $line['version'])) {
                Posting::fail('Stock changed since this adjustment. Return it for revision.');
            }
            $quantity = match ($view['type']) {
                'Stock Adjustment' => $line['quantity'] - $current,'Stock Out' => -(int) $line['quantity'],default => $line['quantity']
            };
            Posting::post($id, $warehouse, $product, $quantity, ['lot_number' => $line['lot'] ?? null, 'expiration_date' => $line['expiry'] ?? null]);
        }
        DB::table('stock_movements')->where('id', $id)->update(['status' => 'Completed', 'posted_at' => now(), 'approved_by' => $actor->workspaceRole() === 'Manager' ? $actor->id : null]);
    }

    public function reviewMovement(Request $request, string $document): JsonResponse
    {
        $actor = $this->authorizeWrite($request, '/stock-movements', 'Manager');
        $data = $request->validate(['decision' => ['required', Rule::in(['Approved', 'Returned', 'Rejected'])], 'remarks' => ['nullable', 'string', 'max:1000']]);

        return DB::transaction(function () use ($document, $actor, $data, $request) {
            Posting::lock($actor, 'Manager', '/stock-movements');
            if (WorkspaceCommands::find($request, $actor) !== null) {
                return response()->json(InventoryWorkspace::snapshot($actor));
            }
            abort_unless(preg_match('/^M-([0-9]+)$/', $document, $match) === 1, 404);
            $row = DB::table('stock_movements')->where('id', $match[1])->lockForUpdate()->first();
            abort_unless($row && $row->workspace_data, 404);
            if ($row->status !== 'Pending approval') {
                Posting::fail('Movement is no longer pending approval.');
            }
            $view = json_decode($row->workspace_data, true);
            $warehouse = Posting::warehouse($actor, $view['warehouse']);
            if ($data['decision'] !== 'Approved' && empty(trim($data['remarks'] ?? ''))) {
                Posting::fail('Review remarks are required.');
            }
            if ($data['decision'] === 'Approved') {
                $this->postManual($actor, $row->id, $warehouse->id, $view);
            }
            $view['reviewRemarks'] = $data['remarks'] ?? '';
            $view['reviewedAt'] = now()->toIso8601String();
            $view['reviewedBy'] = 'Manager';
            $view['reviewHistory'][] = ['decision' => $data['decision'], 'remarks' => $data['remarks'] ?? '', 'at' => $view['reviewedAt']];
            $status = $data['decision'] === 'Approved' ? 'Completed' : $data['decision'];
            DB::table('stock_movements')->where('id', $row->id)->update(['status' => $status, 'workspace_data' => json_encode($view), 'updated_at' => now()]);
            Audit::record('Record', 'Stock movements', 'Reviewed movement', $document, [['field' => 'status', 'before' => $row->status, 'after' => $status]], $data['remarks'] ?? null, actor: $actor);

            return $this->saved($request, $actor);
        });
    }

    public function receiveTransfer(Request $request, string $document): JsonResponse
    {
        $actor = $this->authorizeWrite($request, '/stock-movements', 'Inventory Officer');
        $data = $request->validate(['reference' => ['required', 'string', 'max:120'], 'acknowledged' => ['required', 'accepted']]);

        return DB::transaction(function () use ($document, $actor, $data, $request) {
            Posting::lock($actor, 'Inventory Officer', '/stock-movements');
            if (WorkspaceCommands::find($request, $actor) !== null) {
                return response()->json(InventoryWorkspace::snapshot($actor));
            }
            abort_unless(preg_match('/^T-([0-9]+)$/', $document, $match) === 1, 404);
            $row = DB::table('stock_transfers')->where('id', $match[1])->lockForUpdate()->first();
            abort_unless($row && $row->workspace_data, 404);
            if ($row->status !== 'In transit') {
                Posting::fail('Transfer is no longer in transit.');
            }
            $view = json_decode($row->workspace_data, true);
            Posting::warehouse($actor, $view['warehouse']);
            $warehouse = Posting::warehouse($actor, $view['destination']);
            $movement = Posting::movement($actor, $warehouse->id, 'TRANSFER-IN-'.$row->id, 'transfer_in', $data['reference'], $row->id);
            $sourceMovement = DB::table('stock_movements')->where('stock_transfer_id', $row->id)->where('type', 'transfer_out')->value('id');
            foreach (DB::table('stock_transfer_items')->where('stock_transfer_id', $row->id)->get() as $line) {
                $product = DB::table('products')->where('id', $line->product_id)->first();
                $sources = DB::table('stock_movement_allocations')->join('stock_movement_items', 'stock_movement_items.id', '=', 'stock_movement_allocations.stock_movement_item_id')->join('inventory_batches', 'inventory_batches.id', '=', 'stock_movement_allocations.inventory_batch_id')->where('stock_movement_items.stock_movement_id', $sourceMovement)->where('stock_movement_items.product_id', $product->id)->get(['inventory_batches.*', 'stock_movement_allocations.signed_quantity']);
                Posting::post($movement, $warehouse->id, $product, $line->quantity, ['sources' => $sources->map(fn ($batch) => ['quantity' => -$batch->signed_quantity, 'lot_number' => $batch->lot_number, 'expiration_date' => $batch->expiration_date, 'source_batch_id' => $batch->id, 'unit_cost' => $batch->unit_cost, 'received_at' => $batch->received_at])->all()]);
            }
            $view['receivedAt'] = now()->toIso8601String();
            $view['receivedBy'] = 'Inventory Officer';
            $view['receiptReference'] = $data['reference'];
            DB::table('stock_transfers')->where('id', $row->id)->update(['status' => 'Completed', 'received_by' => $actor->id, 'received_at' => now(), 'workspace_data' => json_encode($view), 'updated_at' => now()]);
            Audit::record('Record', 'Stock transfers', 'Received transfer', $document, [['field' => 'status', 'before' => 'In transit', 'after' => 'Completed']], $data['reference'], actor: $actor);

            return $this->saved($request, $actor);
        });
    }

    public function count(Request $request): JsonResponse
    {
        $actor = $this->authorizeWrite($request, '/stock-count', 'Inventory Officer');
        $data = $request->validate(['requestKey' => ['required', 'uuid'], 'warehouse' => ['required', 'string'], 'reason' => ['required', 'string', 'max:1000'], 'lines' => ['required', 'array', 'min:1', 'max:200'], 'lines.*.sku' => ['required', 'string', 'distinct'], 'lines.*.counted' => ['required', 'integer', 'min:0', 'max:1000000000'], 'lines.*.expected' => ['required', 'integer', 'min:0'], 'versions' => ['present', 'array']]);

        return DB::transaction(function () use ($data, $actor, $request) {
            Posting::lock($actor, 'Inventory Officer', '/stock-count');
            if (WorkspaceCommands::find($request, $actor) !== null) {
                return response()->json(InventoryWorkspace::snapshot($actor));
            }
            $hash = hash('sha256', json_encode(Arr::except($data, ['requestKey']), JSON_THROW_ON_ERROR));
            $replay = DB::table('stock_counts')->where('request_key', $data['requestKey'])->first();
            if ($replay) {
                if ($replay->request_hash !== $hash || $replay->counted_by !== $actor->id) {
                    abort(response()->json(['message' => 'Request key already belongs to different committed contents.'], 409));
                }

                return $this->saved($request, $actor);
            }
            $warehouse = Posting::warehouse($actor, $data['warehouse']);
            if (DB::table('stock_counts')->where('warehouse_id', $warehouse->id)->where('status', 'pending')->exists()) {
                Posting::fail('Resolve the existing pending count first.');
            }
            $view = ['warehouse' => $data['warehouse'], 'reason' => $data['reason'], 'createdAt' => now()->toIso8601String(), 'lines' => []];
            $id = DB::table('stock_counts')->insertGetId(['warehouse_id' => $warehouse->id, 'reference' => 'CNT-'.Str::uuid(), 'status' => 'pending', 'counted_by' => $actor->id, 'submitted_at' => now(), 'request_key' => $data['requestKey'], 'request_hash' => $hash, 'created_at' => now(), 'updated_at' => now()]);
            foreach ($data['lines'] as $line) {
                $product = Posting::product($line['sku']);
                $version = Posting::version($warehouse->id, $product->id);
                if (Posting::quantity($warehouse->id, $product->id) !== $line['expected'] || $version !== (int) ($data['versions'][$warehouse->id.':'.$product->id] ?? 0)) {
                    Posting::fail('Inventory changed while counting. Refresh and recount.');
                }
                if (($product->tracks_batches || $product->tracks_expiration) && $line['counted'] > $line['expected']) {
                    Posting::fail('Use a batch-specific Stock In to add expiration-tracked stock.');
                }
                DB::table('stock_count_items')->insert(['stock_count_id' => $id, 'product_id' => $product->id, 'expected_qty' => $line['expected'], 'actual_qty' => $line['counted'], 'reason' => $data['reason'], 'movement_version' => $version]);
                $view['lines'][] = [...$line, 'name' => $product->name];
            }
            DB::table('stock_counts')->where('id', $id)->update(['workspace_data' => json_encode($view)]);
            Audit::record('Record', 'Stock counts', 'Submitted stock count', (string) $id, [['field' => 'count', 'before' => null, 'after' => $view]], actor: $actor);

            return $this->saved($request, $actor);
        });
    }

    public function reviewCount(Request $request, int $id): JsonResponse
    {
        $actor = $this->authorizeWrite($request, '/stock-count', 'Manager');
        $data = $request->validate(['approve' => ['required', 'boolean'], 'remarks' => ['nullable', 'string', 'max:1000']]);

        return DB::transaction(function () use ($id, $actor, $data, $request) {
            Posting::lock($actor, 'Manager', '/stock-count');
            if (WorkspaceCommands::find($request, $actor) !== null) {
                return response()->json(InventoryWorkspace::snapshot($actor));
            }
            $row = DB::table('stock_counts')->where('id', $id)->lockForUpdate()->first();
            abort_unless($row && $row->workspace_data, 404);
            if ($row->status !== 'pending') {
                Posting::fail('Count is no longer pending.');
            }
            $view = json_decode($row->workspace_data, true);
            $warehouse = Posting::warehouse($actor, $view['warehouse']);
            if (! $data['approve'] && empty(trim($data['remarks'] ?? ''))) {
                Posting::fail('Rejection requires remarks.');
            }
            if ($data['approve']) {
                $movement = Posting::movement($actor, $warehouse->id, 'COUNT-'.$id, 'count', $view['reason'], count: $id);
                foreach (DB::table('stock_count_items')->where('stock_count_id', $id)->get() as $line) {
                    if (Posting::quantity($warehouse->id, $line->product_id) !== $line->expected_qty || Posting::version($warehouse->id, $line->product_id) !== $line->movement_version) {
                        Posting::fail('Stock changed after this count. Reject it and recount.');
                    }
                    $product = Posting::product(DB::table('products')->where('id', $line->product_id)->value('sku'));
                    Posting::post($movement, $warehouse->id, $product, $line->actual_qty - $line->expected_qty);
                }
            }
            $view['reviewedAt'] = now()->toIso8601String();
            $view['reviewedBy'] = $actor->name;
            $view['reviewRemarks'] = $data['remarks'] ?? '';
            $status = $data['approve'] ? 'completed' : 'rejected';
            DB::table('stock_counts')->where('id', $id)->update(['status' => $status, 'reviewed_by' => $actor->id, 'reviewed_at' => now(), 'review_remarks' => $view['reviewRemarks'], 'workspace_data' => json_encode($view), 'updated_at' => now()]);
            Audit::record('Record', 'Stock counts', 'Reviewed count', (string) $id, [['field' => 'status', 'before' => 'pending', 'after' => $status]], $view['reviewRemarks'], actor: $actor);

            return $this->saved($request, $actor);
        });
    }
}
