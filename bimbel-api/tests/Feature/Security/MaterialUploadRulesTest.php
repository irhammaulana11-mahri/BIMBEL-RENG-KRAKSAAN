<?php

namespace Tests\Feature\Security;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Materi hanya menerima berkas yang bisa ditampilkan penampil terlindungi: PDF dan gambar. */
class MaterialUploadRulesTest extends TestCase
{
    use BuildsAuditFixtures;

    private string $curriculum;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        Storage::fake('local');
        $level = $this->insert('master.education_levels', ['level_code' => 'UJI', 'education_level' => 'SD', 'grade_level' => '1', 'display_name' => 'SD 1', 'is_active' => true]);
        $this->curriculum = $this->insert('academic.curriculums', ['subject_id' => $this->f['subject'], 'title' => 'Bab', 'education_level_id' => $level, 'is_active' => true]);
    }

    private function save(array $data, ?string $id = null)
    {
        return $this->api($id ? 'PUT' : 'POST', '/admin/materials'.($id ? "/$id" : ''), $this->tokenFor($this->f['admin']),
            $data + ['curriculum_id' => $this->curriculum, 'title' => 'Materi', 'material_type' => 'DOCUMENT']);
    }

    public function test_unggahan_hanya_menerima_pdf_dan_gambar(): void
    {
        $upload = fn (string $name, string $mime) => $this->api('POST', '/admin/materials/upload', $this->tokenFor($this->f['admin']),
            ['file' => UploadedFile::fake()->create($name, 10, $mime)]);

        $upload('modul.pdf', 'application/pdf')->assertOk();
        $upload('peta.png', 'image/png')->assertOk();
        $upload('modul.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
            ->assertStatus(422)->assertJsonPath('errors.file.0', 'Format berkas harus PDF atau gambar (PNG, JPG, WEBP).');
        $upload('video.mp4', 'video/mp4')->assertStatus(422);
    }

    public function test_file_path_harus_hasil_unggahan_materi(): void
    {
        foreach (['backups/dump.pdf', 'materials/../.env', 'materials/modul.docx', 'https://situs.lain/modul.pdf'] as $path) {
            $this->save(['file_path' => $path])->assertStatus(422)
                ->assertJsonPath('errors.file_path.0', 'Berkas tidak valid. Unggah ulang berkas PDF atau gambar.');
        }

        $this->save(['file_path' => 'materials/modul.pdf'])->assertCreated();
    }

    public function test_berkas_lama_yang_tidak_diganti_tetap_boleh_disimpan(): void
    {
        $id = $this->insert('academic.materials', ['curriculum_id' => $this->curriculum, 'title' => 'Lama', 'material_type' => 'DOCUMENT',
            'file_path' => '/storage/materials/lama.docx', 'sort_order' => 1, 'is_active' => true]);

        $this->save(['title' => 'Judul baru', 'file_path' => '/storage/materials/lama.docx'], $id)->assertOk();

        $this->assertSame('Judul baru', DB::table('academic.materials')->where('id', $id)->value('title'));
    }

    public function test_jenis_dan_tautan_divalidasi_dengan_pesan_indonesia(): void
    {
        $this->save(['material_type' => 'APLIKASI', 'video_url' => 'javascript:alert(1)', 'external_url' => 'ftp://x.y/z', 'title' => ''])
            ->assertStatus(422)
            ->assertJsonPath('errors.material_type.0', 'Jenis materi tidak dikenal.')
            ->assertJsonPath('errors.video_url.0', 'Alamat video harus diawali http:// atau https://.')
            ->assertJsonPath('errors.external_url.0', 'Tautan harus diawali http:// atau https://.')
            ->assertJsonPath('errors.title.0', 'Judul materi wajib diisi.');
    }
}
