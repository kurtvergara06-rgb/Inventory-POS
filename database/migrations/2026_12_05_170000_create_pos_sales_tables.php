<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('name');
            $table->string('email')->nullable();
            $table->string('phone')->nullable();
            $table->text('address')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestampsTz();
        });
        Schema::create('register_shifts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('register_id')->constrained('pos_registers')->restrictOnDelete();
            $table->foreignId('cashier_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('warehouse_id');
            $table->string('register_code_snapshot');
            $table->string('branch_name_snapshot');
            $table->decimal('opening_cash', 19, 2);
            $table->text('opening_remarks')->nullable();
            $table->timestampTz('opened_at');
            $table->timestampTz('closed_at')->nullable();
            $table->foreign(['warehouse_id', 'branch_id'], 'shift_warehouse_branch_fk')
                ->references(['id', 'branch_id'])->on('warehouses')->restrictOnDelete();
            $table->unique(['id', 'cashier_id', 'branch_id', 'warehouse_id'], 'shift_sale_identity_unique');
            $table->index(['register_id', 'closed_at']);
            $table->index(['cashier_id', 'closed_at']);
            $table->index(['branch_id', 'opened_at']);
        });
        Schema::create('cash_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('register_shift_id')->constrained()->restrictOnDelete();
            $table->foreignId('actor_id')->constrained('users')->restrictOnDelete();
            $table->string('type');
            $table->decimal('amount', 19, 2);
            $table->text('reason');
            $table->timestampTz('occurred_at');
            $table->index(['register_shift_id', 'occurred_at']);
        });
        Schema::create('sales', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->uuid('idempotency_key')->unique();
            $table->string('request_hash', 64);
            $table->foreignId('register_shift_id');
            $table->foreignId('cashier_id');
            $table->foreignId('branch_id');
            $table->foreignId('warehouse_id');
            $table->foreignId('customer_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('stock_movement_id')->unique();
            $table->string('customer_name_snapshot')->nullable();
            $table->string('pricing_mode');
            foreach (['subtotal', 'discount_total', 'tax_total', 'grand_total'] as $field) {
                $table->decimal($field, 19, 2)->default(0);
            }
            $table->timestampTz('completed_at');
            $table->foreign(['register_shift_id', 'cashier_id', 'branch_id', 'warehouse_id'], 'sale_shift_identity_fk')
                ->references(['id', 'cashier_id', 'branch_id', 'warehouse_id'])->on('register_shifts')->restrictOnDelete();
            $table->foreign(['stock_movement_id', 'warehouse_id'], 'sale_stock_warehouse_fk')
                ->references(['id', 'warehouse_id'])->on('stock_movements')->restrictOnDelete();
            $table->unique(['id', 'warehouse_id']);
            $table->index(['branch_id', 'completed_at']);
            $table->index(['register_shift_id', 'completed_at']);
            $table->index('customer_id');
        });
        Schema::create('sale_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_id');
            $table->foreignId('warehouse_id');
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->string('sku_snapshot');
            $table->string('name_snapshot');
            $table->bigInteger('quantity');
            $table->decimal('unit_price', 19, 2);
            $table->decimal('line_total', 19, 2);
            $table->foreign(['sale_id', 'warehouse_id'], 'sale_item_warehouse_fk')
                ->references(['id', 'warehouse_id'])->on('sales')->restrictOnDelete();
            $table->unique(['id', 'warehouse_id', 'product_id'], 'sale_item_identity_unique');
            $table->unique(['id', 'sale_id']);
            $table->unique(['sale_id', 'product_id']);
            $table->index('product_id');
        });
        Schema::create('sale_item_allocations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_item_id');
            $table->foreignId('inventory_batch_id');
            $table->foreignId('warehouse_id');
            $table->foreignId('product_id');
            $table->bigInteger('quantity');
            $table->decimal('unit_cost', 19, 4)->nullable();
            $table->foreign(['sale_item_id', 'warehouse_id', 'product_id'], 'sale_allocation_item_fk')
                ->references(['id', 'warehouse_id', 'product_id'])->on('sale_items')->restrictOnDelete();
            $table->foreign(['inventory_batch_id', 'warehouse_id', 'product_id'], 'sale_allocation_batch_fk')
                ->references(['id', 'warehouse_id', 'product_id'])->on('inventory_batches')->restrictOnDelete();
            $table->unique(['sale_item_id', 'inventory_batch_id'], 'sale_batch_unique');
            $table->index('inventory_batch_id');
        });
        Schema::create('sale_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_id')->constrained()->restrictOnDelete();
            $table->string('method');
            $table->decimal('amount', 19, 2);
            $table->decimal('cash_tendered', 19, 2)->nullable();
            $table->decimal('change_given', 19, 2)->nullable();
            $table->string('normalized_external_reference')->nullable();
            $table->timestampTz('paid_at');
            $table->unique(['method', 'normalized_external_reference'], 'payment_external_reference_unique');
            $table->index('sale_id');
        });
        Schema::create('held_orders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('register_shift_id')->constrained()->restrictOnDelete();
            $table->foreignId('customer_id')->nullable()->constrained()->restrictOnDelete();
            $table->string('reference')->unique();
            $table->string('pricing_mode');
            $table->string('status')->default('held');
            $table->timestampsTz();
            $table->index(['register_shift_id', 'status']);
        });
        Schema::create('held_order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('held_order_id')->constrained()->restrictOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->bigInteger('quantity');
            $table->unique(['held_order_id', 'product_id']);
            $table->index('product_id');
        });
        Schema::create('shift_reconciliations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('register_shift_id')->unique()->constrained()->restrictOnDelete();
            $table->decimal('expected_cash', 19, 2);
            $table->decimal('counted_cash', 19, 2);
            $table->text('closing_remarks')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestampTz('reviewed_at')->nullable();
            $table->text('review_remarks')->nullable();
            $table->timestampsTz();
        });
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('CREATE UNIQUE INDEX one_open_shift_per_register ON register_shifts (register_id) WHERE closed_at IS NULL');
            DB::statement('CREATE UNIQUE INDEX one_open_shift_per_cashier ON register_shifts (cashier_id) WHERE closed_at IS NULL');
            DB::statement('ALTER TABLE register_shifts ADD CONSTRAINT shift_cash_time_valid CHECK (opening_cash >= 0 AND (closed_at IS NULL OR closed_at >= opened_at))');
            DB::statement("ALTER TABLE cash_movements ADD CONSTRAINT cash_movement_valid CHECK (amount > 0 AND type IN ('cash_in', 'cash_out'))");
            DB::statement("ALTER TABLE sales ADD CONSTRAINT sale_totals_valid CHECK (subtotal >= 0 AND discount_total >= 0 AND discount_total <= subtotal AND tax_total >= 0 AND grand_total = subtotal - discount_total + tax_total AND pricing_mode IN ('retail', 'wholesale'))");
            DB::statement('ALTER TABLE sale_items ADD CONSTRAINT sale_item_values_valid CHECK (quantity > 0 AND unit_price > 0 AND line_total = quantity * unit_price)');
            DB::statement('ALTER TABLE sale_item_allocations ADD CONSTRAINT sale_allocation_values_valid CHECK (quantity > 0 AND (unit_cost IS NULL OR unit_cost >= 0))');
            DB::statement("ALTER TABLE sale_payments ADD CONSTRAINT sale_payment_valid CHECK (amount > 0 AND ((method = 'cash' AND normalized_external_reference IS NULL AND cash_tendered IS NOT NULL AND change_given IS NOT NULL AND change_given >= 0 AND cash_tendered = amount + change_given) OR (method IN ('card', 'gcash', 'maya') AND normalized_external_reference IS NOT NULL AND length(trim(normalized_external_reference)) > 0 AND cash_tendered IS NULL AND change_given IS NULL)))");
            DB::statement("ALTER TABLE held_orders ADD CONSTRAINT held_order_mode_valid CHECK (pricing_mode IN ('retail', 'wholesale'))");
            DB::statement('ALTER TABLE held_order_items ADD CONSTRAINT held_quantity_positive CHECK (quantity > 0)');
            DB::statement('ALTER TABLE shift_reconciliations ADD CONSTRAINT reconciliation_cash_valid CHECK (expected_cash >= 0 AND counted_cash >= 0)');
        }
    }

    public function down(): void
    {
        foreach (['shift_reconciliations', 'held_order_items', 'held_orders', 'sale_payments', 'sale_item_allocations', 'sale_items', 'sales', 'cash_movements', 'register_shifts', 'customers'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
