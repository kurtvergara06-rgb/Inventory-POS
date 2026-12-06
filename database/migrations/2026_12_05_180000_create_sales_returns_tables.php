<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sales', function (Blueprint $table) {
            $table->unique(['id', 'branch_id', 'warehouse_id'], 'sale_return_scope_unique');
        });
        Schema::table('register_shifts', function (Blueprint $table) {
            $table->unique(['id', 'branch_id', 'cashier_id'], 'refund_shift_scope_unique');
        });
        Schema::table('sale_payments', function (Blueprint $table) {
            $table->unique(['id', 'sale_id', 'method'], 'refund_payment_identity_unique');
        });
        Schema::table('sale_item_allocations', function (Blueprint $table) {
            $table->unique(['id', 'sale_item_id'], 'refund_original_allocation_unique');
        });
        Schema::create('sales_returns', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('sale_id');
            $table->foreignId('branch_id');
            $table->foreignId('warehouse_id');
            $table->foreignId('requested_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('status')->default('pending_approval');
            $table->text('reason');
            $table->text('review_remarks')->nullable();
            $table->timestampTz('reviewed_at')->nullable();
            $table->timestampsTz();
            $table->foreign(['sale_id', 'branch_id', 'warehouse_id'], 'return_original_sale_fk')
                ->references(['id', 'branch_id', 'warehouse_id'])->on('sales')->restrictOnDelete();
            $table->unique(['id', 'sale_id']);
            $table->unique(['id', 'sale_id', 'branch_id', 'warehouse_id'], 'return_refund_scope_unique');
            $table->index(['branch_id', 'status']);
            $table->index('sale_id');
        });
        Schema::create('sales_return_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sales_return_id');
            $table->foreignId('sale_id');
            $table->foreignId('sale_item_id');
            $table->bigInteger('quantity');
            $table->boolean('sellable');
            $table->text('condition_remarks')->nullable();
            $table->foreign(['sales_return_id', 'sale_id'], 'return_item_header_fk')
                ->references(['id', 'sale_id'])->on('sales_returns')->restrictOnDelete();
            $table->foreign(['sale_item_id', 'sale_id'], 'return_item_original_sale_fk')
                ->references(['id', 'sale_id'])->on('sale_items')->restrictOnDelete();
            $table->unique(['id', 'sales_return_id', 'sale_item_id'], 'return_item_allocation_unique');
            $table->unique(['sales_return_id', 'sale_item_id', 'sellable'], 'return_item_condition_unique');
            $table->index('sale_item_id');
        });
        Schema::create('refunds', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->uuid('idempotency_key')->unique();
            $table->foreignId('sales_return_id')->unique();
            $table->foreignId('sale_id');
            $table->foreignId('branch_id');
            $table->foreignId('warehouse_id');
            $table->foreignId('register_shift_id');
            $table->foreignId('actor_id');
            $table->foreignId('sale_payment_id');
            $table->foreignId('stock_movement_id')->nullable()->unique();
            $table->string('method');
            $table->decimal('amount', 19, 2);
            $table->string('external_reference')->nullable();
            $table->timestampTz('completed_at');
            $table->foreign(['sales_return_id', 'sale_id', 'branch_id', 'warehouse_id'], 'refund_return_scope_fk')
                ->references(['id', 'sale_id', 'branch_id', 'warehouse_id'])->on('sales_returns')->restrictOnDelete();
            $table->foreign(['register_shift_id', 'branch_id', 'actor_id'], 'refund_cashier_shift_fk')
                ->references(['id', 'branch_id', 'cashier_id'])->on('register_shifts')->restrictOnDelete();
            $table->foreign(['sale_payment_id', 'sale_id', 'method'], 'refund_original_payment_fk')
                ->references(['id', 'sale_id', 'method'])->on('sale_payments')->restrictOnDelete();
            $table->foreign(['stock_movement_id', 'warehouse_id'], 'refund_stock_warehouse_fk')
                ->references(['id', 'warehouse_id'])->on('stock_movements')->restrictOnDelete();
            $table->unique(['id', 'sales_return_id']);
            $table->unique(['method', 'external_reference'], 'refund_external_reference_unique');
            $table->index('sale_payment_id');
            $table->index(['register_shift_id', 'completed_at']);
        });
        Schema::create('refund_allocations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('refund_id');
            $table->foreignId('sales_return_id');
            $table->foreignId('sales_return_item_id');
            $table->foreignId('sale_item_id');
            $table->foreignId('sale_item_allocation_id');
            $table->bigInteger('quantity');
            $table->decimal('amount', 19, 2);
            $table->foreign(['refund_id', 'sales_return_id'], 'refund_allocation_header_fk')
                ->references(['id', 'sales_return_id'])->on('refunds')->restrictOnDelete();
            $table->foreign(['sales_return_item_id', 'sales_return_id', 'sale_item_id'], 'refund_allocation_return_item_fk')
                ->references(['id', 'sales_return_id', 'sale_item_id'])->on('sales_return_items')->restrictOnDelete();
            $table->foreign(['sale_item_allocation_id', 'sale_item_id'], 'refund_allocation_original_batch_fk')
                ->references(['id', 'sale_item_id'])->on('sale_item_allocations')->restrictOnDelete();
            $table->unique(['refund_id', 'sales_return_item_id', 'sale_item_allocation_id'], 'refund_batch_line_unique');
            $table->index('sale_item_allocation_id');
        });
        if (DB::getDriverName() === 'pgsql') {
            DB::statement("ALTER TABLE sales_returns ADD CONSTRAINT return_status_valid CHECK (status IN ('pending_approval', 'approved', 'rejected', 'completed') AND (status = 'pending_approval' OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)))");
            DB::statement('ALTER TABLE sales_return_items ADD CONSTRAINT return_item_values_valid CHECK (quantity > 0 AND (sellable OR (condition_remarks IS NOT NULL AND length(trim(condition_remarks)) > 0)))');
            DB::statement("ALTER TABLE refunds ADD CONSTRAINT refund_payment_values_valid CHECK (amount > 0 AND ((method = 'cash' AND external_reference IS NULL) OR (method IN ('card', 'gcash', 'maya') AND external_reference IS NOT NULL AND length(trim(external_reference)) > 0)))");
            DB::statement('ALTER TABLE refund_allocations ADD CONSTRAINT refund_allocation_values_valid CHECK (quantity > 0 AND amount >= 0)');
        }
    }

    public function down(): void
    {
        foreach (['refund_allocations', 'refunds', 'sales_return_items', 'sales_returns'] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('sale_item_allocations', function (Blueprint $table) {
            $table->dropUnique('refund_original_allocation_unique');
        });
        Schema::table('sale_payments', function (Blueprint $table) {
            $table->dropUnique('refund_payment_identity_unique');
        });
        Schema::table('register_shifts', function (Blueprint $table) {
            $table->dropUnique('refund_shift_scope_unique');
        });
        Schema::table('sales', function (Blueprint $table) {
            $table->dropUnique('sale_return_scope_unique');
        });
    }
};
