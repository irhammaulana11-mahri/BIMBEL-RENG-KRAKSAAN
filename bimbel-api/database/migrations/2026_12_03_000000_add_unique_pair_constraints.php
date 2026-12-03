<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * DB-006: pasangan relasi tidak boleh ganda, dan satu akun login hanya punya satu profil per jenis.
     * Kolom user_id yang NULL (profil tanpa akun) tetap boleh lebih dari satu.
     * nama constraint => [tabel, kolom]
     */
    private const CONSTRAINTS = [
        'uq_class_students_pair'    => ['academic.class_students', ['class_id', 'student_id']],
        'uq_schedule_students_pair' => ['academic.schedule_students', ['schedule_id', 'student_id']],
        'uq_parent_students_pair'   => ['master.parent_students', ['parent_id', 'student_id']],
        'uq_tentor_subjects_pair'   => ['master.tentor_subjects', ['tentor_id', 'subject_id']],
        'uq_students_user'          => ['master.students', ['user_id']],
        'uq_tentors_user'           => ['master.tentors', ['user_id']],
        'uq_parents_user'           => ['master.parents', ['user_id']],
    ];

    public function up(): void
    {
        // Diperiksa semua lebih dulu. Data tidak dihapus otomatis: baris mana yang benar harus diputuskan Admin.
        $duplicates = [];
        foreach (self::CONSTRAINTS as [$table, $columns]) {
            $list = implode(', ', $columns);
            $filled = implode(' and ', array_map(fn($c) => "{$c} is not null", $columns));
            $count = DB::selectOne("select count(*) as n from (select 1 from {$table} where {$filled} group by {$list} having count(*) > 1) d")->n;
            if ($count > 0) $duplicates[] = "{$table} ({$list}): {$count} kelompok ganda";
        }

        if ($duplicates) {
            throw new \RuntimeException('Migration dibatalkan, ada data ganda yang harus dirapikan dulu: ' . implode('; ', $duplicates));
        }

        foreach (self::CONSTRAINTS as $name => [$table, $columns]) {
            DB::statement("alter table {$table} add constraint {$name} unique (" . implode(', ', $columns) . ')');
        }
    }

    public function down(): void
    {
        foreach (self::CONSTRAINTS as $name => [$table]) {
            DB::statement("alter table {$table} drop constraint if exists {$name}");
        }
    }
};
