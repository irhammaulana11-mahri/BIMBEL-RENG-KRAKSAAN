<?php

namespace Tests\Feature\Regression;

use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Menu kelas: kapasitas, kompetensi tentor, duplikasi, panjang isian, dan tagihan kelas selesai. */
class AdminClassFixesTest extends TestCase
{
    use BuildsAuditFixtures;

    private string $token;

    private array $base;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        $this->token = $this->tokenFor($this->f['admin']);

        $level = $this->insert('master.education_levels', ['level_code' => 'UJI-SD', 'education_level' => 'SD', 'grade_level' => 1, 'display_name' => 'SD Uji']);
        $location = $this->insert('academic.learning_locations', ['code' => 'UJI-G', 'location_name' => 'Gedung', 'address' => 'x']);
        $this->base = [
            'code' => 'UJI-1', 'name' => 'Kelas Uji', 'class_type' => 'REGULER', 'education_level_id' => $level, 'education_level' => 'SD',
            'meeting_per_month' => 8, 'duration_minutes' => 90, 'learning_location_id' => $location, 'max_students' => 5, 'is_active' => true,
        ];
        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['max_students' => 5]);
        $this->insert('master.tentor_subjects', ['tentor_id' => $this->f['tA'], 'subject_id' => $this->f['subject']], false);
    }

    public function test_menyimpan_siswa_mengembalikan_data_kelas_lengkap(): void
    {
        $this->insert('academic.class_subjects', ['class_id' => $this->f['cA'], 'subject_id' => $this->f['subject'], 'tentor_id' => $this->f['tA']]);

        // Panel detail mengganti datanya dengan respons ini; tanpa mapel, jendela mapel terbuka kosong
        $this->api('PUT', "/admin/classes/{$this->f['cA']}/students", $this->token, ['student_ids' => [$this->f['sA']]])
            ->assertOk()
            ->assertJsonPath('data.class_subjects.0.subject_id', $this->f['subject'])
            ->assertJsonPath('data.students.0.id', $this->f['sA'])
            ->assertJsonPath('data.students_count', 1);
    }

    public function test_siswa_boleh_disimpan_bila_kapasitas_belum_diisi(): void
    {
        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['max_students' => null]);

        $this->api('PUT', "/admin/classes/{$this->f['cA']}/students", $this->token, ['student_ids' => [$this->f['sA']]])->assertOk();
    }

    public function test_wizard_menolak_siswa_melebihi_kapasitas(): void
    {
        $body = array_merge($this->base, ['max_students' => 1, 'student_ids' => [$this->f['sA'], $this->f['sB']]]);

        $this->api('POST', '/admin/classes', $this->token, $body)->assertStatus(422)
            ->assertJsonPath('errors.student_ids.0', 'Jumlah siswa (2) melebihi kapasitas kelas (1).');
        $this->api('PUT', "/admin/classes/{$this->f['cA']}", $this->token, $body)->assertStatus(422);
    }

    public function test_kelas_private_maksimal_dua_siswa(): void
    {
        $third = $this->insert('master.students', ['nis' => 'UJI-C', 'full_name' => 'Siswa C', 'is_active' => true]);
        $body = array_merge($this->base, ['class_type' => 'PRIVATE', 'student_ids' => [$this->f['sA'], $this->f['sB'], $third]]);

        $this->api('POST', '/admin/classes', $this->token, $body)->assertStatus(422)
            ->assertJsonPath('errors.student_ids.0', 'Kelas private maksimal dua siswa.');
    }

    public function test_wizard_menolak_tentor_yang_tidak_menguasai_mapel(): void
    {
        $body = array_merge($this->base, ['subjects' => [['subject_id' => $this->f['subject'], 'tentor_id' => $this->f['tB']]]]);

        $this->api('POST', '/admin/classes', $this->token, $body)->assertStatus(422)
            ->assertJsonFragment(['Tentor yang dipilih tidak menguasai mata pelajaran Mapel Uji.']);

        $body['subjects'][0]['tentor_id'] = $this->f['tA'];
        $this->api('POST', '/admin/classes', $this->token, $body)->assertCreated();
    }

    public function test_duplikasi_berulang_menghasilkan_kode_unik_yang_muat(): void
    {
        DB::table('academic.classes')->where('id', $this->f['cA'])
            ->update(['code' => 'KODE-DUA-PULUH-HURUF', 'name' => str_repeat('n', 100)]);

        $codes = [];
        foreach (range(1, 3) as $i) {
            $codes[] = $this->api('POST', "/admin/classes/{$this->f['cA']}/duplicate", $this->token)->assertCreated()->json('data.code');
        }

        $this->assertCount(3, array_unique($codes));
        $this->assertLessThanOrEqual(20, max(array_map('strlen', $codes)));
    }

    public function test_panjang_isian_ditolak_dengan_pesan_bukan_galat_server(): void
    {
        $this->api('POST', '/admin/classes', $this->token, array_merge($this->base, ['name' => str_repeat('a', 101)]))
            ->assertStatus(422)->assertJsonPath('errors.name.0', 'Nama kelas maksimal 100 karakter.');
    }

    public function test_kelas_selesai_hanya_ditagih_untuk_bulan_yang_ada_pertemuannya(): void
    {
        $package = $this->insert('website.packages', ['package_name' => 'Paket Uji', 'default_price' => 200000, 'is_active' => true]);
        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['package_id' => $package, 'status' => 'SELESAI']);
        $preview = fn (string $period) => collect($this->api('POST', '/admin/finance/invoices/preview', $this->token,
            ['period' => $period, 'due_date' => '2026-12-31', 'class_ids' => [$this->f['cA']]])->assertOk()->json('data.rows'));

        // Oktober punya sesi selesai (bulan terakhir), November tidak
        $this->assertCount(1, $preview('2026-10'));
        $this->assertCount(0, $preview('2026-11'));

        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['status' => 'ON_PROGRESS']);
        $this->assertCount(1, $preview('2026-11'));
    }
}
