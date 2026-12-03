<?php

namespace Tests\Feature\Academic;

use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/**
 * Ujian dan materi hanya boleh dipasang pada sesi bila sejenjang dengan kelas sesi. Ujian: kelas itu sasaran ujian, atau
 * jenjangnya sama dengan jenjang kelas sasaran (tanpa sasaran tetap boleh). Materi: jenjang kurikulumnya sama dengan
 * jenjang kelas sesi. Bila data jenjang tidak ada, tidak diblokir.
 */
class SessionLevelEligibilityTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
        foreach (['sd1' => 'SD 1', 'smp1' => 'SMP 1'] as $k => $name) {
            $this->f[$k] = $this->insert('master.education_levels', ['level_code' => $k, 'education_level' => $name, 'grade_level' => '1', 'display_name' => $name, 'is_active' => true]);
        }
        // Kelas sesi (cA) = SD 1; kelas lain sejenjang dan kelas jenjang berbeda
        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['education_level_id' => $this->f['sd1']]);
        $this->f['sameLevel'] = $this->insert('academic.classes', ['name' => 'Kelas SD lain', 'class_type' => 'REGULER', 'education_level_id' => $this->f['sd1'], 'is_active' => true]);
        $this->f['otherLevel'] = $this->insert('academic.classes', ['name' => 'Kelas SMP', 'class_type' => 'REGULER', 'education_level_id' => $this->f['smp1'], 'is_active' => true]);
        $this->f['noLevel'] = $this->insert('academic.classes', ['name' => 'Kelas tanpa jenjang', 'class_type' => 'REGULER', 'is_active' => true]);
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssA'])->update(['status' => 'IN_PROGRESS']);
    }

    private function exam(string $title, array $classKeys): string {
        $id = $this->insert('exam.exams', ['subject_id' => $this->f['subject'], 'title' => $title, 'status' => 'PUBLISHED']);
        $this->insert('exam.questions', ['exam_id' => $id, 'question' => 'Soal']);
        foreach ($classKeys as $k) $this->insert('exam.exam_classes', ['exam_id' => $id, 'class_id' => $this->f[$k]]);
        return $id;
    }

    private function attach(string $examId) {
        return $this->api('POST', "/tentor/sessions/{$this->f['ssA']}/activities", $this->tokenFor($this->f['tuA']),
            ['type' => 'EXAM', 'title' => 'Ujian', 'activityable_id' => $examId, 'start_time' => '15:00', 'end_time' => '15:30']);
    }

    public function test_ujian_sejenjang_atau_untuk_kelas_sendiri_atau_tanpa_sasaran_boleh_dipasang(): void {
        foreach ([
            'kelas sendiri' => ['cA'], 'kelas lain sejenjang' => ['sameLevel'], 'campuran jenjang yang memuat SD' => ['otherLevel', 'sameLevel'],
            'tanpa kelas sasaran' => [], 'sasaran tanpa data jenjang' => ['noLevel'],
        ] as $label => $classes) {
            $this->assertContains($this->attach($this->exam($label, $classes))->getStatusCode(), [200, 201], $label);
        }
    }

    public function test_ujian_untuk_jenjang_lain_ditolak(): void {
        $before = DB::table('academic.session_activities')->count();
        $this->attach($this->exam('SMP', ['otherLevel']))->assertStatus(422)->assertJsonValidationErrors('activityable_id');
        $this->assertSame($before, DB::table('academic.session_activities')->count());
    }

    public function test_daftar_pilihan_tentor_hanya_ujian_yang_boleh_dipasang(): void {
        $ok = $this->exam('Boleh', ['sameLevel']);
        $free = $this->exam('Bebas', []);
        $no = $this->exam('Jenjang lain', ['otherLevel']);

        $ids = collect($this->api('GET', "/tentor/sessions/{$this->f['ssA']}/reference-data", $this->tokenFor($this->f['tuA']))->assertOk()->json('data.exams'))->pluck('id');
        $this->assertTrue($ids->contains($ok));
        $this->assertTrue($ids->contains($free));
        $this->assertFalse($ids->contains($no));
    }

    public function test_kelas_sesi_tanpa_jenjang_tidak_diblokir(): void {
        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['education_level_id' => null]);
        $this->assertContains($this->attach($this->exam('SMP', ['otherLevel']))->getStatusCode(), [200, 201]);
    }

    public function test_aktivitas_ujian_lama_tetap_bisa_diubah_judulnya(): void {
        // Terpasang sebelum aturan ini (disisipkan langsung): mengubah judul tidak boleh terblokir, mengganti ke ujian jenjang lain tetap ditolak
        $old = $this->exam('Lama SMP', ['otherLevel']);
        $activity = $this->insert('academic.session_activities', ['schedule_session_id' => $this->f['ssA'], 'activity_type' => 'EXAM', 'title' => 'Lama',
            'activityable_type' => 'exam', 'activityable_id' => $old, 'display_order' => 1, 'status' => 'DRAFT']);
        $admin = $this->tokenFor($this->f['admin']);

        $this->api('PUT', "/admin/session-activities/$activity", $admin, ['title' => 'Judul baru'])->assertSuccessful();
        $this->assertSame('Judul baru', DB::table('academic.session_activities')->where('id', $activity)->value('title'));
        $this->api('PUT', "/admin/session-activities/$activity", $admin, ['activityable_id' => $this->exam('Ganti SMP', ['otherLevel'])])
            ->assertStatus(422)->assertJsonValidationErrors('activityable_id');
    }

    // ----- materi (jenjang ada di kurikulum)

    private function material(string $levelKey): string {
        $curriculum = $this->insert('academic.curriculums', ['subject_id' => $this->f['subject'], 'title' => "Kurikulum $levelKey " . uniqid(), 'education_level_id' => $this->f[$levelKey], 'is_active' => true]);
        return $this->insert('academic.materials', ['curriculum_id' => $curriculum, 'title' => "Materi $levelKey", 'is_active' => true]);
    }

    private function attachMaterial(string $materialId, string $type = 'MATERIAL') {
        return $this->api('POST', "/tentor/sessions/{$this->f['ssA']}/activities", $this->tokenFor($this->f['tuA']),
            ['type' => $type, 'title' => 'Materi', 'activityable_id' => $materialId, 'start_time' => '15:00', 'end_time' => '15:30']);
    }

    public function test_materi_sejenjang_boleh_dan_jenjang_lain_ditolak(): void {
        $this->assertContains($this->attachMaterial($this->material('sd1'))->getStatusCode(), [200, 201]);

        $before = DB::table('academic.session_activities')->count();
        $res = $this->attachMaterial($this->material('smp1'))->assertStatus(422)->assertJsonValidationErrors('activityable_id');
        $this->assertStringContainsString('jenjang lain', $res->getContent());
        $this->assertSame($before, DB::table('academic.session_activities')->count());
    }

    public function test_review_boleh_memakai_materi_jenjang_lain(): void {
        $this->assertContains($this->attachMaterial($this->material('smp1'), 'REVIEW')->getStatusCode(), [200, 201]);
    }

    public function test_review_tetap_harus_materi_mapel_yang_sama(): void {
        $other = $this->insert('master.subjects', ['code' => 'LAIN', 'name' => 'Mapel Lain']);
        $curriculum = $this->insert('academic.curriculums', ['subject_id' => $other, 'title' => 'Kurikulum mapel lain', 'education_level_id' => $this->f['sd1'], 'is_active' => true]);
        $material = $this->insert('academic.materials', ['curriculum_id' => $curriculum, 'title' => 'Materi mapel lain', 'is_active' => true]);

        $this->attachMaterial($material, 'REVIEW')->assertStatus(422)->assertJsonValidationErrors('activityable_id');
    }

    public function test_review_tidak_bisa_dipakai_melompati_batas_dengan_mengubah_jenis(): void {
        $this->attachMaterial($this->material('smp1'), 'REVIEW')->assertSuccessful();
        $activity = DB::table('academic.session_activities')->where('activity_type', 'REVIEW')->value('id');

        $this->api('PUT', "/admin/session-activities/$activity", $this->tokenFor($this->f['admin']), ['activity_type' => 'MATERIAL'])
            ->assertStatus(422)->assertJsonValidationErrors('activityable_id');
        $this->assertSame('REVIEW', DB::table('academic.session_activities')->where('id', $activity)->value('activity_type'));
    }

    public function test_daftar_review_memuat_semua_jenjang(): void {
        $other = $this->material('smp1');
        $data = $this->api('GET', "/tentor/sessions/{$this->f['ssA']}/reference-data", $this->tokenFor($this->f['tuA']))->assertOk()->json('data');

        $this->assertStringContainsString($other, json_encode($data['review_curriculums']));
        $this->assertStringNotContainsString($other, json_encode($data['curriculums']));
    }

    public function test_daftar_materi_tentor_hanya_kurikulum_sejenjang(): void {
        $ok = $this->material('sd1');
        $no = $this->material('smp1');

        $json = json_encode($this->api('GET', "/tentor/sessions/{$this->f['ssA']}/reference-data", $this->tokenFor($this->f['tuA']))->assertOk()->json('data.curriculums'));
        $this->assertStringContainsString($ok, $json);
        $this->assertStringNotContainsString($no, $json);
    }

    public function test_materi_pada_kelas_tanpa_jenjang_tidak_diblokir(): void {
        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['education_level_id' => null]);
        $this->assertContains($this->attachMaterial($this->material('smp1'))->getStatusCode(), [200, 201]);
    }

    public function test_aktivitas_materi_lama_tetap_bisa_diubah_judulnya(): void {
        $old = $this->material('smp1');
        $activity = $this->insert('academic.session_activities', ['schedule_session_id' => $this->f['ssA'], 'activity_type' => 'MATERIAL', 'title' => 'Lama',
            'activityable_type' => 'material', 'activityable_id' => $old, 'display_order' => 1, 'status' => 'DRAFT']);
        $admin = $this->tokenFor($this->f['admin']);

        $this->api('PUT', "/admin/session-activities/$activity", $admin, ['title' => 'Judul baru'])->assertSuccessful();
        $this->api('PUT', "/admin/session-activities/$activity", $admin, ['activityable_id' => $this->material('smp1')])
            ->assertStatus(422)->assertJsonValidationErrors('activityable_id');
    }
}

