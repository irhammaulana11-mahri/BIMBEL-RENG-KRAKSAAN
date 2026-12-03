<?php

namespace Tests\Feature\Audit;

use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Regresi BE-009 s.d. BE-013: input salah dijawab 4xx yang benar, dan permintaan yang sah tetap bekerja. */
class InputHandlingTest extends TestCase
{
    use BuildsAuditFixtures;

    private string $admin;

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
        $this->admin = $this->tokenFor($this->f['admin']);
    }

    // BE-009

    public function test_id_bukan_uuid_menjadi_404_dan_id_sah_tetap_bekerja(): void {
        $parent = $this->tokenFor($this->f['puA']);
        $this->api('GET', '/parent/invoices/bukan-uuid', $parent)->assertStatus(404);
        $this->api('GET', '/admin/tentors/123', $this->admin)->assertStatus(404);
        $this->api('PATCH', '/notifications/abc/read', $parent)->assertStatus(404);

        $this->api('GET', "/parent/invoices/{$this->f['invA']}", $parent)->assertOk();
        $this->api('GET', "/admin/tentors/{$this->f['tA']}", $this->admin)->assertOk();
        // Huruf besar tetap diterima sebagai UUID
        $this->assertNotSame(405, $this->api('GET', '/admin/tentors/' . strtoupper($this->f['tA']), $this->admin)->getStatusCode());
        $this->api('GET', '/website/articles/slug/judul-bukan-uuid')->assertStatus(404);
    }

    // BE-010

    public function test_parameter_daftar_menjadi_422_tetapi_teks_biasa_tetap_diterima(): void {
        foreach (['/admin/students?keyword[]=x', '/admin/exams?status[]=A', '/admin/finance/invoices?student_id[]=1'] as $uri) {
            $this->api('GET', $uri, $this->admin)->assertStatus(422);
        }
        foreach (['/admin/students?keyword=Siswa', '/admin/exams?month=2026-10', "/admin/finance/invoices?class_id={$this->f['cA']}&period=2026-10"] as $uri) {
            $this->api('GET', $uri, $this->admin)->assertOk();
        }
    }

    public function test_format_yang_ditolak_database_menjadi_422_tanpa_detail(): void {
        config(['app.debug' => false]);
        $res = $this->api('GET', '/admin/exams?month=zzzzzzz', $this->admin)->assertStatus(422);
        $this->assertStringNotContainsString('SQLSTATE', $res->getContent());
        $this->assertSame('Format data yang dikirim tidak valid.', $res->json('message'));
    }

    public function test_body_salah_tipe_menjadi_422_dengan_nama_field(): void {
        $this->api('POST', '/admin/curriculums', $this->admin, ['subject_id' => 'zzz', 'title' => 'x', 'order_no' => 1])
            ->assertStatus(422)->assertJsonValidationErrors('subject_id');
        $this->api('POST', '/admin/classes', $this->admin, ['class_type' => ['x'], 'education_level' => ['y'], 'status' => ['z']])
            ->assertStatus(422)->assertJsonValidationErrors(['class_type', 'education_level', 'status']);
        $this->api('POST', '/admin/session-activities', $this->admin, ['activity_type' => ['x'], 'status' => ['y']])
            ->assertStatus(422)->assertJsonValidationErrors(['activity_type', 'status']);
    }

    // BE-011

    public function test_rute_tanpa_method_sudah_tidak_ada_dan_yang_lain_utuh(): void {
        $this->api('POST', '/admin/parents', $this->admin, [])->assertStatus(405);
        $this->api('PUT', "/admin/schedules/{$this->f['schA']}", $this->admin, [])->assertStatus(405);
        $this->api('GET', '/admin/parents', $this->admin)->assertOk();
        $this->api('GET', "/admin/parents/{$this->f['pA']}", $this->admin)->assertOk();
        $this->api('GET', '/admin/schedules', $this->admin)->assertOk();
    }

    // BE-012

    public function test_profil_lembaga_kosong_menjadi_data_null_bukan_500(): void {
        $this->assertSame(0, DB::table('website.company_profiles')->count());
        $this->api('GET', '/website/company-profiles')->assertOk()->assertJsonPath('data', null);

        $this->insert('website.company_profiles', ['company_name' => 'Lembaga Uji']);
        $this->api('GET', '/website/company-profiles')->assertOk()->assertJsonPath('data.company_name', 'Lembaga Uji');
    }

    // BE-013

    public function test_per_page_dibatasi_200_dan_nilai_wajar_tidak_diubah(): void {
        $per = fn(string $q) => $this->api('GET', "/admin/students$q", $this->admin)->assertOk()->json('meta.per_page');

        $this->assertSame(200, $per('?per_page=100000000'));
        $this->assertSame(200, $per('?per_page=200'));
        $this->assertSame(50, $per('?per_page=50'));
        $default = $per('');
        foreach (['?per_page=0', '?per_page=-5', '?per_page=abc'] as $q) $this->assertSame($default, $per($q), $q);
    }
}
