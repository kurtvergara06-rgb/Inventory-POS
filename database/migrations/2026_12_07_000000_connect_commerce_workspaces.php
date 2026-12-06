<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('customers', fn (Blueprint $table) => $table->string('classification')->default('Retail'));
        foreach (['register_shifts', 'cash_movements', 'customers', 'sales_returns', 'held_orders'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->uuid('request_key')->nullable()->unique();
                $table->string('request_hash', 64)->nullable();
            });
        }
        Schema::table('held_orders', fn (Blueprint $table) => $table->jsonb('workspace_data')->nullable());
        Schema::table('refunds', fn (Blueprint $table) => $table->string('request_hash', 64)->nullable());
        Schema::table('sales', fn (Blueprint $table) => $table->string('customer_type_snapshot')->nullable());
        foreach (['register_shifts', 'sales'] as $name) {
            Schema::table($name, fn (Blueprint $table) => $table->string('cashier_name_snapshot')->nullable());
        }
        Schema::table('sales_returns', fn (Blueprint $table) => $table->string('requester_name_snapshot')->nullable());
        Schema::table('refunds', fn (Blueprint $table) => $table->string('actor_name_snapshot')->nullable());
    }

    public function down(): void {}
};
