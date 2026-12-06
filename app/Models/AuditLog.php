<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property Carbon $occurred_at
 * @property array<int, array{field?: string|null, before?: string|null, after?: string|null}>|null $changes
 */
class AuditLog extends Model
{
    protected $fillable = [
        'actor_user_id',
        'actor_name',
        'actor_role',
        'kind',
        'module',
        'action',
        'status',
        'reference',
        'changes',
        'note',
        'occurred_at',
    ];

    protected function casts(): array
    {
        return [
            'changes' => 'array',
            'occurred_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_user_id');
    }
}
