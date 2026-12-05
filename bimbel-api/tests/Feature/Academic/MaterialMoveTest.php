<?php

namespace Tests\Feature\Academic;

use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Memindahkan materi ke bab lain. */
class MaterialMoveTest extends TestCase
{
    use BuildsAuditFixtures;

    private string $source;

    private string $otherLevel;

    private string $level;

    private string $sibling;

    private string $foreign;

    private string $material;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        $this->level = $this->level('UJI1');
        $other = $this->insert('master.subjects', ['code' => 'UJI2', 'name' => 'Mapel Lain']);
        $this->source = $this->chapter($this->f['subject'], 'Bab Asal');
        $this->sibling = $this->chapter($this->f['subject'], 'Bab Semapel');
        $this->foreign = $this->chapter($other, 'Bab Mapel Lain');
        $this->otherLevel = $this->chapter($this->f['subject'], 'Bab Tingkat Lain', $this->level('UJI2'));
        $this->material = $this->addMaterial($this->source, 1);
    }

    private function level(string $code): string
    {
        return $this->insert('master.education_levels', ['level_code' => $code, 'education_level' => 'SD', 'grade_level' => substr($code, -1), 'display_name' => $code, 'is_active' => true]);
    }

    private function chapter(string $subject, string $title, ?string $level = null): string
    {
        return $this->insert('academic.curriculums', ['subject_id' => $subject, 'title' => $title, 'education_level_id' => $level ?? $this->level, 'is_active' => true]);
    }

    private function addMaterial(string $curriculum, int $order): string
    {
        return $this->insert('academic.materials', ['curriculum_id' => $curriculum, 'title' => "Materi $order", 'material_type' => 'DOCUMENT', 'file_path' => 'materials/a.pdf', 'sort_order' => $order, 'is_active' => true]);
    }

    private function useInSession(): void
    {
        $this->insert('academic.session_activities', ['schedule_session_id' => $this->f['ssA'], 'activity_type' => 'MATERIAL', 'title' => 'Bahas', 'display_order' => 1, 'activityable_type' => 'material', 'activityable_id' => $this->material, 'status' => 'DRAFT']);
    }

    private function move(string $curriculum, array $values = [])
    {
        return $this->api('PUT', "/admin/materials/{$this->material}", $this->tokenFor($this->f['admin']),
            $values + ['curriculum_id' => $curriculum, 'title' => 'Materi 1', 'material_type' => 'DOCUMENT', 'file_path' => 'materials/a.pdf']);
    }

    public function test_pindah_bab_menaruh_materi_di_akhir_bab_tujuan(): void
    {
        // Urutan 1 sudah terpakai di bab tujuan: tanpa urutan baru akan bentrok
        $this->addMaterial($this->foreign, 1);

        $this->move($this->foreign)->assertOk()
            ->assertJsonPath('data.curriculum_id', $this->foreign)
            ->assertJsonPath('data.sort_order', 2);
    }

    public function test_materi_yang_sudah_dipakai_tidak_bisa_pindah_mapel_atau_tingkat(): void
    {
        $this->useInSession();
        $message = 'Materi sudah dipakai di sesi kelas, jadi hanya bisa dipindah ke bab lain pada mata pelajaran dan tingkat yang sama.';

        $this->move($this->foreign)->assertStatus(422)->assertJsonPath('errors.curriculum_id.0', $message);
        $this->move($this->otherLevel)->assertStatus(422)->assertJsonPath('errors.curriculum_id.0', $message);
    }

    public function test_materi_yang_sudah_dipakai_boleh_pindah_bab_semapel_dan_setingkat(): void
    {
        $this->useInSession();

        $this->move($this->sibling)->assertOk()->assertJsonPath('data.curriculum_id', $this->sibling);
        // Menyimpan ulang tanpa pindah tetap boleh
        $this->move($this->sibling)->assertOk()->assertJsonPath('data.sort_order', 1);
    }
}
