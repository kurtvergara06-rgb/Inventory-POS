<?php

namespace App\Http\Middleware;

use App\Support\WorkspaceAccess;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user(),
            ],
            'workspaceNotifications' => fn () => $request->user()?->notifications()->latest()->limit(10)->get()
                ->map(fn ($notice) => [
                    'id' => $notice->id,
                    'type' => str(class_basename($notice->type))->headline()->toString(),
                    'date' => $notice->created_at->toDateTimeString(),
                    'unread' => $notice->read_at === null,
                ])->all() ?? [],
            'workspace' => fn () => WorkspaceAccess::forRequest($request),
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }
}
