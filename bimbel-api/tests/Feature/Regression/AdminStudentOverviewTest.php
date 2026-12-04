<?php

namespace Tests\Feature\Regression;

use Illuminate\Support\Carbon;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Panel detail murid: angka total dan bulan berjalan (WIB), nilai ujian dalam skala 100. */
class AdminStudentOverviewTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(Carbon::parse('2026-12-10 05:00:00', 'UTC'));
        $this->buildAuditFixtures();
    }

    private function overview()
    {
        return $this->api('GET', "/admin/students/{$this->f['sA']}/overview", $this->tokenFor($this->f['admin']))->assertOk();
    }

    private function exam(string $title, int $total, float $score, string $submittedUtc): void
    {
        $exam = $this->insert('exam.exams', ['subject_id' => $this->f['subject'], 'title' => $title, 'status' => 'PUBLISHED', 'total_score' => $total]);
        $this->insert('exam.exam_results', ['exam_id' => $exam, 'student_id' => $this->f['sA'], 'status' => 'GRADED', 'score' => $score, 'submitted_at' => $submittedUtc]);
    }

    public function test_kehadiran_total_dan_bulan_berjalan(): void
    {
        $this->overview()
            ->assertJsonPath('data.attendance.total', 1)
            ->assertJsonPath('data.attendance.month.total', 0)
            ->assertJsonPath('data.attendance.month.rate', null);

        $session = $this->insert('academic.schedule_sessions', [
            'schedule_id' => $this->f['schA'], 'subject_id' => $this->f['subject'], 'tentor_id' => $this->f['tA'],
            'day_of_week' => 1, 'meeting_no' => 2, 'session_date' => '2026-12-07',
            'start_time' => '15:00', 'end_time' => '16:30', 'status' => 'COMPLETED',
        ]);
        $this->insert('academic.student_attendances', ['session_id' => $session, 'student_id' => $this->f['sA'], 'attendance_status' => 'IZIN']);

        $this->overview()
            ->assertJsonPath('data.attendance.total', 2)
            ->assertJsonPath('data.attendance.rate', 50)
            ->assertJsonPath('data.attendance.month.total', 1)
            ->assertJsonPath('data.attendance.month.hadir', 0)
            ->assertJsonPath('data.attendance.month.rate', 0);
    }

    public function test_rata_rata_ujian_dalam_skala_100(): void
    {
        $this->exam('Ujian Lama', 100, 80, '2026-10-20 03:00:00');
        // 30 November 18:00 UTC = 1 Desember 01:00 WIB, jadi masuk bulan Desember
        $this->exam('Ujian Baru', 50, 45, '2026-11-30 18:00:00');

        $this->overview()
            ->assertJsonPath('data.exams.count', 2)
            ->assertJsonPath('data.exams.average', 85)
            ->assertJsonPath('data.exams.month.count', 1)
            ->assertJsonPath('data.exams.month.average', 90)
            ->assertJsonPath('data.exams.recent.0.title', 'Ujian Baru')
            ->assertJsonPath('data.exams.recent.0.score', 45)
            ->assertJsonPath('data.exams.recent.0.max_score', 50);
    }

    public function test_jumlah_tagihan_dan_kelas_pada_jadwal(): void
    {
        $this->overview()
            ->assertJsonPath('data.billing.total_count', 1)
            ->assertJsonPath('data.schedules.0.class_id', $this->f['cA']);
    }
}
