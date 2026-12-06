<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workspace_role_permissions', function (Blueprint $table) {
            $table->string('role')->primary();
            $table->json('paths');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('workspace_role_permissions');
    }
};
