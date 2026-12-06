<?php

namespace App\Services;

use App\Models\User;
use App\Support\BranchAccess;
use App\Support\WorkspaceAccess;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use stdClass;

final class InventoryPosting
{
    public static function fail(string $message): never
    {
        throw ValidationException::withMessages(['inventory' => $message]);
    }

    public static function lock(?User $actor = null, ?string $role = null, ?string $path = null): void
    {
        // A shared transaction lock also protects initially absent balance rows.
        DB::select('SELECT pg_advisory_xact_lock(?, ?)', [73421, 20]);
        if ($actor) {
            $fresh = User::query()->whereKey($actor->id)->lockForUpdate()->firstOrFail();
            $actor->setRawAttributes($fresh->getAttributes(), true);
            $actor->unsetRelations();
            abort_unless($actor->suspended_at === null && $actor->registration_rejected_at === null && $actor->hasVerifiedEmail()
                && $actor->workspaceRole() === $role && in_array($path, WorkspaceAccess::routes()[$role] ?? [], true), 403);
        }
    }

    public static function warehouse(User $actor, string $name): stdClass
    {
        $warehouse = DB::table('warehouses')->where('name', $name)->lockForUpdate()->first();
        if (! $warehouse) {
            self::fail('Warehouse no longer exists.');
        }
        BranchAccess::requireBranchAccess($actor, $warehouse->branch_id);
        if (! $warehouse->is_active || ! DB::table('branches')->where('id', $warehouse->branch_id)->where('is_active', true)->lockForUpdate()->first()) {
            self::fail('Select an active warehouse and branch.');
        }

        return $warehouse;
    }

    public static function product(string $sku): stdClass
    {
        $product = DB::table('products')->where('sku', $sku)->lockForUpdate()->first();
        if (! $product || ! $product->is_active) {
            self::fail('Select an active product: '.$sku);
        }

        return $product;
    }

    public static function quantity(int $warehouse, int $product): int
    {
        return (int) (DB::table('inventory_balances')->where('warehouse_id', $warehouse)->where('product_id', $product)->value('quantity_on_hand') ?? 0);
    }

    public static function assertBalanced(int $warehouse, int $product): void
    {
        $batchQuantity = (int) DB::table('inventory_batches')->where('warehouse_id', $warehouse)->where('product_id', $product)->sum('remaining_qty');
        if ($batchQuantity !== self::quantity($warehouse, $product)) {
            self::fail('Batch quantities do not match the recorded balance. Reconcile existing inventory first.');
        }
    }

    public static function version(int $warehouse, int $product): int
    {
        return (int) DB::table('stock_movement_items')->where('warehouse_id', $warehouse)->where('product_id', $product)->max('id');
    }

    /**
     * @param  array<string, mixed>|null  $incoming
     * @return list<array{batch: int, quantity: int}>
     */
    public static function post(int $movement, int $warehouse, stdClass $product, int $signed, ?array $incoming = null): array
    {
        if ($signed === 0) {
            return [];
        }
        self::assertBalanced($warehouse, $product->id);
        $current = self::quantity($warehouse, $product->id);
        if ($current + $signed > 9007199254740991) {
            self::fail('Inventory quantity exceeds the supported range.');
        }
        if ($current + $signed < 0) {
            self::fail('Insufficient stock for '.$product->sku.'.');
        }
        $item = DB::table('stock_movement_items')->insertGetId(['stock_movement_id' => $movement, 'warehouse_id' => $warehouse, 'product_id' => $product->id, 'signed_quantity' => $signed]);
        $allocations = [];
        if ($signed > 0) {
            $sources = $incoming['sources'] ?? [['quantity' => $signed, ...($incoming ?? [])]];
            if (array_sum(array_column($sources, 'quantity')) !== $signed) {
                self::fail('Transfer allocations do not match dispatched quantity.');
            }
            foreach ($sources as $source) {
                if (($product->tracks_batches && empty($source['lot_number'])) || ($product->tracks_expiration && empty($source['expiration_date']))) {
                    self::fail('Batch identity and expiration details are required for this product.');
                }
                $batch = DB::table('inventory_batches')->insertGetId([
                    'warehouse_id' => $warehouse, 'product_id' => $product->id,
                    'received_qty' => $source['quantity'], 'remaining_qty' => $source['quantity'],
                    'lot_number' => $source['lot_number'] ?? null, 'expiration_date' => $source['expiration_date'] ?? null,
                    'goods_receipt_item_id' => $source['goods_receipt_item_id'] ?? null, 'source_batch_id' => $source['source_batch_id'] ?? null, 'unit_cost' => $source['unit_cost'] ?? null,
                    'received_at' => $source['received_at'] ?? now(),
                ]);
                $allocations[] = ['batch' => $batch, 'quantity' => $source['quantity']];
            }
        } else {
            $remaining = -$signed;
            // FIFO is explicit; expired stock can be withdrawn for disposal, never silently discarded.
            $batches = DB::table('inventory_batches')->where('warehouse_id', $warehouse)->where('product_id', $product->id)->where('remaining_qty', '>', 0)->orderBy('received_at')->orderBy('id')->lockForUpdate()->get();
            foreach ($batches as $batch) {
                $take = min($remaining, $batch->remaining_qty);
                DB::table('inventory_batches')->where('id', $batch->id)->decrement('remaining_qty', $take);
                $allocations[] = ['batch' => $batch->id, 'quantity' => -$take];
                $remaining -= $take;
                if ($remaining === 0) {
                    break;
                }
            }
            if ($remaining !== 0) {
                self::fail('Batch quantities do not match the recorded balance. Reconcile existing inventory first.');
            }
        }
        foreach ($allocations as $allocation) {
            DB::table('stock_movement_allocations')->insert(['stock_movement_item_id' => $item, 'inventory_batch_id' => $allocation['batch'], 'warehouse_id' => $warehouse, 'product_id' => $product->id, 'signed_quantity' => $allocation['quantity']]);
        }
        DB::table('inventory_balances')->updateOrInsert(['warehouse_id' => $warehouse, 'product_id' => $product->id], ['quantity_on_hand' => $current + $signed, 'updated_at' => now()]);

        return $allocations;
    }

    public static function movement(User $actor, int $warehouse, string $reference, string $type, string $reason, ?int $transfer = null, ?int $count = null): int
    {
        return DB::table('stock_movements')->insertGetId(['warehouse_id' => $warehouse, 'reference' => $reference.'-'.Str::uuid(), 'type' => $type, 'status' => 'posted', 'created_by' => $actor->id, 'approved_by' => $actor->workspaceRole() === 'Manager' ? $actor->id : null, 'posted_at' => now(), 'reason' => $reason, 'stock_transfer_id' => $transfer, 'stock_count_id' => $count, 'created_at' => now(), 'updated_at' => now()]);
    }
}
