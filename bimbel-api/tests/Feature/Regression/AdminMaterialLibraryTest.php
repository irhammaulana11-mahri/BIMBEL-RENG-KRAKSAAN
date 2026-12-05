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

    private function create(array $values = [])
    {
        return $this->api('POST', '/admin/materials', $this->tokenFor($this->f['admin']),
            $values + ['curriculum_id' => $this->curriculum, 'title' => 'Materi', 'material_type' => 'DOCUMENT', 'file_path' => 'materials/a.pdf']);
    }

    public function test_urutan_terisi_otomatis_di_akhir_bab(): void
    {
        $this->create()->assertCreated()->assertJsonPath('data.sort_order', 1);
        $this->create()->assertCreated()->assertJsonPath('data.sort_order', 2);
        $this->create(['sort_order' => null])->assertCreated()->assertJsonPath('data.sort_order', 3);
    }

    public function test_urutan_yang_sudah_dipakai_ditolak_tanpa_galat_server(): void
    {
        $id = $this->create(['sort_order' => 4])->assertCreated()->json('data.id');

        $this->create(['sort_order' => 4])->assertStatus(422)
            ->assertJsonPath('errors.sort_order.0', 'Urutan 4 sudah dipakai materi lain di bab ini.');

        // Menyimpan ulang materi itu sendiri tetap boleh, juga tanpa menyebut urutan
        $token = $this->tokenFor($this->f['admin']);
        $payload = ['curriculum_id' => $this->curriculum, 'title' => 'Baru', 'material_type' => 'DOCUMENT', 'file_path' => 'materials/a.pdf'];
        $this->api('PUT', "/admin/materials/$id", $token, $payload + ['sort_order' => 4])->assertOk();
        $this->api('PUT', "/admin/materials/$id", $token, $payload + ['sort_order' => null])->assertOk()->assertJsonPath('data.sort_order', 4);
    }

    public function test_isi_materi_wajib_sesuai_jenisnya(): void
    {
        $this->create(['file_path' => null])->assertStatus(422)->assertJsonPath('errors.file_path.0', 'Unggah berkas materi.');
        $this->create(['material_type' => 'VIDEO', 'file_path' => null])->assertStatus(422)->assertJsonPath('errors.video_url.0', 'Alamat video wajib diisi.');
        $this->create(['material_type' => 'LINK', 'file_path' => null])->assertStatus(422)->assertJsonPath('errors.external_url.0', 'Tautan wajib diisi.');

        $this->create(['material_type' => 'LINK', 'file_path' => null, 'external_url' => 'https://contoh.test'])->assertCreated();
    }
}
