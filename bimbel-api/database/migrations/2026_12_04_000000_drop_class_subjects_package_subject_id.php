<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * DB-007: package_subject_id tidak dibaca logika mana pun, tabel package_subjects tidak pernah ada,
     * dan isinya hanya salinan classes.package_id. NOT NULL-nya membuat mapel kelas tanpa paket gagal disimpan.
     */
    public function up(): void
    {
        DB::statement('ALTER TABLE academic.class_subjects DROP COLUMN IF EXISTS package_subject_id');
    }

    /** Diisi ulang dari paket kelas. NOT NULL hanya dipasang bila semua baris terisi. */
    public function down(): void
    {
        DB::statement('ALTER TABLE academic.class_subjects ADD COLUMN IF NOT EXISTS package_subject_id uuid');
        DB::statement('UPDATE academic.class_subjects cs SET package_subject_id = c.package_id
            FROM academic.classes c WHERE c.id = cs.class_id');

        if (!DB::table('academic.class_subjects')->whereNull('package_subject_id')->exists()) {
            DB::statement('ALTER TABLE academic.class_subjects ALTER COLUMN package_subject_id SET NOT NULL');
        }
    }
};
