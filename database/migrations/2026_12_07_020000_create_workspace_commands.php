<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workspace_commands', function (Blueprint $table) {
            $table->foreignId('actor_id')->constrained('users')->restrictOnDelete();
            $table->uuid('request_key');
            $table->string('operation');
            $table->string('request_hash', 64);
            $table->jsonb('result');
            $table->timestampTz('created_at');
            $table->primary(['actor_id', 'request_key']);
        });
    }

    public function down(): void {}
};
