<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Absen GPS tentor menyimpan id lokasi bimbel yang menjadi sasaran, sehingga statistik lokasi
 * tidak lagi bergantung pada nama (hilang bila lokasi diganti nama). Hanya menambah kolom.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('academic.tentor_attendances', function (Blueprint $table) {
            $table->uuid('target_location_id')->nullable();
            $table->foreign('target_location_id')->references('id')->on('academic.learning_locations')->nullOnDelete();
            $table->index('target_location_id', 'idx_tentor_attendances_target_location');
        });

        $this->backfill();
    }

    public function down(): void
    {
        Schema::table('academic.tentor_attendances', function (Blueprint $table) {
            $table->dropIndex('idx_tentor_attendances_target_location');
            $table->dropForeign(['target_location_id']);
            $table->dropColumn('target_location_id');
        });
    }

    /**
     * Mengaitkan absen lama. Hanya bila tepat satu lokasi yang cocok:
     * 1. nama sama dengan label absen, lalu
     * 2. titik sasaran sama persis (menangkap absen sebelum lokasi diganti nama),
     *    kecuali sasaran rumah siswa / lokasi sementara.
     */
    public function backfill(): void
    {
        DB::statement("
            UPDATE academic.tentor_attendances a SET target_location_id = l.id
            FROM academic.learning_locations l
            WHERE a.target_location_id IS NULL
              AND a.target_label IN (l.location_name, l.location_name || ' (titik belum diatur)')
              AND (SELECT count(*) FROM academic.learning_locations x WHERE x.location_name = l.location_name) = 1
        ");

        DB::statement("
            UPDATE academic.tentor_attendances a SET target_location_id = l.id
            FROM academic.learning_locations l
            WHERE a.target_location_id IS NULL
              AND a.target_latitude = l.latitude AND a.target_longitude = l.longitude
              AND a.target_label NOT LIKE 'Rumah %' AND a.target_label NOT LIKE 'Lokasi sementara:%'
              AND (SELECT count(*) FROM academic.learning_locations x
                   WHERE x.latitude = l.latitude AND x.longitude = l.longitude) = 1
        ");
    }
};
