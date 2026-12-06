<?php

namespace App\Console\Commands;

use App\Models\BusinessRole;
use App\Models\User;
use App\Support\Audit;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Throwable;

class ProvisionStagingTestAccounts extends Command
{
    protected $signature = 'workspace:provision-test-accounts';

    protected $description = 'Provision the four explicitly approved staging test accounts without changing existing users';

    private const ACCOUNTS = [
        'admin@test.com' => ['name' => 'Staging Administrator', 'role' => 'Administrator'],
        'manager@test.com' => ['name' => 'Staging Manager', 'role' => 'Manager'],
        'inventory@test.com' => ['name' => 'Staging Inventory Officer', 'role' => 'Inventory Officer'],
        'cashier@test.com' => ['name' => 'Staging Cashier', 'role' => 'Cashier'],
    ];

    public function handle(): int
    {
        $expectedDatabase = app()->runningUnitTests() ? 'inventory_pos_testing' : 'inventory_pos_staging';
        if (! config('deployment.render') || ! config('deployment.staging_test_accounts.enabled') ||
            DB::connection()->getDriverName() !== 'pgsql' || DB::connection()->getDatabaseName() !== $expectedDatabase) {
            $this->error('Test account provisioning requires explicit staging authorization and the staging PostgreSQL database.');

            return self::FAILURE;
        }

        $password = config('deployment.staging_test_accounts.password');
        if (! is_string($password) || strlen($password) < 8) {
            $this->error('Set the temporary staging account credential privately in Render before provisioning.');

            return self::FAILURE;
        }

        try {
            $created = DB::transaction(function () use ($password): int {
                // Serialize with first-Administrator bootstrap; reruns never reset an account.
                DB::select('SELECT pg_advisory_xact_lock(?)', [743802611]);
                $created = 0;
                foreach (self::ACCOUNTS as $email => $account) {
                    if (User::query()->where('email', $email)->exists()) {
                        continue;
                    }

                    $role = BusinessRole::query()->where('name', $account['role'])->firstOrFail();
                    $user = User::query()->create([
                        'name' => $account['name'],
                        'email' => $email,
                        'password' => $password,
                    ]);
                    $user->forceFill(['email_verified_at' => now()])->save();
                    $user->businessRoles()->attach($role->id);
                    Audit::record('Account', 'Staging setup', 'Created staging test account', $email, [
                        ['field' => 'role', 'before' => null, 'after' => $account['role']],
                        ['field' => 'email approval', 'before' => null, 'after' => 'Operator-approved staging test account'],
                    ], 'Owner-authorized staging test account. No verification email was sent; no branch or operational data was created.');
                    $created++;
                }

                return $created;
            });
        } catch (Throwable) {
            // Never print credentials, hashes or database query parameters to deployment logs.
            $this->error('Staging account provisioning failed. No account changes were committed.');

            return self::FAILURE;
        }

        $this->info("Created {$created} staging test accounts. Existing accounts were left unchanged.");

        return self::SUCCESS;
    }
}
