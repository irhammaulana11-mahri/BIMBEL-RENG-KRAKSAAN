<?php

namespace Tests\Feature\Academic;

use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\BuildsReportData;
use Tests\TestCase;

/** Rekap pembelajaran bulanan: dihitung langsung, tanpa terbit. */
class MonthlyRecapTest extends TestCase
{
    use BuildsReportData;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpReportData();
    }

    public function test_kehadiran_hanya_menghitung_sesi_berlangsung_sejak_siswa_masuk_kelas(): void
    {
        $this->classSession('2026-10-06', 'COMPLETED', 'ALPA');
        $this->classSession('2026-10-07', 'COMPLETED');            // belum dicatat
        $this->classSession('2026-10-08', 'SCHEDULED');            // belum berlangsung
        $this->classSession('2026-09-28', 'COMPLETED', 'HADIR');   // bulan lain

        $this->detail()->assertOk()
            ->assertJsonPath('data.attendance.held_sessions', 3)
            ->assertJsonPath('data.attendance.hadir', 1)
            ->assertJsonPath('data.attendance.alpa', 1)
            ->assertJsonPath('data.attendance.not_recorded', 1)
            // belum dicatat tidak ikut dihitung: 1 hadir dari 2 yang tercatat
            ->assertJsonPath('data.attendance.recorded_sessions', 2)
            ->assertJsonPath('data.attendance.percentage', 50);

        DB::table('academic.class_students')->update(['created_at' => '2026-10-07 03:00:00']);
        $this->detail()->assertJsonPath('data.attendance.held_sessions', 3);
        DB::table('academic.student_attendances')->where('session_id', $this->f['ssA'])->delete();
        $this->detail()->assertJsonPath('data.attendance.held_sessions', 2);
    }

    public function test_nilai_dinormalisasi_dikelompokkan_per_bulan_wib_dan_diberi_tren(): void
    {
        $this->examResult(40, 50, '2026-10-10 03:00:00');
        // 30 September 18.00 UTC = 1 Oktober 01.00 WIB
        $this->examResult(45, 50, '2026-09-30 18:00:00');
        $this->examResult(60, 100, '2026-09-15 03:00:00');
        $this->examResult(10, 100, '2026-10-11 03:00:00', 'SUBMITTED');

        $this->detail()->assertJsonPath('data.exam.count', 2)
            ->assertJsonPath('data.exam.average', 85)
            ->assertJsonPath('data.exam.previous_average', 60)
            ->assertJsonPath('data.exam.trend', 'up')
            ->assertJsonPath('data.pending_exams', 1);
    }

    public function test_daftar_menandai_kekurangan_dan_pilihan_kelas_tetap_lengkap(): void
    {
        $this->classSession('2026-10-07', 'COMPLETED');
        $this->examResult(0, 100, '2026-10-10 03:00:00', 'SUBMITTED');

        $this->as('admin', 'GET', "/admin/progress-reports/recap?period=2026-10&class_id={$this->f['cA']}")->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonCount(2, 'classes')
            ->assertJsonPath('data.0.pending_exams', 1)
            ->assertJsonPath('data.0.not_recorded', 1)
            ->assertJsonPath('data.0.has_data', true);
    }

    public function test_siswa_yang_sudah_keluar_tetap_muncul_pada_bulan_yang_ia_ikuti(): void
    {
        $this->classSession('2026-10-12', 'COMPLETED');   // sesudah keluar, tanpa absensi
        DB::table('academic.class_students')->where('student_id', $this->f['sA'])->delete();

        $this->detail()->assertOk()->assertJsonPath('data.attendance.held_sessions', 1);
        $this->tentorNote('2026-10', 'Aktif sebelum pindah')->assertOk();
        $this->as('admin', 'GET', '/admin/progress-reports/recap?period=2026-09')
            ->assertJsonMissing(['student_id' => $this->f['sA']]);
    }

    public function test_rekap_memuat_materi_tiap_pertemuan(): void
    {
        $session = $this->classSession('2026-10-06', 'COMPLETED', 'HADIR');
        $this->insert('academic.session_activities', [
            'schedule_session_id' => $session, 'activity_type' => 'DISCUSSION', 'title' => 'Pecahan senilai',
            'status' => 'COMPLETED', 'display_order' => 1,
        ]);

        $meetings = collect($this->detail()->json('data.subjects.0.meetings'));
        $meeting = $meetings->firstWhere('date', '2026-10-06');
        $this->assertSame('HADIR', $meeting['attendance_status']);
        $this->assertSame(['type' => 'DISCUSSION', 'title' => 'Pecahan senilai'], $meeting['activities'][0]);
    }

    public function test_orang_tua_dan_siswa_melihat_catatan_tentor_tanpa_terbit(): void
    {
        $this->tentorNote('2026-10', 'Sudah paham pecahan')->assertOk();
        $query = "period=2026-10&class_id={$this->f['cA']}";

        $this->as('puA', 'GET', "/parent/progress-reports/recap/detail?$query&student_id={$this->f['sA']}")->assertOk()
            ->assertJsonPath('data.subjects.0.note', 'Sudah paham pecahan')
            ->assertJsonPath('data.provisional', true);
        $this->as('suA', 'GET', "/student/progress-reports/recap/detail?$query")->assertOk()
            ->assertJsonPath('data.subjects.0.note', 'Sudah paham pecahan');
        $this->as('puA', 'GET', '/parent/progress-reports/recap?period=2026-10')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.class_id', $this->f['cA'])
            ->assertJsonPath('children.0.id', $this->f['sA']);

        $this->classSession('2026-09-07', 'COMPLETED', 'HADIR');
        $this->as('suA', 'GET', "/student/progress-reports/recap/detail?period=2026-09&class_id={$this->f['cA']}")
            ->assertJsonPath('data.provisional', false);
    }

    public function test_rekap_milik_orang_lain_ditolak(): void
    {
        $query = "period=2026-10&class_id={$this->f['cA']}";

        $this->as('puB', 'GET', "/parent/progress-reports/recap/detail?$query&student_id={$this->f['sA']}")->assertNotFound();
        $this->as('suB', 'GET', "/student/progress-reports/recap/detail?$query")->assertNotFound();
        $this->as('suB', 'GET', "/student/progress-reports/recap/detail?$query&student_id={$this->f['sA']}")->assertStatus(422);
        $this->as('puB', 'GET', "/parent/progress-reports/recap?period=2026-10&student_id={$this->f['sA']}")
            ->assertOk()->assertJsonCount(0, 'data');
    }

    private function detail(): TestResponse
    {
        return $this->as('admin', 'GET', '/admin/progress-reports/recap/detail?'.http_build_query(
            ['period' => '2026-10', 'class_id' => $this->f['cA'], 'student_id' => $this->f['sA']]
        ));
    }

    public function test_pilihan_kelas_membawa_jenjang_dan_mapel_dan_daftar_disaring_per_jenjang(): void
    {
        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['education_level' => 'SD']);
        DB::table('academic.classes')->where('id', $this->f['cB'])->update(['education_level' => 'SMP']);

        $response = $this->as('admin', 'GET', '/admin/progress-reports/recap', ['period' => '2026-10', 'education_level' => 'SMP'])
            ->assertOk();

        $this->assertSame(['Kelas B'], collect($response->json('data'))->pluck('class_name')->unique()->values()->all());
        // Pilihan tetap lengkap walau daftarnya disaring
        $classes = collect($response->json('classes'))->keyBy('id');
        $this->assertSame('SD', $classes[$this->f['cA']]['education_level']);
        $this->assertSame([$this->f['subject']], array_column($classes[$this->f['cA']]['subjects'], 'id'));
        $this->assertNotEmpty($classes[$this->f['cA']]['subjects'][0]['name']);
    }

    public function test_saringan_mapel_menghitung_kehadiran_nilai_dan_catatan_mapel_itu_saja(): void
    {
        $other = $this->insert('master.subjects', ['code' => 'IPA-UJI', 'name' => 'IPA Uji']);
        $this->insert('academic.class_subjects', ['class_id' => $this->f['cA'], 'subject_id' => $other, 'tentor_id' => $this->f['tA']]);
        $this->classSession('2026-10-06', 'COMPLETED', 'ALPA');
        $session = $this->classSession('2026-10-07', 'COMPLETED', 'HADIR');
        DB::table('academic.schedule_sessions')->where('id', $session)->update(['subject_id' => $other]);
        $this->examResult(80, 100, '2026-10-10 03:00:00');
        $this->tentorNote('2026-10', 'Catatan mapel utama')->assertOk();

        $row = fn (array $query) => collect($this->as('admin', 'GET', '/admin/progress-reports/recap', ['period' => '2026-10', 'class_id' => $this->f['cA']] + $query)
            ->assertOk()->json('data'))->firstWhere('student_id', $this->f['sA']);

        $ipa = $row(['subject_id' => $other]);
        $this->assertSame(1, $ipa['held_sessions']);
        $this->assertEquals(100, $ipa['attendance_percentage']);
        $this->assertSame(0, $ipa['exam_count']);
        $this->assertNull($ipa['exam_average']);
        $this->assertSame([1, 0], [$ipa['subjects_count'], $ipa['notes_filled']]);

        $main = $row(['subject_id' => $this->f['subject']]);
        $this->assertSame(1, $main['exam_count']);
        $this->assertSame(1, $main['notes_filled']);

        // Tanpa saringan angkanya gabungan
        $this->assertSame($main['held_sessions'] + 1, $row([])['held_sessions']);
    }
}

