<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('paket_umroh', function (Blueprint $table) {
            $table->decimal('harga_quad', 15, 2)->nullable()->after('harga');
            $table->decimal('harga_triple', 15, 2)->nullable()->after('harga_quad');
            $table->decimal('harga_double', 15, 2)->nullable()->after('harga_triple');
        });

        // Seed existing packages with the base 'harga'
        DB::statement('UPDATE paket_umroh SET harga_quad = harga, harga_triple = harga + 2000000, harga_double = harga + 4000000');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('paket_umroh', function (Blueprint $table) {
            $table->dropColumn(['harga_quad', 'harga_triple', 'harga_double']);
        });
    }
};
