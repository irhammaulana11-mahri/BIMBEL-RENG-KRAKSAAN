<?php

namespace Tests\Feature\Regression;

use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/**
 * DB-006: pasangan relasi dan satu akun = satu profil dijaga database.
 */
class UniquePairConstraintTest extends TestCase
{
    use BuildsAuditFixtures;

    private const MIGRATION = 'migrations/2026_12_03_000000_add_unique_pair_constraints.php';

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
    }

    /** Savepoint: pelanggaran constraint tidak boleh meracuni transaksi test. */
    private function assertDuplicateRejected(string $table, array $values, bool $timestamps = true): void {
        try {
            DB::transaction(fn() => $this->insert($table, $values, $timestamps));
            $this->fail("Duplikat diterima di {$table}");
        } catch (UniqueConstraintViolationException) {
            $this->addToAssertionCount(1);
        }
    }

    public function test_pasangan_relasi_tidak_bisa_ganda(): void {
        $this->assertDuplicateRejected('academic.class_students', ['class_id' => $this->f['cA'], 'student_id' => $this->f['sA']]);
        $this->assertDuplicateRejected('master.parent_students', ['parent_id' => $this->f['pA'], 'student_id' => $this->f['sA'], 'created_at' => now()], false);

        // schedule_students hanya punya created_at
        $pair = ['schedule_id' => $this->f['schA'], 'student_id' => $this->f['sA'], 'created_at' => now()];
        $this->insert('academic.schedule_students', $pair, false);
        $this->assertDuplicateRejected('academic.schedule_students', $pair, false);

        $this->insert('master.tentor_subjects', ['tentor_id' => $this->f['tA'], 'subject_id' => $this->f['subject']]);
        $this->assertDuplicateRejected('master.tentor_subjects', ['tentor_id' => $this->f['tA'], 'subject_id' => $this->f['subject']]);
    }

    public function test_satu_akun_hanya_punya_satu_profil(): void {
        $this->assertDuplicateRejected('master.students', ['user_id' => $this->f['suA'], 'nis' => 'UJI-X', 'full_name' => 'Ganda', 'is_active' => true]);
        $this->assertDuplicateRejected('master.tentors', ['user_id' => $this->f['tuA'], 'is_active' => true]);
        $this->assertDuplicateRejected('master.parents', ['user_id' => $this->f['puA'], 'full_name' => 'Ganda']);

        // Profil tanpa akun login boleh lebih dari satu
        $this->insert('master.students', ['user_id' => null, 'nis' => 'UJI-N1', 'full_name' => 'Tanpa Akun 1', 'is_active' => true]);
        $this->insert('master.students', ['user_id' => null, 'nis' => 'UJI-N2', 'full_name' => 'Tanpa Akun 2', 'is_active' => true]);
    }

    public function test_kiriman_id_ganda_lewat_api_tersimpan_satu_kali_tanpa_error(): void {
        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['max_students' => 10]);

        $this->api('PUT', "/admin/classes/{$this->f['cA']}/students", $this->tokenFor($this->f['admin']), [
            'student_ids' => [$this->f['sA'], $this->f['sB'], $this->f['sB']],
        ])->assertOk();

        $this->assertSame(2, DB::table('academic.class_students')->where('class_id', $this->f['cA'])->count());
    }

    public function test_migration_berhenti_bila_sudah_ada_data_ganda_dan_bisa_diulang(): void {
        $migration = require database_path(self::MIGRATION);
        $migration->down();
        $duplicate = $this->insert('academic.class_students', ['class_id' => $this->f['cA'], 'student_id' => $this->f['sA']]);

        try {
            $migration->up();
            $this->fail('Migration berjalan walau ada data ganda');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('academic.class_students', $e->getMessage());
        }

        // Tidak ada data yang dihapus diam-diam
        $this->assertSame(2, DB::table('academic.class_students')->where('class_id', $this->f['cA'])->count());
        DB::table('academic.class_students')->where('id', $duplicate)->delete();
        $migration->up();
        $this->assertDuplicateRejected('academic.class_students', ['class_id' => $this->f['cA'], 'student_id' => $this->f['sA']]);
    }
}
