<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Rapor terbit per semester. Baris lama (bulanan) tetap ada sebagai MONTH.
     * Baris SEMESTER: period_year = tahun awal tahun ajaran, term = GANJIL/GENAP, tanpa period_month.
     */
    public function up(): void
    {
        DB::statement("ALTER TABLE academic.progress_reports
            ADD COLUMN period_type VARCHAR(10) NOT NULL DEFAULT 'MONTH',
            ADD COLUMN term VARCHAR(10),
            ALTER COLUMN period_month DROP NOT NULL");
        DB::statement("ALTER TABLE academic.progress_reports ADD CONSTRAINT progress_reports_period_check CHECK (
            (period_type = 'MONTH' AND period_month IS NOT NULL AND term IS NULL)
            OR (period_type = 'SEMESTER' AND period_month IS NULL AND term IS NOT NULL AND term IN ('GANJIL', 'GENAP')))");
        DB::statement('ALTER TABLE academic.progress_reports DROP CONSTRAINT uq_progress_reports_student_class_period');
        DB::statement("CREATE UNIQUE INDEX uq_progress_reports_month ON academic.progress_reports
            (student_id, class_id, period_year, period_month) WHERE period_type = 'MONTH'");
        DB::statement("CREATE UNIQUE INDEX uq_progress_reports_semester ON academic.progress_reports
            (student_id, class_id, period_year, term) WHERE period_type = 'SEMESTER'");
    }

    public function down(): void
    {
        // Rapor semester tidak punya tempat di skema lama; jangan hapus diam-diam
        if (DB::table('academic.progress_reports')->where('period_type', 'SEMESTER')->exists()) {
            throw new RuntimeException('Migrasi tidak dapat dibatalkan: masih ada rapor semester yang akan hilang.');
        }
        DB::statement('DROP INDEX academic.uq_progress_reports_month');
        DB::statement('DROP INDEX academic.uq_progress_reports_semester');
        DB::statement('ALTER TABLE academic.progress_reports DROP CONSTRAINT progress_reports_period_check');
        DB::statement('ALTER TABLE academic.progress_reports DROP COLUMN period_type, DROP COLUMN term, ALTER COLUMN period_month SET NOT NULL');
        DB::statement('ALTER TABLE academic.progress_reports ADD CONSTRAINT uq_progress_reports_student_class_period UNIQUE (student_id, class_id, period_year, period_month)');
    }
};
