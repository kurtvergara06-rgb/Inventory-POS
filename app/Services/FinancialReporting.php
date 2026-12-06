<?php

namespace App\Services;

use App\Models\User;
use App\Support\WorkspaceAccess;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

final class FinancialReporting
{
    // Round PostgreSQL NUMERIC strings once per transaction, without binary floats.
    public static function cents(string $amount): ?int
    {
        if (! preg_match('/^(\d+)(?:\.(\d+))?$/D', $amount, $m) || strlen(ltrim($m[1], '0')) > 14) {
            return null;
        }
        $fraction = str_pad($m[2] ?? '', 3, '0');
        $value = (int) $m[1] * 100 + (int) substr($fraction, 0, 2) + ((int) $fraction[2] >= 5 ? 1 : 0);

        return $value <= 9007199254740991 ? $value : null;
    }

    public static function micros(string $amount): string
    {
        [$whole,$fraction] = array_pad(explode('.', $amount, 2), 2, '');

        return ltrim($whole.str_pad(substr($fraction, 0, 4), 4, '0'), '0') ?: '0';
    }

    /** @return array<string,mixed> */
    public static function snapshot(User $actor): array
    {
        $paths = WorkspaceAccess::routes()[$actor->workspaceRole() ?? ''] ?? [];
        $branches = $actor->workspaceRole() === 'Administrator' ? DB::table('branches')->where('is_active', true)->pluck('id') : $actor->assignedBranches()->where('branches.is_active', true)->pluck('branches.id');
        $events = [];
        if (in_array('/profit-reports', $paths, true)) {
            $allocated = DB::table('sale_item_allocations')->selectRaw('sale_item_id, SUM(quantity) AS qty, SUM(CASE WHEN unit_cost IS NULL THEN quantity ELSE 0 END) AS unknown_qty, COALESCE(SUM(quantity * unit_cost),0) AS known_cost')->groupBy('sale_item_id');
            $costs = DB::table('sale_items as i')->leftJoinSub($allocated, 'a', 'a.sale_item_id', '=', 'i.id')->selectRaw('i.sale_id, COALESCE(SUM(a.known_cost),0) AS known_cost, SUM(CASE WHEN COALESCE(a.qty,0) != i.quantity THEN i.quantity ELSE COALESCE(a.unknown_qty,0) END) AS unknown_qty')->groupBy('i.sale_id');
            $sales = DB::table('sales as s')->join('register_shifts as sh', 'sh.id', '=', 's.register_shift_id')->leftJoinSub($costs, 'c', 'c.sale_id', '=', 's.id')->whereIn('s.branch_id', $branches)->get(['s.*', 'sh.branch_name_snapshot', 'c.known_cost', 'c.unknown_qty']);
            foreach ($sales as $s) {
                $known = self::cents($s->known_cost ?? '0');
                $missing = $s->unknown_qty === null ? 1 : (int) $s->unknown_qty;
                $events[] = ['reference' => $s->reference, 'date' => Carbon::parse($s->completed_at)->toIso8601String(), 'branchId' => $s->branch_id, 'branch' => $s->branch_name_snapshot, 'type' => 'Sale', 'revenueReliable' => CommerceMoney::minor($s->tax_total) === 0, 'revenueCents' => CommerceMoney::minor($s->grand_total), 'costMicros' => $missing === 0 ? self::micros($s->known_cost ?? '0') : null, 'costCents' => $missing === 0 ? $known : null, 'knownCostCents' => $known, 'unknownCostUnits' => $missing];
            }
            $refundAllocations = DB::table('refund_allocations as ra')->join('sale_item_allocations as original', 'original.id', '=', 'ra.sale_item_allocation_id')->selectRaw('ra.refund_id, ra.sales_return_item_id, SUM(ra.quantity) AS qty, SUM(CASE WHEN original.unit_cost IS NULL THEN ra.quantity ELSE 0 END) AS unknown_qty, COALESCE(SUM(ra.quantity * original.unit_cost),0) AS known_cost')->groupBy('ra.refund_id', 'ra.sales_return_item_id');
            $refundCosts = DB::table('refunds as rf')->join('sales_return_items as ri', 'ri.sales_return_id', '=', 'rf.sales_return_id')->leftJoinSub($refundAllocations, 'a', fn ($join) => $join->on('a.refund_id', '=', 'rf.id')->on('a.sales_return_item_id', '=', 'ri.id'))->selectRaw('rf.id, SUM(CASE WHEN ri.sellable THEN COALESCE(a.known_cost,0) ELSE 0 END) AS known_cost, SUM(CASE WHEN NOT ri.sellable THEN 0 WHEN COALESCE(a.qty,0) != ri.quantity THEN ri.quantity ELSE COALESCE(a.unknown_qty,0) END) AS unknown_qty')->groupBy('rf.id');
            $refunds = DB::table('refunds as rf')->join('sales as s', 's.id', '=', 'rf.sale_id')->join('register_shifts as sh', 'sh.id', '=', 's.register_shift_id')->leftJoinSub($refundCosts, 'c', 'c.id', '=', 'rf.id')->whereIn('rf.branch_id', $branches)->get(['rf.*', 's.tax_total as original_tax_total', 'sh.branch_name_snapshot', 'c.known_cost', 'c.unknown_qty']);
            foreach ($refunds as $r) {
                $known = self::cents($r->known_cost ?? '0');
                $missing = $r->unknown_qty === null ? 1 : (int) $r->unknown_qty;
                $events[] = ['reference' => $r->reference, 'date' => Carbon::parse($r->completed_at)->toIso8601String(), 'branchId' => $r->branch_id, 'branch' => $r->branch_name_snapshot, 'type' => 'Refund', 'revenueReliable' => CommerceMoney::minor($r->original_tax_total) === 0, 'revenueCents' => -CommerceMoney::minor($r->amount), 'costMicros' => $missing === 0 ? '-'.self::micros($r->known_cost ?? '0') : null, 'costCents' => $missing === 0 && $known !== null ? -$known : null, 'knownCostCents' => $known === null ? null : -$known, 'unknownCostUnits' => $missing];
            }
        }
        $values = [];
        if (in_array('/inventory-reports', $paths, true)) {
            $batches = DB::table('inventory_batches')->selectRaw('warehouse_id,product_id,SUM(remaining_qty) AS qty, SUM(CASE WHEN unit_cost IS NULL THEN remaining_qty ELSE 0 END) AS unknown_qty, COALESCE(SUM(remaining_qty * unit_cost),0) AS known_value')->groupBy('warehouse_id', 'product_id');
            $rows = DB::table('inventory_balances as b')->join('warehouses as w', 'w.id', '=', 'b.warehouse_id')->leftJoinSub($batches, 'v', fn ($join) => $join->on('v.warehouse_id', '=', 'b.warehouse_id')->on('v.product_id', '=', 'b.product_id'))->whereIn('w.branch_id', $branches)->get(['b.warehouse_id', 'b.product_id', 'b.quantity_on_hand', 'v.qty', 'v.unknown_qty', 'v.known_value']);
            foreach ($rows as $row) {
                $values[$row->warehouse_id.':'.$row->product_id] = ['valuationCents' => (int) $row->quantity_on_hand === (int) ($row->qty ?? 0) ? self::cents($row->known_value ?? '0') : null, 'unknownCostUnits' => (int) $row->quantity_on_hand === (int) ($row->qty ?? 0) ? (int) ($row->unknown_qty ?? 0) : (int) $row->quantity_on_hand];
            }
        }

        return ['costEvents' => $events, 'stockValues' => $values];
    }
}
