<?php

namespace Tests\Feature\Academic;

use Illuminate\Testing\TestResponse;
use Tests\Concerns\BuildsReportData;
use Tests\TestCase;

/** Tren enam bulan rekap (orang tua & siswa) dan pembanding bulan lalu untuk tentor. */
class RecapTrendTest extends TestCase
{
    use BuildsReportData;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpReportData();
    }

    public function test_tren_berisi_enam_bulan_berurutan_dan_bulan_kosong_bernilai_null(): void
    {
        $this->classSession('2026-09-07', 'COMPLETED', 'HADIR');
        $this->classSession('2026-09-08', 'COMPLETED', 'ALPA');
        $this->classSession('2026-09-09', 'COMPLETED');            // belum dicatat
        $this->examResult(40, 50, '2026-09-10 03:00:00');
        $this->examResult(60, 100, '2026-08-15 03:00:00');
        $this->examResult(90, 100, '2026-04-15 03:00:00');         // di luar enam bulan

        $response = $this->trend()->assertOk()->assertJsonCount(6, 'data');
        $months = collect($response->json('data'));

        $this->assertSame(['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'], $months->pluck('period')->all());
        $september = $months->firstWhere('period', '2026-09');
        $this->assertSame('September 2026', $september['label']);
        $this->assertEquals(50, $september['attendance_percentage']);
        $this->assertSame([1, 2], [$september['hadir'], $september['recorded_sessions']]);
        $this->assertEquals(80, $september['exam_average']);
        $this->assertSame(1, $september['exam_count']);
        $this->assertEquals(60, $months->firstWhere('period', '2026-08')['exam_average']);
        $july = $months->firstWhere('period', '2026-07');
        $this->assertNull($july['attendance_percentage']);
        $this->assertNull($july['exam_average']);
    }

    public function test_angka_tren_sama_dengan_rekap_bulan_itu(): void
    {
        $this->classSession('2026-10-06', 'COMPLETED', 'ALPA');
        $this->classSession('2026-10-07', 'COMPLETED', 'HADIR');
        // 30 September 18.00 UTC = 1 Oktober 01.00 WIB
        $this->examResult(45, 50, '2026-09-30 18:00:00');

        $detail = $this->as('suA', 'GET', "/student/progress-reports/recap/detail?period=2026-10&class_id={$this->f['cA']}")->json('data');
        $october = collect($this->trend()->json('data'))->last();

        $this->assertEquals($detail['attendance']['percentage'], $october['attendance_percentage']);
        $this->assertEquals($detail['exam']['average'], $october['exam_average']);
        $this->assertSame($detail['exam']['count'], $october['exam_count']);
    }

    public function test_tren_hanya_untuk_diri_sendiri_dan_anaknya(): void
    {
        $query = "period=2026-10&class_id={$this->f['cA']}";

        $this->as('suA', 'GET', "/student/progress-reports/recap/trend?$query")->assertOk()->assertJsonCount(6, 'data');
        $this->as('puB', 'GET', "/parent/progress-reports/recap/trend?$query&student_id={$this->f['sA']}")->assertNotFound();
        $this->as('suB', 'GET', "/student/progress-reports/recap/trend?$query")->assertNotFound();
        $this->as('suB', 'GET', "/student/progress-reports/recap/trend?$query&student_id={$this->f['sA']}")->assertStatus(422);
        $this->as('puA', 'GET', "/parent/progress-reports/recap/trend?class_id={$this->f['cA']}&student_id={$this->f['sA']}")->assertStatus(422);
    }

    public function test_tentor_melihat_catatan_dan_nilai_bulan_lalu(): void
    {
        $this->tentorNote('2026-09', 'Perlu latihan soal cerita')->assertOk();
        $this->examResult(60, 100, '2026-09-15 03:00:00');
        $this->examResult(80, 100, '2026-10-15 03:00:00');

        $student = $this->notes()['students'][0];

        $this->assertNull($student['note']);
        $this->assertSame('Perlu latihan soal cerita', $student['previous_note']);
        $this->assertEquals(60, $student['previous_average']);
        $this->assertEquals(80, $student['exam_average']);
    }

    public function test_tentor_tanpa_data_bulan_lalu_mendapat_null(): void
    {
        $student = $this->notes()['students'][0];

        $this->assertNull($student['previous_note']);
        $this->assertNull($student['previous_average']);
    }

    private function notes(): array
    {
        return $this->as('tuA', 'GET', '/tentor/progress-notes?period=2026-10')->assertOk()->json('data.0');
    }

    private function trend(): TestResponse
    {
        return $this->as('puA', 'GET', '/parent/progress-reports/recap/trend?'.http_build_query(
            ['period' => '2026-10', 'class_id' => $this->f['cA'], 'student_id' => $this->f['sA']]
        ));
    }
}
