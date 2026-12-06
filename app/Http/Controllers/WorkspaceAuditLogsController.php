<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceAuditLogsController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->workspaceRole() === 'Administrator', 403);

        $path = '/'.$request->path();
        $kind = match ($path) {
            '/audit-logs/accounts' => 'Account',
            '/audit-logs/records' => 'Record',
            default => null,
        };

        $events = AuditLog::query()
            ->when($kind, fn ($q) => $q->where('kind', $kind))
            ->latest('occurred_at')
            ->latest('id')
            ->limit(250)
            ->get()
            ->map(fn (AuditLog $log) => [
                'id' => (string) $log->id,
                'time' => $log->occurred_at->toIso8601String(),
                'user' => $log->actor_name,
                'role' => $log->actor_role ?? 'System',
                'kind' => $log->kind,
                'module' => $log->module,
                'action' => $log->action,
                'status' => $log->status,
                'reference' => $log->reference ?? '—',
                'changes' => collect($log->changes ?? [])->map(fn ($c) => [
                    'field' => (string) ($c['field'] ?? ''),
                    'before' => (string) (($c['before'] ?? '—') === '' ? '—' : ($c['before'] ?? '—')),
                    'after' => (string) (($c['after'] ?? '—') === '' ? '—' : ($c['after'] ?? '—')),
                ])->values()->all(),
                'note' => $log->note ?? '',
            ])
            ->values();

        return Inertia::render('audit-logs', [
            'title' => match ($path) {
                '/audit-logs/accounts' => 'Account Activity',
                '/audit-logs/records' => 'Record Changes',
                default => 'Audit Logs',
            },
            'path' => $path,
            'events' => $events,
        ]);
    }
}
