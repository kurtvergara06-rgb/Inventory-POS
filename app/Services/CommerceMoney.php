<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

final class CommerceMoney
{
    public const MAX = 900000000000000;

    public static function minor(string $amount): int
    {
        if (! preg_match('/^(\d{1,13})(?:\.(\d{1,2}))?$/', $amount, $parts)) {
            InventoryPosting::fail('Enter a supported nonnegative monetary amount with at most two decimals.');
        }
        $minor = (int) $parts[1] * 100 + (int) str_pad($parts[2] ?? '', 2, '0');
        if ($minor > self::MAX) {
            InventoryPosting::fail('Monetary amount exceeds the supported range.');
        }

        return $minor;
    }

    public static function decimal(int $minor): string
    {
        if ($minor < 0 || $minor > self::MAX) {
            InventoryPosting::fail('Monetary amount is outside the supported range.');
        }

        return intdiv($minor, 100).'.'.str_pad((string) ($minor % 100), 2, '0', STR_PAD_LEFT);
    }

    public static function expected(int $shift): int
    {
        $row = DB::table('register_shifts')->where('id', $shift)->first();
        abort_unless($row !== null, 404);
        $cash = self::minor($row->opening_cash);
        foreach (DB::table('cash_movements')->where('register_shift_id', $shift)->get() as $move) {
            $cash += ($move->type === 'cash_out' ? -1 : 1) * self::minor($move->amount);
        }
        foreach (DB::table('sale_payments')->join('sales', 'sales.id', '=', 'sale_payments.sale_id')->where('sales.register_shift_id', $shift)->where('method', 'cash')->get(['sale_payments.amount']) as $payment) {
            $cash += self::minor($payment->amount);
        }
        foreach (DB::table('refunds')->where('register_shift_id', $shift)->where('method', 'cash')->get(['amount']) as $refund) {
            $cash -= self::minor($refund->amount);
        }

        return $cash;
    }
}
