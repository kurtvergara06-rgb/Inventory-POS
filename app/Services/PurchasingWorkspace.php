<?php

namespace App\Services;

use App\Models\User;
use App\Support\WorkspaceAccess;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

final class PurchasingWorkspace
{
    /** @return array<string,mixed> */
    public static function snapshot(User $actor): array
    {
        $branches = $actor->assignedBranches()->where('branches.is_active', true)->pluck('branches.id');
        $warehouseNames = DB::table('warehouses')->whereIn('branch_id', $branches)->pluck('name', 'id');
        $requests = DB::table('purchase_requests')->whereIn('warehouse_id', $warehouseNames->keys())->orderBy('id')->get();
        $orders = DB::table('purchase_orders')->whereIn('destination_warehouse_id', $warehouseNames->keys())->orderBy('id')->get();
        $receipts = DB::table('goods_receipts')->whereIn('purchase_order_id', $orders->pluck('id'))->orderBy('id')->get();
        $products = DB::table('products')->pluck('sku', 'id');
        $requestLines = DB::table('purchase_request_items')->whereIn('purchase_request_id', $requests->pluck('id'))->get()->groupBy('purchase_request_id');
        $orderLines = DB::table('purchase_order_items')->whereIn('purchase_order_id', $orders->pluck('id'))->get()->groupBy('purchase_order_id');
        $receiptLines = DB::table('goods_receipt_items')->whereIn('goods_receipt_id', $receipts->pluck('id'))->get()->groupBy('goods_receipt_id');
        $suppliers = DB::table('suppliers')->orderBy('name')->get();
        $supplierNames = $suppliers->pluck('name', 'id');
        $orderRefs = $orders->pluck('reference', 'id');
        $requestRefs = $requests->pluck('reference', 'id');
        $orderProducts = DB::table('purchase_order_items')->whereIn('purchase_order_id', $orders->pluck('id'))->pluck('product_id', 'id');
        $private = $actor->workspaceRole() === 'Manager' && in_array('/suppliers', WorkspaceAccess::routes()['Manager'] ?? [], true);

        return [
            'requests' => $requests->map(fn ($r) => ['id' => $r->reference, 'warehouse' => $warehouseNames[$r->warehouse_id], 'date' => $r->created_at ? Carbon::parse($r->created_at)->timezone('Asia/Manila')->toDateString() : '', 'reason' => $r->reason, 'status' => match ($r->status) {
                'pending_approval' => 'Pending approval','approved' => 'Approved','returned' => 'Returned','rejected' => 'Rejected',default => $r->status
            }, 'review' => $r->review_remarks ?? '', 'reviewHistory' => json_decode($r->review_history ?? '[]', true), 'lines' => ($requestLines[$r->id] ?? collect())->map(fn ($l) => ['sku' => $products[$l->product_id], 'qty' => $l->quantity])->values()])->values(),
            'orders' => $orders->map(fn ($o) => ['id' => $o->reference, 'pr' => $requestRefs[$o->purchase_request_id], 'supplier' => $supplierNames[$o->supplier_id], 'supplierId' => 'SUP-'.$o->supplier_id, 'warehouse' => $warehouseNames[$o->destination_warehouse_id], 'date' => $o->created_at ? Carbon::parse($o->created_at)->timezone('Asia/Manila')->toDateString() : '', 'approved' => $o->approved_at !== null, 'lines' => ($orderLines[$o->id] ?? collect())->map(fn ($l) => ['sku' => $products[$l->product_id], 'qty' => $l->ordered_qty, 'cost' => (float) $l->unit_cost])->values()])->values(),
            'receipts' => $receipts->map(fn ($r) => ['id' => $r->reference, 'po' => $orderRefs[$r->purchase_order_id], 'date' => Carbon::parse($r->received_at)->timezone('Asia/Manila')->toDateString(), 'reference' => $r->delivery_reference, 'remarks' => $r->remarks ?? '', 'lines' => ($receiptLines[$r->id] ?? collect())->map(fn ($l) => ['sku' => $products[$orderProducts[$l->purchase_order_item_id]], 'delivered' => $l->delivered_qty, 'rejected' => $l->rejected_qty, 'batch' => $l->lot_number ?? '', 'expiry' => $l->expiration_date ?? ''])->values()])->values(),
            'supplierRecords' => $suppliers->map(fn ($s) => ['id' => 'SUP-'.$s->id, 'code' => $s->code, 'name' => $s->name, 'status' => $s->is_active ? 'Active' : 'Inactive', 'tin' => $private ? ($s->tin ?? '') : '', 'address' => $private ? ($s->address ?? '') : '', 'contact' => $private ? ($s->contact_name ?? '') : '', 'phone' => $private ? ($s->phone ?? '') : '', 'email' => $private ? ($s->email ?? '') : '', 'terms' => $private ? ($s->payment_terms ?? '') : '', 'leadTime' => $private ? (string) ($s->lead_time_days ?? '') : '', 'remarks' => $private ? ($s->remarks ?? '') : ''])->values(),
        ];
    }
}
