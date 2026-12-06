<?php

namespace App\Http\Middleware;

use App\Support\WorkspaceAccess;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AuthorizeWorkspace
{
    public function handle(Request $request, Closure $next): Response
    {
        $path = '/'.$request->path();

        if ($path !== '/dashboard') {
            $workspace = WorkspaceAccess::forRequest($request);
            $role = $workspace['role'] ?? null;
            $paths = $workspace['paths'] ?? [];

            abort_unless($role !== null && in_array($path, $paths, true), 403);
        }

        return $next($request);
    }
}
