<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('suppliers', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('name');
            foreach (['tin', 'contact_name', 'phone', 'email', 'payment_terms'] as $field) {
                $table->string($field)->nullable();
            }
            $table->text('address')->nullable();
            $table->text('remarks')->nullable();
            $table->unsignedInteger('lead_time_days')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestampsTz();
        });
        Schema::create('supplier_products', function (Blueprint $table) {
            $table->foreignId('supplier_id')->constrained()->restrictOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->primary(['supplier_id', 'product_id']);
            $table->index('product_id');
        });
        Schema::create('purchase_requests', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('warehouse_id')->constrained()->restrictOnDelete();
            $table->foreignId('requested_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('status')->default('pending_approval');
            $table->text('reason');
            $table->text('review_remarks')->nullable();
            $table->timestampTz('reviewed_at')->nullable();
            $table->timestampsTz();
            $table->unique(['id', 'warehouse_id']);
            $table->index(['warehouse_id', 'status']);
        });
        Schema::create('purchase_request_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('purchase_request_id')->constrained()->restrictOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->bigInteger('quantity');
            $table->unique(['purchase_request_id', 'product_id']);
            $table->index('product_id');
        });
        Schema::create('purchase_orders', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('purchase_request_id')->unique();
            $table->foreignId('destination_warehouse_id')->constrained('warehouses')->restrictOnDelete();
            $table->foreignId('supplier_id')->constrained()->restrictOnDelete();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('status')->default('pending_approval');
            $table->timestampTz('approved_at')->nullable();
            $table->timestampsTz();
            $table->foreign(['purchase_request_id', 'destination_warehouse_id'], 'po_request_warehouse_fk')
                ->references(['id', 'warehouse_id'])->on('purchase_requests')->restrictOnDelete();
            $table->index(['destination_warehouse_id', 'status']);
            $table->index('supplier_id');
            $table->unique(['id', 'supplier_id']);
        });
        Schema::create('purchase_order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('purchase_order_id')->constrained()->restrictOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->bigInteger('ordered_qty');
            $table->decimal('unit_cost', 19, 4);
            $table->unique(['purchase_order_id', 'product_id']);
            $table->unique(['id', 'purchase_order_id']);
            $table->index('product_id');
        });
        Schema::create('goods_receipts', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('purchase_order_id');
            $table->foreignId('supplier_id');
            $table->foreignId('received_by')->constrained('users')->restrictOnDelete();
            $table->string('delivery_reference');
            $table->text('remarks')->nullable();
            $table->timestampTz('received_at');
            $table->foreign(['purchase_order_id', 'supplier_id'], 'receipt_order_supplier_fk')
                ->references(['id', 'supplier_id'])->on('purchase_orders')->restrictOnDelete();
            $table->unique(['supplier_id', 'delivery_reference']);
            $table->unique(['id', 'purchase_order_id']);
            $table->index('purchase_order_id');
        });
        Schema::create('goods_receipt_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('goods_receipt_id');
            $table->foreignId('purchase_order_item_id');
            $table->foreignId('purchase_order_id');
            $table->bigInteger('delivered_qty');
            $table->bigInteger('rejected_qty')->default(0);
            $table->bigInteger('received_qty');
            $table->decimal('unit_cost', 19, 4);
            $table->string('lot_number')->nullable();
            $table->date('expiration_date')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->foreign(['goods_receipt_id', 'purchase_order_id'], 'receipt_item_header_fk')
                ->references(['id', 'purchase_order_id'])->on('goods_receipts')->restrictOnDelete();
            $table->foreign(['purchase_order_item_id', 'purchase_order_id'], 'receipt_item_order_fk')
                ->references(['id', 'purchase_order_id'])->on('purchase_order_items')->restrictOnDelete();
            $table->unique(['id', 'goods_receipt_id']);
            $table->unique(['goods_receipt_id', 'purchase_order_item_id']);
            $table->index('purchase_order_item_id');
        });
        Schema::create('purchase_returns', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('goods_receipt_id')->constrained()->restrictOnDelete();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('status')->default('draft');
            $table->text('reason');
            $table->timestampTz('posted_at')->nullable();
            $table->timestampsTz();
            $table->unique(['id', 'goods_receipt_id']);
            $table->index('goods_receipt_id');
        });
        Schema::create('purchase_return_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('purchase_return_id');
            $table->foreignId('goods_receipt_item_id');
            $table->foreignId('goods_receipt_id');
            $table->bigInteger('quantity');
            $table->foreign(['purchase_return_id', 'goods_receipt_id'], 'purchase_return_header_fk')
                ->references(['id', 'goods_receipt_id'])->on('purchase_returns')->restrictOnDelete();
            $table->foreign(['goods_receipt_item_id', 'goods_receipt_id'], 'purchase_return_receipt_fk')
                ->references(['id', 'goods_receipt_id'])->on('goods_receipt_items')->restrictOnDelete();
            $table->unique(['purchase_return_id', 'goods_receipt_item_id'], 'purchase_return_line_unique');
            $table->index('goods_receipt_item_id');
        });
        Schema::table('inventory_batches', function (Blueprint $table) {
            $table->foreign('goods_receipt_item_id')->references('id')->on('goods_receipt_items')->restrictOnDelete();
        });
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE suppliers ADD CONSTRAINT supplier_lead_time_valid CHECK (lead_time_days IS NULL OR lead_time_days >= 0)');
            DB::statement('ALTER TABLE purchase_request_items ADD CONSTRAINT pr_quantity_positive CHECK (quantity > 0)');
            DB::statement('ALTER TABLE purchase_order_items ADD CONSTRAINT po_quantity_cost_valid CHECK (ordered_qty > 0 AND unit_cost >= 0)');
            DB::statement('ALTER TABLE goods_receipt_items ADD CONSTRAINT receipt_quantities_valid CHECK (delivered_qty > 0 AND rejected_qty >= 0 AND rejected_qty <= delivered_qty AND received_qty = delivered_qty - rejected_qty AND unit_cost >= 0 AND (rejected_qty = 0 OR (rejection_reason IS NOT NULL AND length(trim(rejection_reason)) > 0)))');
            DB::statement('ALTER TABLE purchase_return_items ADD CONSTRAINT purchase_return_quantity_positive CHECK (quantity > 0)');
        }
    }

    public function down(): void
    {
        Schema::table('inventory_batches', function (Blueprint $table) {
            $table->dropForeign(['goods_receipt_item_id']);
        });
        foreach (['purchase_return_items', 'purchase_returns', 'goods_receipt_items', 'goods_receipts', 'purchase_order_items', 'purchase_orders', 'purchase_request_items', 'purchase_requests', 'supplier_products', 'suppliers'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
