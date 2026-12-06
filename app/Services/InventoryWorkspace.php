<?php

namespace App\Services;

use App\Models\User;
use App\Support\WorkspaceAccess;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

final class InventoryWorkspace
{
    /** @return array<string, mixed> */
    public static function snapshot(User $user): array
    {
        $paths = WorkspaceAccess::routes()[$user->workspaceRole() ?? ''] ?? [];
        $branchIds = $user->workspaceRole() === 'Administrator' ? DB::table('branches')->where('is_active', true)->pluck('id') : $user->assignedBranches()->where('branches.is_active', true)->pluck('branches.id');
        $branches = DB::table('branches')->whereIn('id', $branchIds)->get()->map(fn ($b) => ['id' => $b->id, 'name' => $b->name, 'code' => $b->code, 'status' => $b->is_active ? 'Active' : 'Inactive']);
        $warehouses = DB::table('warehouses')->whereIn('branch_id', $branchIds)->orderBy('name')->get();
        $warehouseIds = $warehouses->pluck('id');
        $balances = DB::table('inventory_balances')->whereIn('warehouse_id', $warehouseIds)->get();
        $quantities = [];
        foreach ($balances as $balance) {
            $quantities[$balance->warehouse_id.':'.$balance->product_id] = (int) $balance->quantity_on_hand;
        }
        $prices = DB::table('product_prices')->get()->keyBy('product_id');
        $barcodes = DB::table('product_barcodes')->orderByDesc('id')->pluck('barcode', 'product_id');
        $categories = DB::table('product_categories')->pluck('name', 'id');
        $brands = DB::table('brands')->pluck('name', 'id');
        $units = DB::table('units_of_measure')->pluck('name', 'id');
        $history = $user->workspaceRole() === 'Manager' && in_array('/products', $paths, true) ? DB::table('product_price_histories')->orderByDesc('changed_at')->get()->groupBy('product_id') : collect();
        $catalog = DB::table('products')->orderBy('name')->get()->map(function ($product) use ($balances, $prices, $barcodes, $categories, $brands, $units, $history) {
            $price = $prices[$product->id] ?? null;

            return [
                'id' => $product->id, 'sku' => $product->sku, 'name' => $product->name,
                'category' => $categories[$product->category_id], 'brand' => $brands[$product->brand_id] ?? '', 'unit' => $units[$product->unit_id],
                'barcode' => $barcodes[$product->id] ?? '',
                'description' => $product->description ?? '', 'active' => $product->is_active,
                'batchTracking' => $product->tracks_batches, 'expirationTracking' => $product->tracks_expiration,
                'reorderLevel' => $product->reorder_level, 'price' => $price?->retail_price === null ? 0 : (float) $price->retail_price,
                ...($price?->wholesale_price !== null ? ['wholesalePrice' => (float) $price->wholesale_price, 'wholesaleMinimum' => $price->wholesale_min_qty] : []), 'warehouse' => 'All assigned warehouses',
                'stock' => $balances->where('product_id', $product->id)->sum('quantity_on_hand'),
                'photo' => $product->image_path ? Storage::disk('public')->url($product->image_path) : null,
                'pricingHistory' => ($history[$product->id] ?? collect())->map(function ($row) {
                    $before = json_decode($row->old_prices ?? '{}', true);
                    $after = json_decode($row->new_prices, true);

                    return ['at' => Carbon::parse($row->changed_at)->toIso8601String(), 'reason' => $row->reason, 'previousRetail' => (float) ($before['retail_price'] ?? 0), 'retail' => (float) ($after['retail_price'] ?? 0), 'previousWholesale' => isset($before['wholesale_price']) ? (float) $before['wholesale_price'] : null, 'wholesale' => isset($after['wholesale_price']) ? (float) $after['wholesale_price'] : null, 'previousMinimum' => $before['wholesale_min_qty'] ?? null, 'minimum' => $after['wholesale_min_qty'] ?? null];
                })->values()->all(),
            ];
        });
        $byProduct = $catalog->keyBy('id');
        $warehouseCatalog = $warehouses->flatMap(fn ($warehouse) => $catalog->map(fn ($product) => [...$product, 'warehouseConfigured' => $balances->contains(fn ($balance) => $balance->warehouse_id === $warehouse->id && $balance->product_id === $product['id']), 'warehouse' => $warehouse->name, 'stock' => $quantities[$warehouse->id.':'.$product['id']] ?? 0]));
        $events = DB::table('stock_movement_items')->join('stock_movements', 'stock_movements.id', '=', 'stock_movement_items.stock_movement_id')->join('products', 'products.id', '=', 'stock_movement_items.product_id')->join('warehouses', 'warehouses.id', '=', 'stock_movement_items.warehouse_id')->whereIn('stock_movement_items.warehouse_id', $warehouseIds)->orderBy('stock_movement_items.id')->get(['stock_movement_items.id', 'products.sku', 'warehouses.name as warehouse', 'stock_movement_items.signed_quantity as quantity', 'stock_movements.reference', 'stock_movements.type as kind', 'stock_movements.posted_at as at'])->filter(fn ($event) => $event->at !== null)->map(function ($event) {
            $event->at = Carbon::parse($event->at)->toIso8601String();
            $event->kind = match ($event->kind) {
                'sale' => 'POS sale','refund' => 'POS return','transfer_out' => 'Transfer dispatch','transfer_in' => 'Transfer receipt','count' => 'Stock Count',default => $event->kind
            };

            return $event;
        })->values();
        $movements = in_array('/stock-movements', $paths, true) ? DB::table('stock_movements')->whereIn('warehouse_id', $warehouseIds)->whereNotNull('workspace_data')->get()->map(fn ($r) => [...json_decode($r->workspace_data, true), 'id' => 'M-'.$r->id, 'status' => $r->status]) : collect();
        if (in_array('/stock-movements', $paths, true)) {
            $movements = $movements->concat(DB::table('stock_transfers')->whereIn('source_warehouse_id', $warehouseIds)->whereIn('destination_warehouse_id', $warehouseIds)->whereNotNull('workspace_data')->get()->map(fn ($r) => [...json_decode($r->workspace_data, true), 'id' => 'T-'.$r->id, 'status' => $r->status]));
        }
        if (in_array('/stock-movements', $paths, true)) {
            $posted = DB::table('stock_movements')->whereIn('warehouse_id', $warehouseIds)->whereNull('workspace_data')->whereNotNull('posted_at')->whereIn('type', ['Receiving', 'sale', 'refund'])->get();
            $movements = $movements->concat($posted->map(function ($row) use ($warehouses) {
                $lines = DB::table('stock_movement_items')->join('products', 'products.id', '=', 'stock_movement_items.product_id')->where('stock_movement_id', $row->id)->get(['products.sku', 'signed_quantity']);

                return ['id' => 'M-'.$row->id, 'connected' => true, 'type' => $row->type === 'sale' ? 'Stock Out' : 'Stock In', 'date' => Carbon::parse($row->posted_at)->timezone('Asia/Manila')->toDateString(), 'warehouse' => $warehouses->firstWhere('id', $row->warehouse_id)->name, 'destination' => '', 'status' => 'Completed', 'reason' => $row->reason ?? '', 'reference' => $row->reference, 'lines' => $lines->map(fn ($line) => ['sku' => $line->sku, 'quantity' => abs((int) $line->signed_quantity)])->values()->all()];
            })->filter(fn ($row) => count($row['lines']) > 0));
        }
        $counts = in_array('/stock-count', $paths, true) ? DB::table('stock_counts')->whereIn('warehouse_id', $warehouseIds)->whereNotNull('workspace_data')->get()->map(fn ($r) => [...json_decode($r->workspace_data, true), 'id' => (string) $r->id, 'status' => match ($r->status) {
            'pending' => 'Pending approval','completed' => 'Completed','rejected' => 'Rejected',default => $r->status
        }]) : collect();
        $batches = in_array('/batches', $paths, true) ? DB::table('inventory_batches')->whereIn('warehouse_id', $warehouseIds)->get()->map(fn ($b) => ['id' => $b->lot_number ?? 'BATCH-'.$b->id, 'sku' => $byProduct[$b->product_id]['sku'], 'received' => Carbon::parse($b->received_at)->toIso8601String(), 'expires' => $b->expiration_date, 'quantity' => $b->remaining_qty, 'product' => [...$byProduct[$b->product_id], 'warehouse' => $warehouses->firstWhere('id', $b->warehouse_id)->name]]) : collect();

        return [
            'catalog' => $catalog->values(), 'warehouseCatalog' => $warehouseCatalog->values(),
            'attributes' => ['category' => $categories->values(), 'brand' => $brands->values(), 'unit' => $units->values()],
            'branches' => $branches->values(),
            'warehouses' => $warehouses->map(fn ($w) => ['id' => $w->id, 'name' => $w->name, 'branchId' => $w->branch_id, 'type' => $w->type, 'address' => $w->address ?? '', 'status' => $w->is_active ? 'Active' : 'Inactive', 'remarks' => $w->remarks ?? '']),
            'movements' => $movements->values(), 'counts' => $counts->values(), 'batches' => $batches->values(),
            'events' => in_array('/stock-movements', $paths, true) ? $events : [], 'versions' => DB::table('stock_movement_items')->whereIn('warehouse_id', $warehouseIds)->selectRaw('warehouse_id, product_id, MAX(id) as version')->groupBy('warehouse_id', 'product_id')->get()->mapWithKeys(fn ($row) => [$row->warehouse_id.':'.$row->product_id => (int) $row->version]),
        ];
    }
}
