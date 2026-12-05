<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Lokasi pola jadwal dulu tidak pernah tersimpan (nama kolom salah di model).
 * Diisi dari sesi terbaru pola itu; pola yang sudah punya lokasi tidak diubah.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement('
            UPDATE academic.schedules s SET learning_location_id = (
                SELECT x.location_id FROM academic.schedule_sessions x
                WHERE x.schedule_id = s.id AND x.location_id IS NOT NULL
                ORDER BY x.session_date DESC LIMIT 1
            )
            WHERE s.learning_location_id IS NULL
        ');
    }

    public function down(): void
    {
        // Data perbaikan: tidak dikembalikan
    }
};
