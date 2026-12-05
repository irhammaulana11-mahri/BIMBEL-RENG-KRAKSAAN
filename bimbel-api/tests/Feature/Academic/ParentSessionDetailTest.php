<?php

namespace Tests\Feature\Academic;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/**
 * Orang tua membuka materi yang dibahas di sesi kelas anaknya: hanya materi aktif pada aktivitas terlihat
 * (bukan draf/batal) di sesi tidak batal milik kelas anaknya sendiri.
 */
class ParentSessionDetailTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        Storage::fake('local');
        $level = $this->insert('master.education_levels', ['level_code' => 'uji', 'education_level' => 'Uji 1', 'grade_level' => '1', 'display_name' => 'Uji 1', 'is_active' => true]);
        $curriculum = $this->insert('academic.curriculums', ['subject_id' => $this->f['subject'], 'title' => 'Bab 1', 'education_level_id' => $level, 'is_active' => true]);
        foreach (['dibahas', 'lain'] as $i => $name) {
            Storage::disk('local')->put("materials/$name.pdf", '%PDF-dummy');
            $this->f[$name] = $this->insert('academic.materials', ['curriculum_id' => $curriculum, 'title' => "Materi $name", 'file_path' => "materials/$name.pdf", 'sort_order' => $i + 1, 'is_active' => true]);
        }
    }

    private function activity(string $status = 'COMPLETED', string $title = 'Pecahan'): string
    {
        return $this->insert('academic.session_activities', ['schedule_session_id' => $this->f['ssA'], 'activity_type' => 'MATERIAL', 'title' => $title,
            'activityable_type' => 'material', 'activityable_id' => $this->f['dibahas'], 'display_order' => random_int(1, 9999), 'status' => $status]);
    }

    private function detail(string $user = 'puA', ?string $session = null)
    {
        return $this->api('GET', '/parent/sessions/' . ($session ?? $this->f['ssA']), $this->tokenFor($this->f[$user]));
    }

    private function open(string $material = 'dibahas', string $user = 'puA'): int
    {
        return $this->api('GET', "/materials/{$this->f[$material]}/file", $this->tokenFor($this->f[$user]))->getStatusCode();
    }

    public function test_detail_sesi_memuat_aktivitas_terlihat_dan_materinya(): void
    {
        $this->activity();
        $this->activity('DRAFT', 'Rahasia');

        $this->detail()->assertOk()
            ->assertJsonPath('data.class_name', 'Kelas A')
            ->assertJsonCount(1, 'data.activities')
            ->assertJsonPath('data.activities.0.title', 'Pecahan')
            ->assertJsonPath('data.activities.0.material.title', 'Materi dibahas')
            ->assertJsonPath('data.children.0.name', 'Siswa A')
            ->assertJsonPath('data.children.0.attendance_status', 'HADIR');
    }

    public function test_materi_nonaktif_tidak_disertakan(): void
    {
        $this->activity();
        DB::table('academic.materials')->where('id', $this->f['dibahas'])->update(['is_active' => false]);

        $this->detail()->assertOk()->assertJsonMissingPath('data.activities.0.material');
        $this->assertSame(403, $this->open());
    }

    public function test_sesi_keluarga_lain_dan_id_tidak_sah_ditolak(): void
    {
        $this->detail('puB')->assertNotFound();
        $this->detail('puA', 'bukan-uuid')->assertNotFound();
    }

    public function test_orang_tua_membuka_hanya_materi_yang_dibahas_di_kelas_anaknya(): void
    {
        $this->assertSame(403, $this->open(), 'belum dipakai di sesi');
        $this->activity();

        $this->assertSame(200, $this->open());
        $this->assertSame(403, $this->open('lain'), 'materi yang tidak dibahas');
        $this->assertSame(403, $this->open('dibahas', 'puB'), 'orang tua kelas lain');
    }

    public function test_aktivitas_draf_atau_sesi_batal_tidak_membuka_akses(): void
    {
        $this->activity('DRAFT');
        $this->activity('CANCELLED');
        $this->assertSame(403, $this->open());

        $this->activity();
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssA'])->update(['status' => 'CANCELLED']);
        $this->assertSame(403, $this->open());
    }
}
