<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pengeluaran', function (Blueprint $table) {
            $table->foreignId('pengajuan_id')->nullable()->constrained('pengajuan_perlengkapans')->nullOnDelete();
            $table->foreignId('bonus_agent_id')->nullable()->constrained('bonus_agent')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('pengeluaran', function (Blueprint $table) {
            $table->dropForeign(['pengajuan_id']);
            $table->dropForeign(['bonus_agent_id']);
            $table->dropColumn(['pengajuan_id', 'bonus_agent_id']);
        });
    }
};
