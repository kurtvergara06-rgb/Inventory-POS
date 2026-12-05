<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('inventory_balances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('warehouse_id')->constrained()->restrictOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->bigInteger('quantity_on_hand')->default(0);
            $table->bigInteger('reorder_level')->default(0);
            $table->timestampsTz();
            $table->unique(['warehouse_id', 'product_id']);
            $table->index('product_id');
        });
        Schema::create('inventory_batches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('warehouse_id')->constrained()->restrictOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            // Receipt relationship is added after purchasing tables exist.
            $table->unsignedBigInteger('goods_receipt_item_id')->nullable();
            $table->foreignId('source_batch_id')->nullable()->constrained('inventory_batches')->restrictOnDelete();
            $table->string('lot_number')->nullable();
            $table->bigInteger('received_qty');
            $table->bigInteger('remaining_qty');
            $table->decimal('unit_cost', 19, 4)->nullable();
            $table->timestampTz('received_at');
            $table->date('expiration_date')->nullable();
            $table->unique(['id', 'warehouse_id', 'product_id']);
            $table->index(['warehouse_id', 'product_id', 'expiration_date', 'received_at'], 'inventory_batch_picking_idx');
            $table->index('product_id');
            $table->index('goods_receipt_item_id');
            $table->index('source_batch_id');
        });
        Schema::create('stock_transfers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('source_warehouse_id')->constrained('warehouses')->restrictOnDelete();
            $table->foreignId('destination_warehouse_id')->constrained('warehouses')->restrictOnDelete();
            $table->string('reference')->unique();
            $table->string('status')->default('draft');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->foreignId('dispatched_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->foreignId('received_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestampTz('dispatched_at')->nullable();
            $table->timestampTz('received_at')->nullable();
            $table->timestampsTz();
            $table->index(['source_warehouse_id', 'status']);
            $table->index(['destination_warehouse_id', 'status']);
        });
        Schema::create('stock_transfer_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stock_transfer_id')->constrained()->restrictOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->bigInteger('quantity');
            $table->unique(['stock_transfer_id', 'product_id']);
            $table->index('product_id');
        });
        Schema::create('stock_counts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('warehouse_id')->constrained()->restrictOnDelete();
            $table->string('reference')->unique();
            $table->string('status')->default('draft');
            $table->foreignId('counted_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestampTz('submitted_at')->nullable();
            $table->timestampTz('reviewed_at')->nullable();
            $table->text('review_remarks')->nullable();
            $table->timestampsTz();
            $table->index(['warehouse_id', 'status']);
        });
        Schema::create('stock_count_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stock_count_id')->constrained()->restrictOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->bigInteger('expected_qty');
            $table->bigInteger('actual_qty');
            $table->text('reason')->nullable();
            $table->unique(['stock_count_id', 'product_id']);
            $table->index('product_id');
        });
        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('warehouse_id')->constrained()->restrictOnDelete();
            $table->string('reference')->unique();
            $table->string('type');
            $table->string('status')->default('draft');
            $table->foreignId('stock_transfer_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('stock_count_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestampTz('posted_at')->nullable();
            $table->text('reason')->nullable();
            $table->timestampsTz();
            $table->unique(['id', 'warehouse_id']);
            $table->unique(['stock_transfer_id', 'type']);
            $table->unique('stock_count_id');
            $table->index(['warehouse_id', 'posted_at']);
        });
        Schema::create('stock_movement_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stock_movement_id');
            $table->foreignId('warehouse_id');
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->bigInteger('signed_quantity');
            $table->foreign(['stock_movement_id', 'warehouse_id'], 'movement_item_warehouse_fk')
                ->references(['id', 'warehouse_id'])->on('stock_movements')->restrictOnDelete();
            $table->unique(['id', 'warehouse_id', 'product_id'], 'movement_item_identity_unique');
            $table->unique(['stock_movement_id', 'product_id']);
            $table->index('product_id');
        });
        Schema::create('stock_movement_allocations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stock_movement_item_id');
            $table->foreignId('inventory_batch_id');
            $table->foreignId('warehouse_id');
            $table->foreignId('product_id');
            $table->bigInteger('signed_quantity');
            $table->foreign(['stock_movement_item_id', 'warehouse_id', 'product_id'], 'allocation_movement_identity_fk')
                ->references(['id', 'warehouse_id', 'product_id'])->on('stock_movement_items')->restrictOnDelete();
            $table->foreign(['inventory_batch_id', 'warehouse_id', 'product_id'], 'allocation_batch_identity_fk')
                ->references(['id', 'warehouse_id', 'product_id'])->on('inventory_batches')->restrictOnDelete();
            $table->unique(['stock_movement_item_id', 'inventory_batch_id'], 'movement_batch_unique');
            $table->index('inventory_batch_id');
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE inventory_balances ADD CONSTRAINT balance_nonnegative CHECK (quantity_on_hand >= 0 AND reorder_level >= 0)');
            DB::statement('ALTER TABLE inventory_batches ADD CONSTRAINT batch_quantity_valid CHECK (received_qty > 0 AND remaining_qty >= 0 AND remaining_qty <= received_qty AND (unit_cost IS NULL OR unit_cost >= 0))');
            DB::statement('ALTER TABLE stock_transfers ADD CONSTRAINT transfer_distinct_warehouses CHECK (source_warehouse_id <> destination_warehouse_id)');
            DB::statement('ALTER TABLE stock_transfer_items ADD CONSTRAINT transfer_quantity_positive CHECK (quantity > 0)');
            DB::statement('ALTER TABLE stock_count_items ADD CONSTRAINT count_quantities_nonnegative CHECK (expected_qty >= 0 AND actual_qty >= 0)');
            DB::statement('ALTER TABLE stock_movement_items ADD CONSTRAINT movement_quantity_nonzero CHECK (signed_quantity <> 0)');
            DB::statement('ALTER TABLE stock_movement_allocations ADD CONSTRAINT allocation_quantity_nonzero CHECK (signed_quantity <> 0)');
            DB::statement("CREATE UNIQUE INDEX one_pending_count_per_warehouse ON stock_counts (warehouse_id) WHERE status = 'pending'");
        }
    }

    public function down(): void
    {
        foreach (['stock_movement_allocations', 'stock_movement_items', 'stock_movements', 'stock_count_items', 'stock_counts', 'stock_transfer_items', 'stock_transfers', 'inventory_batches', 'inventory_balances'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
