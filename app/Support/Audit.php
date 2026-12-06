<?php

namespace App\Support;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Support\Facades\Auth;

final class Audit
{
    /**
     * @param  list<array{field:string,before:mixed,after:mixed}>  $changes
     */
    public static function record(
        string $kind,
        string $module,
        string $action,
        ?string $reference = null,
        array $changes = [],
        ?string $note = null,
        string $status = 'Successful',
        ?User $actor = null,
    ): AuditLog {
        $actor ??= Auth::user();

        $normalized = [];
        foreach ($changes as $change) {
            if (preg_match('/password|secret|token|recovery|credential/i', (string) $change['field'])) {
                continue;
            }
            $before = self::stringify($change['before'] ?? null);
            $after = self::stringify($change['after'] ?? null);
            if ($before === $after) {
                continue;
            }
            $normalized[] = [
                'field' => self::stringify($change['field']),
                'before' => $before,
                'after' => $after,
            ];
        }

        return AuditLog::query()->create([
            'actor_user_id' => $actor?->id,
            'actor_name' => self::stringify($actor ? $actor->name : 'System'),
            'actor_role' => $actor?->workspaceRole(),
            'kind' => $kind,
            'module' => $module,
            'action' => $action,
            'status' => $status,
            'reference' => $reference !== null ? self::stringify($reference) : null,
            'changes' => $normalized,
            'note' => $note !== null ? self::stringify($note) : null,
            'occurred_at' => now(),
        ]);
    }

    private static function stringify(mixed $value): string
    {
        if ($value === null) {
            return '-';
        }
        if (is_bool($value)) {
            return $value ? 'Yes' : 'No';
        }
        if (is_scalar($value)) {
            $string = (string) $value;
        } else {
            $string = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '-';
        }

        $clean = @iconv('UTF-8', 'UTF-8//IGNORE', $string);

        return $clean !== false && $clean !== '' ? $clean : '-';
    }
}
