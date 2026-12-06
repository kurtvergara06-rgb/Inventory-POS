<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('audit_logs')) {
            if (! Schema::hasColumn('audit_logs', 'actor_name')) {
                // Extend the original ledger in place; never erase historical audit rows.
                Schema::table('audit_logs', function (Blueprint $table) {
                    $table->foreignId('actor_user_id')->nullable()->constrained('users')->nullOnDelete();
                    $table->string('actor_name')->default('System');
                    $table->string('actor_role', 50)->nullable();
                    $table->string('kind', 30)->default('Record');
                    $table->string('module', 80)->default('Legacy');
                    $table->string('status', 30)->default('Successful');
                    $table->string('reference', 120)->nullable();
                    $table->jsonb('changes')->nullable();
                    $table->text('note')->nullable();
                    $table->timestampsTz();
                    // New events use module/reference; retain the old identity columns.
                    $table->string('entity_type')->default('Workspace')->change();
                    $table->index(['kind', 'occurred_at']);
                    $table->index(['module', 'occurred_at']);
                });

                DB::table('audit_logs')->orderBy('id')->chunkById(200, function ($rows) {
                    foreach ($rows as $row) {
                        $actor = $row->actor_id ? DB::table('users')->where('id', $row->actor_id)->first(['id', 'name']) : null;
                        DB::table('audit_logs')->where('id', $row->id)->update([
                            'actor_user_id' => $actor?->id,
                            'actor_name' => $actor ? $actor->name : 'System',
                            'module' => mb_substr($row->entity_type, 0, 80),
                            'reference' => $row->entity_id !== null ? mb_substr($row->entity_id, 0, 120) : null,
                            'note' => 'Legacy event. Original identity and change payload are retained in the ledger.',
                            'created_at' => $row->occurred_at,
                            'updated_at' => $row->occurred_at,
                        ]);
                    }
                });
            }

            return;
        }

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('actor_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('actor_name');
            $table->string('actor_role', 50)->nullable();
            $table->string('kind', 30); // Account | Record
            $table->string('module', 80);
            $table->string('action', 120);
            $table->string('status', 30)->default('Successful');
            $table->string('reference', 120)->nullable();
            $table->jsonb('changes')->nullable();
            $table->text('note')->nullable();
            $table->timestampTz('occurred_at')->useCurrent();
            $table->timestampsTz();

            $table->index(['kind', 'occurred_at']);
            $table->index(['module', 'occurred_at']);
            $table->index('actor_user_id');
        });
    }

    public function down(): void
    {
        // Audit history must survive rollback. This additive migration is intentionally retained.
    }
};
