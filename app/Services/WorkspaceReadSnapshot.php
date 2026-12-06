<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

final class WorkspaceReadSnapshot
{
    /**
     * @template T
     *
     * @param  callable():T  $read
     * @return T
     */
    public static function run(callable $read): mixed
    {
        $nested = DB::transactionLevel() > 0;

        return DB::transaction(function () use ($read, $nested) {
            if (! $nested) {
                DB::statement('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
            }

            return $read();
        });
    }
}
