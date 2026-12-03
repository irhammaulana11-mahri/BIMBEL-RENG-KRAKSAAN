<?php

namespace Tests\Feature\Regression;

use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/**
 * Temuan audit integrasi: siswa tanpa orang tua (INT-001), kurikulum tanpa jenjang (INT-002), filter jenjang aktif (INT-003).
 */
class IntegrationFindingsTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
    }

    // Keadaan ini masih bisa ada pada data lama, walau hapus orang tua kini ditolak
    public function test_data_siswa_tanpa_orang_tua_tetap_terbuka(): void {
        $admin = $this->tokenFor($this->f['admin']);
        DB::table('master.parent_students')->where('student_id', $this->f['sA'])->delete();

        $rows = $this->api('GET', '/admin/students', $admin)->assertOk()->json('data');
        $orphan = collect($rows)->firstWhere('id', $this->f['sA']);
        $this->assertNull($orphan['parent']['id']);
        $this->assertNull($orphan['parent']['user']['id']);

        $this->api('GET', "/admin/students/{$this->f['sA']}", $admin)->assertOk();
        $this->api('PUT', "/admin/students/{$this->f['sA']}", $admin, ['full_name' => 'Siswa A Baru'])
            ->assertOk()->assertJsonPath('data.full_name', 'Siswa A Baru');
    }

    public function test_kurikulum_tanpa_jenjang_ditolak_dengan_pesan_validasi(): void {
        $admin = $this->tokenFor($this->f['admin']);
        $body = ['subject_id' => $this->f['subject'], 'title' => 'Bab Satu', 'order_no' => 1];

        $this->api('POST', '/admin/curriculums', $admin, $body)->assertUnprocessable()->assertJsonValidationErrors('education_level_id');
        $this->api('POST', '/admin/curriculums', $admin, $body + ['education_level_id' => ''])->assertUnprocessable();

        $level = $this->insert('master.education_levels', ['level_code' => 'SD6', 'education_level' => 'SD', 'grade_level' => 6, 'display_name' => 'SD Kelas 6']);
        $this->api('POST', '/admin/curriculums', $admin, $body + ['education_level_id' => $level])->assertSuccessful();
    }

    public function test_status_1_menyaring_jenjang_nonaktif(): void {
        $this->insert('master.education_levels', ['level_code' => 'OFF', 'education_level' => 'SD', 'grade_level' => 5, 'display_name' => 'Nonaktif', 'is_active' => false]);

        $codes = collect($this->api('GET', '/admin/education-levels?status=1&per_page=100', $this->tokenFor($this->f['admin']))
            ->assertOk()->json('data'))->pluck('level_code');

        $this->assertNotContains('OFF', $codes);
    }

    public function test_orang_tua_dengan_anak_tanpa_wali_lain_tidak_bisa_dihapus(): void {
        $response = $this->api('DELETE', "/admin/parents/{$this->f['pA']}", $this->tokenFor($this->f['admin']))
            ->assertUnprocessable()->assertJsonValidationErrors('delete');

        $this->assertStringContainsString('Siswa A', $response->json('errors.delete.0'));
        $this->assertDatabaseHas('master.parents', ['id' => $this->f['pA']]);
        $this->assertDatabaseHas('master.users', ['id' => $this->f['puA']]);
        $this->assertDatabaseHas('master.parent_students', ['parent_id' => $this->f['pA'], 'student_id' => $this->f['sA']]);
    }

    public function test_orang_tua_boleh_dihapus_bila_anaknya_masih_punya_wali_lain(): void {
        $this->insert('master.parent_students', ['parent_id' => $this->f['pB'], 'student_id' => $this->f['sA'], 'created_at' => now()], false);

        $this->api('DELETE', "/admin/parents/{$this->f['pA']}", $this->tokenFor($this->f['admin']))->assertOk();

        $this->assertDatabaseMissing('master.parents', ['id' => $this->f['pA']]);
        $this->assertDatabaseHas('master.parent_students', ['parent_id' => $this->f['pB'], 'student_id' => $this->f['sA']]);
    }

    public function test_orang_tua_tanpa_anak_boleh_dihapus(): void {
        $user = $this->makeUser('Ortu Kosong', 'kosong@uji.test', 'orang_tua');
        $parent = $this->insert('master.parents', ['user_id' => $user, 'full_name' => 'Ortu Kosong']);

        $this->api('DELETE', "/admin/parents/$parent", $this->tokenFor($this->f['admin']))->assertOk();

        $this->assertDatabaseMissing('master.users', ['id' => $user]);
    }
}
