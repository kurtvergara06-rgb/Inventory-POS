<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('account_applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->foreignId('requested_branch_id')->constrained('branches')->restrictOnDelete();
            $table->foreignId('requested_role_id')->constrained('roles')->restrictOnDelete();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('status')->default('pending');
            $table->text('remarks')->nullable();
            $table->timestampTz('reviewed_at')->nullable();
            $table->timestampsTz();
            $table->index(['requested_branch_id', 'status']);
            $table->index(['user_id', 'status']);
            $table->index('requested_role_id');
        });
        Schema::create('business_settings', function (Blueprint $table) {
            $table->unsignedSmallInteger('id')->primary()->default(1);
            $table->jsonb('configuration');
            $table->foreignId('updated_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestampsTz();
        });
        Schema::create('branch_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->unique()->constrained()->restrictOnDelete();
            $table->jsonb('configuration');
            $table->foreignId('updated_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestampsTz();
        });
        Schema::create('user_preferences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->restrictOnDelete();
            $table->jsonb('preferences');
            $table->timestampsTz();
        });
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('actor_id')->nullable()->constrained('users')->restrictOnDelete();
            $table->foreignId('branch_id')->nullable()->constrained()->restrictOnDelete();
            $table->string('action');
            $table->string('entity_type');
            $table->string('entity_id')->nullable();
            // Only explicitly allowlisted, redacted values belong in this payload.
            $table->jsonb('change_payload')->nullable();
            $table->uuid('correlation_id')->nullable();
            $table->timestampTz('occurred_at');
            $table->index(['branch_id', 'occurred_at']);
            $table->index(['actor_id', 'occurred_at']);
            $table->index(['entity_type', 'entity_id']);
            $table->index('correlation_id');
            $table->index('occurred_at');
        });
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE business_settings ADD CONSTRAINT business_settings_singleton CHECK (id = 1)');
            DB::statement("ALTER TABLE account_applications ADD CONSTRAINT application_status_valid CHECK ((status = 'pending' AND reviewed_by IS NULL AND reviewed_at IS NULL) OR (status IN ('approved', 'rejected') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL))");
            DB::statement("CREATE UNIQUE INDEX one_pending_application_per_user ON account_applications (user_id) WHERE status = 'pending'");
        }
    }

    public function down(): void
    {
        foreach (['audit_logs', 'user_preferences', 'branch_settings', 'business_settings', 'account_applications'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
