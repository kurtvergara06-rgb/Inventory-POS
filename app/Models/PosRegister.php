<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PosRegister extends Model
{
    protected $table = 'pos_registers';

    protected $fillable = [
        'branch_id',
        'selling_warehouse_id',
        'code',
        'name',
        'description',
        'is_active',
        'allow_cash_movements',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'allow_cash_movements' => 'boolean',
        ];
    }

    /** @return BelongsTo<Branch, $this> */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }
}
