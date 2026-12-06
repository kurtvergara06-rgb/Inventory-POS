<?php

namespace App\Services;

use App\Models\User;
use App\Support\WorkspaceAccess;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

final class CommerceWorkspace
{
    private static function date(?string $value): ?string
    {
        return $value === null ? null : Carbon::parse($value)->toIso8601String();
    }

    public static function method(string $method): string
    {
        return match ($method) {
            'gcash' => 'GCash','maya' => 'Maya',default => ucfirst($method)
        };
    }

    /** @return array<string,mixed> */
    public static function sale(\stdClass $s): array
    {
        $shift = DB::table('register_shifts')->where('id', $s->register_shift_id)->first();
        $cashier = $s->cashier_name_snapshot ?? DB::table('users')->where('id', $s->cashier_id)->value('name');
        $payment = DB::table('sale_payments')->where('sale_id', $s->id)->first();
        $customer = $s->customer_id ? DB::table('customers')->where('id', $s->customer_id)->value('code') : null;

        return ['id' => $s->reference, 'customerId' => $customer, 'customerType' => $s->customer_type_snapshot, 'sessionId' => $s->register_shift_id, 'cashierId' => $s->cashier_id, 'registerId' => $shift->register_id, 'registerCode' => $shift->register_code_snapshot, 'branchId' => $s->branch_id, 'date' => self::date($s->completed_at), 'cashier' => $cashier, 'branch' => $shift->branch_name_snapshot, 'customer' => $s->customer_name_snapshot ?? 'Walk-in customer', 'method' => $payment ? self::method($payment->method) : 'Unavailable', 'pricing' => ucfirst($s->pricing_mode), 'status' => 'Completed', 'source' => CommerceMoney::minor($s->discount_total) === 0 && CommerceMoney::minor($s->tax_total) === 0 ? 'checkout' : 'legacy', 'totalCents' => CommerceMoney::minor($s->grand_total), 'subtotalCents' => CommerceMoney::minor($s->subtotal), 'discountCents' => CommerceMoney::minor($s->discount_total), 'receivedCents' => $payment?->cash_tendered !== null ? CommerceMoney::minor($payment->cash_tendered) : null, 'changeCents' => $payment?->change_given !== null ? CommerceMoney::minor($payment->change_given) : null, 'paymentReference' => $payment?->normalized_external_reference, 'paymentVerifiedAt' => $payment && $payment->method !== 'cash' ? self::date($payment->paid_at) : null, 'lines' => DB::table('sale_items')->where('sale_id', $s->id)->get()->map(fn ($l) => ['sku' => $l->sku_snapshot, 'name' => $l->name_snapshot, 'quantity' => $l->quantity, 'unitCents' => CommerceMoney::minor($l->unit_price), 'grossCents' => CommerceMoney::minor($l->line_total), 'discountCents' => 0, 'netCents' => CommerceMoney::minor($l->line_total)])->values()];
    }

    /** @return array<string,mixed> */
    public static function snapshot(User $actor, bool $returns = false): array
    {
        $role = $actor->workspaceRole();
        $branches = $role === 'Administrator' ? DB::table('branches')->where('is_active', true)->pluck('id') : $actor->assignedBranches()->where('branches.is_active', true)->pluck('branches.id');
        $paths = WorkspaceAccess::routes()[$role ?? ''] ?? [];
        $inventory = InventoryWorkspace::snapshot($actor);
        $registers = DB::table('pos_registers')->whereIn('branch_id', $branches)->get()->map(fn ($r) => ['id' => $r->id, 'branchId' => $r->branch_id, 'sellingWarehouseId' => $r->selling_warehouse_id, 'code' => $r->code, 'name' => $r->name, 'cashierId' => null, 'status' => $r->is_active ? 'Active' : 'Inactive', 'description' => $r->description ?? '', 'allowCashMovements' => $r->allow_cash_movements])->values();
        $sessions = DB::table('register_shifts')->whereIn('branch_id', $branches)->when($role === 'Cashier', fn ($q) => $q->where('cashier_id', $actor->id))->orderBy('id')->get()->map(function ($s) {
            $rec = DB::table('shift_reconciliations')->where('register_shift_id', $s->id)->first();

            return ['id' => $s->id, 'branchId' => $s->branch_id, 'branchName' => $s->branch_name_snapshot, 'registerId' => $s->register_id, 'registerCode' => $s->register_code_snapshot, 'sellingWarehouseId' => $s->warehouse_id, 'cashierId' => $s->cashier_id, 'cashierName' => $s->cashier_name_snapshot ?? DB::table('users')->where('id', $s->cashier_id)->value('name'), 'openedAt' => self::date($s->opened_at), 'closedAt' => self::date($s->closed_at), 'opening' => CommerceMoney::minor($s->opening_cash), 'expected' => $rec ? CommerceMoney::minor($rec->expected_cash) : CommerceMoney::expected($s->id), 'counted' => $rec ? CommerceMoney::minor($rec->counted_cash) : null, 'openingRemarks' => $s->opening_remarks, 'closingRemarks' => $rec?->closing_remarks, 'reviewRemarks' => $rec?->review_remarks, 'reviewedAt' => self::date($rec?->reviewed_at), 'reviewedBy' => $rec?->reviewed_by ? DB::table('users')->where('id', $rec->reviewed_by)->value('name') : null, 'movements' => DB::table('cash_movements')->where('register_shift_id', $s->id)->get()->map(fn ($m) => ['kind' => $m->type === 'cash_out' ? 'Cash out' : 'Cash in', 'amount' => CommerceMoney::minor($m->amount), 'reason' => $m->reason, 'at' => self::date($m->occurred_at)])->values()];
        })->values();
        $open = $sessions->first(fn ($s) => $s['closedAt'] === null);
        if ($role === 'Cashier') {
            $warehouseName = DB::table('warehouses')->where('id', $open['sellingWarehouseId'] ?? 0)->value('name');
            $inventory['warehouseCatalog'] = $inventory['warehouseCatalog']->filter(fn ($product) => $product['warehouse'] === $warehouseName)->values();
            $inventory['catalog'] = $inventory['catalog']->map(fn ($product) => [...$product, 'stock' => $inventory['warehouseCatalog']->firstWhere('sku', $product['sku'])['stock'] ?? 0])->values();
            $inventory['versions'] = [];
        }
        $sales = DB::table('sales')->whereIn('branch_id', $branches)->when($role === 'Cashier', fn ($q) => $returns ? $q->where('branch_id', $open['branchId'] ?? 0) : $q->where('cashier_id', $actor->id))->orderBy('id')->get()->map(fn ($s) => self::sale($s))->values();
        $returnRows = DB::table('sales_returns')->whereIn('branch_id', $branches)->when($role === 'Cashier', function ($q) use ($returns, $open, $actor) {
            if ($returns) {
                $q->where('branch_id', $open['branchId'] ?? 0);
            } else {
                $q->where(function ($own) use ($actor) {
                    $own->where('requested_by', $actor->id)
                        ->orWhereExists(fn ($sale) => $sale->selectRaw('1')->from('sales')->whereColumn('sales.id', 'sales_returns.sale_id')->where('sales.cashier_id', $actor->id))
                        ->orWhereExists(fn ($refund) => $refund->selectRaw('1')->from('refunds')->whereColumn('refunds.sales_return_id', 'sales_returns.id')->where('refunds.actor_id', $actor->id));
                });
            }
        })->get()->map(function ($r) {
            $sale = DB::table('sales')->where('id', $r->sale_id)->first();
            $payment = DB::table('sale_payments')->where('sale_id', $r->sale_id)->first();
            $refund = DB::table('refunds')->where('sales_return_id', $r->id)->first();
            $lines = DB::table('sales_return_items')->join('sale_items', 'sale_items.id', '=', 'sales_return_items.sale_item_id')->where('sales_return_items.sales_return_id', $r->id)->get(['sales_return_items.quantity', 'sales_return_items.sellable', 'sale_items.sku_snapshot', 'sale_items.name_snapshot', 'sale_items.unit_price'])->map(fn ($l) => ['sku' => $l->sku_snapshot, 'name' => $l->name_snapshot, 'quantity' => $l->quantity, 'restock' => $l->sellable, 'refundCents' => CommerceMoney::minor($l->unit_price) * $l->quantity])->values();

            return ['id' => $r->reference, 'saleId' => $sale->reference, 'cashierId' => $r->requested_by, 'cashierName' => $r->requester_name_snapshot ?? DB::table('users')->where('id', $r->requested_by)->value('name'), 'branchId' => $r->branch_id, 'branchName' => DB::table('register_shifts')->where('id', $sale->register_shift_id)->value('branch_name_snapshot'), 'method' => $payment ? self::method($payment->method) : 'Unavailable', 'createdAt' => self::date($r->created_at), 'reason' => $r->reason, 'lines' => $lines, 'totalCents' => $lines->sum('refundCents'), 'status' => match ($r->status) {
                'pending_approval' => 'Pending approval',default => ucfirst($r->status)
            }, 'reviewedAt' => self::date($r->reviewed_at), 'reviewRemarks' => $r->review_remarks, 'reviewedBy' => $r->reviewed_by ? DB::table('users')->where('id', $r->reviewed_by)->value('name') : null, 'completedAt' => self::date($refund?->completed_at), 'refundSessionId' => $refund?->register_shift_id, 'refundCashierId' => $refund?->actor_id, 'refundCashierName' => $refund ? ($refund->actor_name_snapshot ?? DB::table('users')->where('id', $refund->actor_id)->value('name')) : null, 'refundReference' => $refund?->external_reference];
        })->values();
        $customers = DB::table('customers')->when($role === 'Cashier', fn ($q) => $q->where('is_active', true))->get()->map(fn ($c) => ['id' => $c->code, 'name' => $c->name, 'type' => $c->classification, 'email' => $role === 'Manager' && in_array('/customers', $paths, true) ? ($c->email ?? '') : '', 'phone' => $role === 'Manager' && in_array('/customers', $paths, true) ? ($c->phone ?? '') : '', 'address' => $role === 'Manager' && in_array('/customers', $paths, true) ? ($c->address ?? '') : '', 'status' => $c->is_active ? 'Active' : 'Inactive'])->values();
        $held = DB::table('held_orders')->where('register_shift_id', $open['id'] ?? 0)->where('status', 'held')->whereNotNull('workspace_data')->get()->map(fn ($h) => [...json_decode($h->workspace_data, true), 'id' => $h->id, 'customer' => $h->customer_id ? DB::table('customers')->where('id', $h->customer_id)->value('name') : 'Walk-in customer'])->values();

        return ['payments' => BusinessSettings::payments(), 'inventory' => $inventory, 'branches' => ['branches' => $inventory['branches'], 'registers' => $registers, 'sessions' => $sessions], 'sales' => $sales, 'returns' => $returnRows, 'customers' => $customers, 'occupiedRegisters' => DB::table('register_shifts')->whereIn('branch_id', $branches)->whereNull('closed_at')->where('cashier_id', '!=', $actor->id)->pluck('register_id'), 'held' => $role === 'Cashier' ? $held : []];
    }
}
