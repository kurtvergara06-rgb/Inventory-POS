<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['suppliers', 'purchase_requests', 'purchase_orders', 'goods_receipts'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->uuid('request_key')->nullable()->unique();
                $table->string('request_hash', 64)->nullable();
            });
        }
        Schema::table('purchase_requests', fn (Blueprint $table) => $table->jsonb('review_history')->nullable());
    }

    public function down(): void
    {
        // Retain document history and replay protection during rollback.
    }
};
