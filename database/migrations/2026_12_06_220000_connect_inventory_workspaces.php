<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->boolean('tracks_batches')->default(false);
            $table->bigInteger('reorder_level')->default(0);
        });
        Schema::table('warehouses', fn (Blueprint $table) => $table->text('remarks')->nullable());
        foreach (['stock_movements', 'stock_transfers', 'stock_counts'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->jsonb('workspace_data')->nullable();
                $table->uuid('request_key')->nullable()->unique();
                $table->string('request_hash', 64)->nullable();
            });
        }
        Schema::table('stock_count_items', fn (Blueprint $table) => $table->bigInteger('movement_version')->default(0));
    }

    public function down(): void
    {
        // Retain inventory history and metadata during rollback.
    }
};
