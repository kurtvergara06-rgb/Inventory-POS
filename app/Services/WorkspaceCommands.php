<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class WorkspaceCommands
{
    /** @return array<mixed>|null */
    public static function find(Request $request, User $actor): ?array
    {
        $request->validate(['requestKey' => ['nullable', 'uuid']]);
        if (! $request->filled('requestKey')) {
            return null;
        }
        $row = DB::table('workspace_commands')->where('actor_id', $actor->id)->where('request_key', $request->input('requestKey'))->first();
        if (! $row) {
            return null;
        }
        if ($row->operation !== self::operation($request) || ! hash_equals($row->request_hash, self::hash($request))) {
            abort(response()->json(['message' => 'This request key belongs to a committed operation. Review the saved record before starting a different request.'], 409));
        }

        return json_decode($row->result, true, 512, JSON_THROW_ON_ERROR);
    }

    /**
     * Called inside the same locked transaction as the business write and audit event.
     *
     * @param  array<mixed>  $result
     */
    public static function record(Request $request, User $actor, array $result = []): void
    {
        if (! $request->filled('requestKey')) {
            return;
        }
        DB::table('workspace_commands')->insertOrIgnore(['actor_id' => $actor->id, 'request_key' => $request->input('requestKey'), 'operation' => self::operation($request), 'request_hash' => self::hash($request), 'result' => json_encode($result, JSON_THROW_ON_ERROR), 'created_at' => now()]);
    }

    private static function operation(Request $request): string
    {
        return $request->method().' /'.$request->path();
    }

    private static function hash(Request $request): string
    {
        return hash('sha256', json_encode(self::canonical($request->except('requestKey')), JSON_THROW_ON_ERROR));
    }

    private static function canonical(mixed $value): mixed
    {
        if (! is_array($value)) {
            return $value;
        }
        if (! array_is_list($value)) {
            ksort($value);
        }

        return array_map(self::canonical(...), $value);
    }
}
