<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Riwayat pindah sesi: jadwal lama tidak hilang saat sesi ditimpa tanggal/jam barunya.
 * Sesi yang dipindah sebelum tabel ini ada tidak punya riwayat.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('academic.session_moves', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('session_id');
            $table->date('from_date');
            $table->time('from_start_time');
            $table->date('to_date');
            $table->time('to_start_time');
            $table->text('reason')->nullable();
            $table->uuid('moved_by')->nullable();
            $table->timestamps();

            $table->foreign('session_id')->references('id')->on('academic.schedule_sessions')->cascadeOnDelete();
            $table->foreign('moved_by')->references('id')->on('master.users')->nullOnDelete();
            $table->index(['session_id', 'created_at'], 'idx_session_moves_session');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('academic.session_moves');
    }
};
