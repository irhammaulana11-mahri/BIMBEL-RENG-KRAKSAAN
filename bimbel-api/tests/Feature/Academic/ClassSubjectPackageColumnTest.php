<?php

namespace Tests\Feature\Academic;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/**
 * DB-007: kolom class_subjects.package_subject_id dihapus; mapel kelas tidak bergantung pada paket.
 */
class ClassSubjectPackageColumnTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
    }

    public function test_mapel_bisa_dipasang_ke_kelas_tanpa_paket_lalu_ikut_terduplikasi(): void {
        $admin = $this->tokenFor($this->f['admin']);
        $this->assertNull(DB::table('academic.classes')->where('id', $this->f['cA'])->value('package_id'));

        $this->insert('master.tentor_subjects', ['tentor_id' => $this->f['tA'], 'subject_id' => $this->f['subject']], false);

        // package_subject_id dari web versi lama diabaikan, bukan ditolak
        $this->api('PUT', "/admin/classes/{$this->f['cA']}/subjects", $admin, [
            'subjects' => [['subject_id' => $this->f['subject'], 'tentor_id' => $this->f['tA'], 'package_subject_id' => null]],
        ])->assertOk()->assertJsonMissingPath('data.class_subjects.0.package_subject_id');

        $this->assertSame(1, DB::table('academic.class_subjects')->where('class_id', $this->f['cA'])->count());

        $copy = $this->api('POST', "/admin/classes/{$this->f['cA']}/duplicate", $admin)->assertSuccessful()->json('data.id');

        $this->assertSame($this->f['subject'], DB::table('academic.class_subjects')->where('class_id', $copy)->value('subject_id'));
    }

    public function test_kolom_sudah_tidak_ada(): void {
        $this->assertFalse(Schema::hasColumn('academic.class_subjects', 'package_subject_id'));
    }

    // DDL PostgreSQL ikut transaksi test, jadi dibatalkan setelah test selesai
    public function test_migration_bisa_dibalik_dan_diisi_ulang_dari_paket_kelas(): void {
        $package = $this->insert('website.packages', ['package_code' => 'UJI', 'package_name' => 'Paket Uji', 'default_price' => 200000]);
        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['package_id' => $package]);
        $this->insert('academic.class_subjects', ['class_id' => $this->f['cA'], 'subject_id' => $this->f['subject']]);
        $migration = require database_path('migrations/2026_12_04_000000_drop_class_subjects_package_subject_id.php');

        $migration->down();
        $this->assertSame($package, DB::table('academic.class_subjects')->where('class_id', $this->f['cA'])->value('package_subject_id'));

        $migration->up();
        $this->assertFalse(Schema::hasColumn('academic.class_subjects', 'package_subject_id'));
    }
}
