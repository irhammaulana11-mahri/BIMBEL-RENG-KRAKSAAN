<?php

namespace Tests\Feature\Academic;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/**
 * Siswa boleh membuka berkas materi jenjang lain HANYA bila materi itu dipakai pada aktivitas REVIEW yang terlihat
 * (bukan draf/batal) di sesi tidak batal milik kelasnya. Tanpa itu, batas jenjang tetap berlaku.
 */
class ReviewMaterialAccessTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
        Storage::fake('local');
        foreach (['sd1' => 'SD 1', 'smp1' => 'SMP 1'] as $k => $name) {
            $this->f[$k] = $this->insert('master.education_levels', ['level_code' => $k, 'education_level' => $name, 'grade_level' => '1', 'display_name' => $name, 'is_active' => true]);
        }
        // Kedua kelas dan siswa SD 1, mapel sama
        foreach (['A', 'B'] as $k) {
            DB::table('academic.classes')->where('id', $this->f["c$k"])->update(['education_level_id' => $this->f['sd1']]);
            $this->insert('academic.class_subjects', ['class_id' => $this->f["c$k"], 'subject_id' => $this->f['subject']]);
        }
        $this->f['old'] = $this->material('smp1', 'lama');
        $this->f['other'] = $this->material('smp1', 'lain');
    }

    private function material(string $levelKey, string $name): string {
        $curriculum = $this->insert('academic.curriculums', ['subject_id' => $this->f['subject'], 'title' => "Kurikulum $name", 'education_level_id' => $this->f[$levelKey], 'is_active' => true]);
        Storage::disk('local')->put("materials/$name.pdf", '%PDF-dummy');
        return $this->insert('academic.materials', ['curriculum_id' => $curriculum, 'title' => "Materi $name", 'file_path' => "materials/$name.pdf", 'is_active' => true]);
    }

    private function activity(string $materialKey, string $session = 'ssA', string $type = 'REVIEW', string $status = 'READY'): string {
        return $this->insert('academic.session_activities', ['schedule_session_id' => $this->f[$session], 'activity_type' => $type, 'title' => 'Aktivitas',
            'activityable_type' => 'material', 'activityable_id' => $this->f[$materialKey], 'display_order' => random_int(1, 9999), 'status' => $status]);
    }

    private function open(string $materialKey, string $user = 'suA'): int {
        return $this->api('GET', "/materials/{$this->f[$materialKey]}/file", $this->tokenFor($this->f[$user]))->getStatusCode();
    }

    public function test_tanpa_review_materi_jenjang_lain_tetap_ditolak(): void {
        $this->assertSame(403, $this->open('old'));
    }

    public function test_review_di_kelasnya_membuka_hanya_materi_itu_dan_hanya_untuk_kelas_itu(): void {
        $this->activity('old');

        $this->assertSame(200, $this->open('old'), 'siswa kelas sesi');
        $this->assertSame(403, $this->open('other'), 'materi jenjang lain yang tidak direview tetap tertutup');
        $this->assertSame(403, $this->open('old', 'suB'), 'siswa kelas lain tidak ikut terbuka');
        $this->assertSame(200, $this->open('old', 'puA'), 'orang tua siswa kelas itu: materi yang dibahas di sesi anaknya');
        $this->assertSame(403, $this->open('old', 'puB'), 'orang tua kelas lain tidak');
    }

    public function test_aktivitas_draf_batal_atau_bukan_review_tidak_membuka_akses(): void {
        $this->activity('old', status: 'DRAFT');
        $this->activity('old', status: 'CANCELLED');
        $this->activity('old', type: 'MATERIAL', status: 'COMPLETED');

        $this->assertSame(403, $this->open('old'));
    }

    public function test_sesi_dibatalkan_tidak_membuka_akses(): void {
        $this->activity('old');
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssA'])->update(['status' => 'CANCELLED']);

        $this->assertSame(403, $this->open('old'));
    }

    public function test_materi_nonaktif_tetap_ditolak_walau_direview(): void {
        $this->activity('old', status: 'COMPLETED');
        $this->assertSame(200, $this->open('old'), 'kontrol');
        DB::table('academic.materials')->where('id', $this->f['old'])->update(['is_active' => false]);

        $this->assertSame(403, $this->open('old'));
    }

    public function test_detail_sesi_siswa_memuat_materi_review_yang_bisa_dibuka(): void {
        $this->activity('old');
        $json = json_encode($this->api('GET', "/student/sessions/{$this->f['ssA']}", $this->tokenFor($this->f['suA']))->assertOk()->json());

        $this->assertStringContainsString($this->f['old'], $json);
        $this->assertSame(200, $this->open('old'));
    }
}
