<?php

namespace Tests\Feature\Academic;

use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Rapor bulanan: perhitungan, pembekuan saat terbit, rekomendasi, dan daftar Admin. */
class ProgressReportTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-10-20 10:00:00');
        $this->buildAuditFixtures();
        DB::table('academic.class_students')->update(['created_at' => '2026-09-01']);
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
            ->assertJsonPath('data.attendance.percentage', 33.3);

        // Masuk kelas tanggal 7: sesi tanggal 5 dan 6 tetap dihitung karena absensinya tercatat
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
            ->assertJsonPath('data.exam.trend', 'up');
    }

    public function test_angka_dibekukan_saat_terbit_dan_dihitung_ulang_setelah_ditarik(): void
    {
        $this->publish()->assertOk();
        $this->classSession('2026-10-06', 'COMPLETED', 'ALPA');
        $this->detail()->assertJsonPath('data.status', 'PUBLISHED')->assertJsonPath('data.attendance.held_sessions', 1);

        $this->admin('POST', '/admin/progress-reports/'.$this->detail()->json('data.report_id').'/unpublish')->assertOk();
        $this->detail()->assertJsonPath('data.status', 'DRAFT')->assertJsonPath('data.attendance.held_sessions', 2);
    }

    public function test_pilihan_kelas_tetap_lengkap_saat_daftar_disaring_per_kelas(): void
    {
        $this->admin('GET', "/admin/progress-reports?period=2026-10&class_id={$this->f['cA']}")->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonCount(2, 'classes');
    }

    public function test_rekomendasi_kosong_tidak_disimpan(): void
    {
        $this->recommend(['summary' => 'Berkembang baik'])->assertOk();
        $this->detail()->assertJsonPath('data.ai_recommendation.summary', 'Berkembang baik');

        $this->recommend(['summary' => '  ', 'strengths' => ['']])->assertOk()
            ->assertJsonPath('data', null)
            ->assertJsonPath('message', 'Rekomendasi dikosongkan.');
        $this->detail()->assertJsonPath('data.ai_recommendation', null);
    }

    public function test_rekomendasi_tulisan_manual_tidak_ditandai_buatan_ai(): void
    {
        $this->recommend(['summary' => 'Ditulis Admin'])->assertOk();
        $this->detail()->assertJsonPath('data.recommendation_from_ai', false);

        DB::table('academic.progress_reports')->update(['ai_generated_at' => now()]);
        $this->detail()->assertJsonPath('data.recommendation_from_ai', true);

        $this->publish()->assertOk();
        $id = $this->detail()->assertJsonPath('data.recommendation_from_ai', true)->json('data.report_id');
        $this->api('GET', "/parent/progress-reports/$id", $this->tokenFor($this->f['puA']))
            ->assertOk()->assertJsonPath('data.recommendation_from_ai', true);
    }

    private function admin(string $method, string $uri, array $data = []): TestResponse
    {
        return $this->api($method, $uri, $this->tokenFor($this->f['admin']), $data);
    }

    private function key(): array
    {
        return ['period' => '2026-10', 'class_id' => $this->f['cA'], 'student_id' => $this->f['sA']];
    }

    private function detail(): TestResponse
    {
        return $this->admin('GET', '/admin/progress-reports/detail?'.http_build_query($this->key()));
    }

    private function publish(): TestResponse
    {
        return $this->admin('POST', '/admin/progress-reports/publish', ['period' => '2026-10', 'class_id' => $this->f['cA']]);
    }

    private function recommend(array $recommendation): TestResponse
    {
        return $this->admin('PUT', '/admin/progress-reports/ai-recommendation', $this->key() + ['recommendation' => $recommendation]);
    }

    private function classSession(string $date, string $status, ?string $attendance = null): void
    {
        $session = $this->insert('academic.schedule_sessions', [
            'schedule_id' => $this->f['schA'], 'subject_id' => $this->f['subject'], 'tentor_id' => $this->f['tA'],
            'day_of_week' => 1, 'meeting_no' => random_int(2, 30000), 'session_date' => $date,
            'start_time' => '15:00', 'end_time' => '16:30', 'status' => $status,
        ]);
        if ($attendance) {
            $this->insert('academic.student_attendances', ['session_id' => $session, 'student_id' => $this->f['sA'], 'attendance_status' => $attendance]);
        }
    }

    private function examResult(int $score, int $total, string $submittedAtUtc, string $status = 'GRADED'): void
    {
        $exam = $this->insert('exam.exams', ['subject_id' => $this->f['subject'], 'title' => 'Ujian', 'duration' => 30, 'total_score' => $total]);
        $this->insert('exam.exam_classes', ['exam_id' => $exam, 'class_id' => $this->f['cA']], false);
        $this->insert('exam.exam_results', ['exam_id' => $exam, 'student_id' => $this->f['sA'], 'status' => $status, 'score' => $score, 'submitted_at' => $submittedAtUtc]);
    }
}
