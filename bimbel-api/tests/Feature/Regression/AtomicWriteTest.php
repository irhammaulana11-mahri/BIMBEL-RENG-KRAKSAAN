<?php

namespace Tests\Feature\Regression;

use App\Models\Academic\Material;
use App\Models\Admin\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/**
 * BE-014: operasi yang menulis lebih dari satu tempat harus utuh atau batal seluruhnya. Tiap test memaksa langkah
 * kedua gagal lalu memeriksa bahwa langkah pertama tidak tertinggal, dan berkas lama tidak terhapus.
 */
class AtomicWriteTest extends TestCase
{
    use BuildsAuditFixtures;

    private string $admin;
    private bool $armed = false;

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
        Storage::fake('local');
        $this->admin = $this->tokenFor($this->f['admin']);
    }

    /** Gagalkan permintaan tepat setelah query yang memuat potongan SQL ini dijalankan. */
    private function failOn(string ...$needles): void {
        $this->armed = true;
        DB::listen(function ($query) use ($needles) {
            if (!$this->armed) return;
            foreach ($needles as $n) if (!str_contains($query->sql, $n)) return;
            $this->armed = false;
            throw new RuntimeException('kegagalan buatan untuk uji atomisitas');
        });
    }

    private function assertFailed($response): void {
        $this->assertSame(500, $response->getStatusCode(), 'kegagalan buatan tidak terpicu: ' . substr($response->getContent(), 0, 300));
    }

    // ----- berkas materi

    private function material(): array {
        $edu = $this->insert('master.education_levels', ['level_code' => 'UJI', 'education_level' => 'SD', 'grade_level' => '1', 'display_name' => 'SD 1', 'is_active' => true]);
        $curriculum = $this->insert('academic.curriculums', ['subject_id' => $this->f['subject'], 'title' => 'K', 'education_level_id' => $edu, 'is_active' => true]);
        Storage::disk('local')->put('materials/lama.pdf', '%PDF-lama');
        Storage::disk('local')->put('materials/baru.pdf', '%PDF-baru');
        $id = $this->insert('academic.materials', ['curriculum_id' => $curriculum, 'title' => 'Materi', 'material_type' => 'PDF', 'file_path' => 'materials/lama.pdf', 'sort_order' => 1, 'is_active' => true]);
        return [$id, ['curriculum_id' => $curriculum, 'title' => 'Materi', 'material_type' => 'PDF', 'file_path' => 'materials/baru.pdf', 'sort_order' => 1]];
    }

    public function test_berkas_lama_tetap_ada_bila_pembaruan_materi_gagal(): void {
        [$id, $payload] = $this->material();
        Material::updating(fn() => throw new RuntimeException('gagal menulis'));

        $this->assertFailed($this->api('PUT', "/admin/materials/$id", $this->admin, $payload));

        $this->assertSame('materials/lama.pdf', DB::table('academic.materials')->where('id', $id)->value('file_path'));
        Storage::disk('local')->assertExists('materials/lama.pdf');
    }

    public function test_berkas_tetap_ada_bila_penghapusan_materi_gagal(): void {
        [$id] = $this->material();
        Material::deleting(fn() => throw new RuntimeException('gagal menghapus'));

        $this->assertFailed($this->api('DELETE', "/admin/materials/$id", $this->admin));

        $this->assertTrue(DB::table('academic.materials')->where('id', $id)->exists());
        Storage::disk('local')->assertExists('materials/lama.pdf');
    }

    public function test_ganti_dan_hapus_materi_yang_berhasil_tetap_membersihkan_berkas_lama(): void {
        [$id, $payload] = $this->material();

        $this->api('PUT', "/admin/materials/$id", $this->admin, $payload)->assertSuccessful();
        Storage::disk('local')->assertMissing('materials/lama.pdf');
        Storage::disk('local')->assertExists('materials/baru.pdf');

        $this->api('DELETE', "/admin/materials/$id", $this->admin)->assertOk();
        Storage::disk('local')->assertMissing('materials/baru.pdf');
    }

    // ----- artikel + kategori

    public function test_artikel_tidak_tersimpan_bila_kategorinya_gagal(): void {
        $category = $this->insert('website.article_categories', ['category_name' => 'Uji']);
        $this->failOn('insert into', 'article_category_relations');

        $this->assertFailed($this->api('POST', '/website/articles', $this->admin, ['title' => 'Artikel Atom', 'content' => 'isi', 'categories' => [$category]]));

        $this->assertSame(0, DB::table('website.articles')->where('title', 'Artikel Atom')->count());
    }

    // ----- profil + akun

    public function test_profil_tentor_tidak_berubah_bila_akunnya_gagal_diperbarui(): void {
        $before = (array) DB::table('master.tentors')->where('id', $this->f['tA'])->first();
        $this->failOn('update', '"users"', '"name"');

        $res = $this->api('PUT', "/admin/tentors/{$this->f['tA']}", $this->admin, ['name' => 'Nama Baru', 'email' => 'tentorA@uji.test', 'phone' => '0800000001', 'address' => 'Alamat Baru', 'is_active' => true,
            'specialization' => 'Uji', 'education' => 'S1', 'nik' => '3500000000000001', 'gender' => 'L', 'birth_date' => '1990-01-01']);
        $this->assertFailed($res);

        $this->assertSame($before['address'] ?? null, DB::table('master.tentors')->where('id', $this->f['tA'])->value('address'));
    }

    public function test_alamat_siswa_tidak_berubah_bila_sinkron_alamat_keluarga_gagal(): void {
        $this->failOn('update', '"parents"');

        $res = $this->api('PUT', "/admin/students/{$this->f['sA']}", $this->admin, ['nis' => 'UJI-A', 'full_name' => 'Siswa A', 'home_address' => 'Rumah Baru']);
        $this->assertFailed($res);

        $this->assertNull(DB::table('master.students')->where('id', $this->f['sA'])->value('home_address'));
    }

    // ----- status akun + pencabutan token

    public function test_akun_tidak_dinonaktifkan_setengah_jalan(): void {
        $this->tokenFor($this->f['puA']);
        $this->failOn('delete from', 'personal_access_tokens');

        $this->assertFailed($this->api('PATCH', "/admin/users/{$this->f['puA']}/toggle", $this->admin));

        $this->assertTrue((bool) DB::table('master.users')->where('id', $this->f['puA'])->value('is_active'));
    }

    public function test_siswa_tidak_dinonaktifkan_setengah_jalan(): void {
        $this->tokenFor($this->f['suA']);
        $this->failOn('delete from', 'personal_access_tokens');

        $this->assertFailed($this->api('PATCH', "/admin/students/{$this->f['sA']}/toggle", $this->admin));

        $this->assertTrue((bool) DB::table('master.students')->where('id', $this->f['sA'])->value('is_active'));
    }

    public function test_password_lama_tetap_berlaku_bila_reset_gagal_mencabut_sesi(): void {
        $this->tokenFor($this->f['puA']);
        $this->failOn('delete from', 'personal_access_tokens');

        $this->assertFailed($this->api('PATCH', "/admin/users/{$this->f['puA']}/reset-password", $this->admin));

        $this->assertTrue(Hash::check(self::PASSWORD, User::findOrFail($this->f['puA'])->password));
    }

    public function test_ganti_password_sendiri_utuh_atau_batal(): void {
        $token = $this->tokenFor($this->f['puA']);
        $this->failOn('delete from', 'personal_access_tokens');

        $this->assertFailed($this->api('PUT', '/parent/password', $token, ['current_password' => self::PASSWORD, 'password' => 'Password-Baru-9', 'password_confirmation' => 'Password-Baru-9']));

        $this->assertTrue(Hash::check(self::PASSWORD, User::findOrFail($this->f['puA'])->password));
    }
}
