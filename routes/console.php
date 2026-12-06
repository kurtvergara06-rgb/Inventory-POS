<?php

use App\Models\BusinessRole;
use App\Models\User;
use App\Support\Audit;
use App\Support\WorkspaceAccess;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('workspace:initialize', function () {
    DB::transaction(function () {
        foreach (array_keys(WorkspaceAccess::defaults()) as $name) {
            BusinessRole::query()->firstOrCreate(['name' => $name]);
        }
    });

    $this->info('Business role templates are ready. No accounts or operational records were created.');
})->purpose('Idempotently provision the four business role templates');

Artisan::command('workspace:bootstrap-admin {email} {--when-ready : Skip until the verified account is ready or when an Administrator exists}', function () {
    $email = $this->argument('email');
    if (! is_string($email) || trim($email) === '') {
        $this->error('Provide the account email as a non-empty string.');

        return 1;
    }
    $whenReady = (bool) $this->option('when-ready');

    try {
        $assigned = DB::transaction(function () use ($email, $whenReady): bool {
            // Serialize the one-time bootstrap across concurrent operator sessions.
            DB::select('SELECT pg_advisory_xact_lock(?)', [743802611]);
            $role = BusinessRole::query()->where('name', 'Administrator')->firstOrFail();
            if (DB::table('user_roles')->where('role_id', $role->id)->exists()) {
                if ($whenReady) {
                    return false;
                }

                throw new RuntimeException('An Administrator already exists. Use the account governance workflow.');
            }

            $user = User::query()->where('email', $email)->lockForUpdate()->first();
            if ($user === null || ! $user->hasVerifiedEmail() || $user->suspended_at !== null || $user->registration_rejected_at !== null || $user->businessRoles()->exists()) {
                if ($whenReady) {
                    return false;
                }

                throw new RuntimeException('Bootstrap requires a verified, active, unassigned account that has not been rejected.');
            }

            $user->businessRoles()->attach($role->id);
            Audit::record('Account', 'Account access', 'Bootstrapped first Administrator', $user->email, [
                ['field' => 'roles', 'before' => 'Unassigned', 'after' => 'Administrator'],
            ], 'One-time operator CLI bootstrap.');

            return true;
        });
    } catch (RuntimeException $exception) {
        $this->error($exception->getMessage());

        return 1;
    }

    if (! $assigned) {
        $this->comment('First Administrator bootstrap skipped: account not ready or an Administrator already exists.');

        return 0;
    }

    $this->info('The verified account is now the first Administrator.');

    return 0;
})->purpose('Assign the first Administrator to an existing verified account');
