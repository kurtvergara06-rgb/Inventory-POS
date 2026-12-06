<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['product_categories', 'brands'] as $name) {
            Schema::create($name, function (Blueprint $table) {
                $table->id();
                $table->string('name')->unique();
                $table->boolean('is_active')->default(true);
                $table->timestampsTz();
            });
        }
        Schema::create('units_of_measure', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('name');
            $table->timestampsTz();
        });
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->string('sku')->unique();
            $table->string('name');
            $table->foreignId('category_id')->constrained('product_categories')->restrictOnDelete();
            $table->foreignId('brand_id')->nullable()->constrained('brands')->restrictOnDelete();
            $table->foreignId('unit_id')->constrained('units_of_measure')->restrictOnDelete();
            $table->text('description')->nullable();
            $table->string('image_path')->nullable();
            $table->boolean('is_active')->default(true);
            $table->boolean('tracks_expiration')->default(false);
            $table->timestampsTz();
            $table->index(['category_id', 'is_active']);
            $table->index('brand_id');
            $table->index('unit_id');
        });
        Schema::create('product_barcodes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->string('barcode')->unique();
            $table->timestampsTz();
            $table->index('product_id');
        });
        Schema::create('product_prices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->unique()->constrained()->restrictOnDelete();
            $table->decimal('retail_price', 19, 2)->nullable();
            $table->decimal('wholesale_price', 19, 2)->nullable();
            $table->bigInteger('wholesale_min_qty')->nullable();
            $table->timestampsTz();
        });
        Schema::create('product_price_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->foreignId('changed_by')->constrained('users')->restrictOnDelete();
            $table->json('old_prices')->nullable();
            $table->json('new_prices');
            $table->text('reason');
            $table->timestampTz('changed_at');
            $table->index(['product_id', 'changed_at']);
            $table->index('changed_by');
        });
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE product_prices ADD CONSTRAINT retail_price_positive CHECK (retail_price IS NULL OR retail_price > 0)');
            DB::statement('ALTER TABLE product_prices ADD CONSTRAINT wholesale_configuration_valid CHECK ((wholesale_price IS NULL AND wholesale_min_qty IS NULL) OR (wholesale_price IS NOT NULL AND wholesale_price > 0 AND wholesale_min_qty IS NOT NULL AND wholesale_min_qty > 0 AND retail_price IS NOT NULL))');
        }
    }

    public function down(): void
    {
        foreach (['product_price_histories', 'product_prices', 'product_barcodes', 'products', 'units_of_measure', 'brands', 'product_categories'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
