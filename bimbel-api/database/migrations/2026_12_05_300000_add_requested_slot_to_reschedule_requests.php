<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Usulan asli pengaju. Kolom proposed_* berisi jadwal yang benar-benar dipakai setelah disetujui,
     * sehingga tanpa kolom ini usulan hilang bila Admin mengubah tanggal/jamnya.
     */
    public function up(): void
    {
        Schema::table('academic.reschedule_requests', function (Blueprint $table) {
            $table->date('requested_date')->nullable();
            $table->time('requested_start_time')->nullable();
            $table->time('requested_end_time')->nullable();
        });

        // Pengajuan lama yang sudah disetujui mungkin sudah diubah Admin, jadi dibiarkan kosong
        DB::statement("
            UPDATE academic.reschedule_requests
            SET requested_date = proposed_date, requested_start_time = proposed_start_time, requested_end_time = proposed_end_time
            WHERE status <> 'APPROVED'
        ");
    }

    public function down(): void
    {
        Schema::table('academic.reschedule_requests', function (Blueprint $table) {
            $table->dropColumn(['requested_date', 'requested_start_time', 'requested_end_time']);
        });
    }
};
