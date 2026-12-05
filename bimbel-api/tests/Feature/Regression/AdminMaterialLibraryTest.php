<?php

namespace Tests\Feature\Regression;

use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Menu Modul & Materi: ringkasan dan filter daftar. */
class AdminMaterialLibraryTest extends TestCase
{
    use BuildsAuditFixtures;

    private string $curriculum;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        $level = $this->insert('master.education_levels', ['level_code' => 'UJI', 'education_level' => 'SD', 'grade_level' => '1', 'display_name' => 'SD 1', 'is_active' => true]);
        $this->curriculum = $this->insert('academic.curriculums', ['subject_id' => $this->f['subject'], 'title' => 'Bab Uji', 'education_level_id' => $level, 'is_active' => true]);
    }

    private int $order = 0;

    private function material(string $title, array $values = []): void
    {
        $this->insert('academic.materials', $values + ['curriculum_id' => $this->curriculum, 'title' => $title, 'material_type' => 'DOCUMENT', 'sort_order' => ++$this->order, 'is_active' => true]);
    }

    private function list(string $query)
    {
        return $this->api('GET', "/admin/materials?curriculum_id={$this->curriculum}$query", $this->tokenFor($this->f['admin']))->assertOk();
    }

    public function test_ringkasan_menghitung_materi_tanpa_berkas_dan_tautan(): void
    {
        $before = $this->list('')->json('summary.without_content');
        $this->material('Berkas', ['file_path' => 'materials/a.pdf']);
        $this->material('Video', ['video_url' => 'https://youtu.be/x']);
        $this->material('Tautan', ['external_url' => 'https://contoh.test']);
        $this->material('Kosong');
        $this->material('Teks kosong', ['file_path' => '']);

        $this->assertSame($before + 2, $this->list('')->json('summary.without_content'));
    }

    public function test_filter_dokumen_menyertakan_jenis_pdf_data_lama(): void
    {
        $this->material('Baru');
        $this->material('Lama', ['material_type' => 'PDF']);
        $this->material('Gambar', ['material_type' => 'IMAGE']);

        $titles = array_column($this->list('&material_type=DOCUMENT')->json('data'), 'title');

        $this->assertEqualsCanonicalizing(['Baru', 'Lama'], $titles);
    }
}
