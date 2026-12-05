<?php

namespace Tests\Concerns;

use App\Models\Admin\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;

/** Data pendukung test rekap dan rapor (memakai fixture BuildsAuditFixtures, kelas A). */
trait BuildsReportData
{
    use BuildsAuditFixtures;

    protected function setUpReportData(): void
    {
        $this->travelTo('2026-10-20 10:00:00');
        $this->buildAuditFixtures();
        DB::table('academic.class_students')->update(['created_at' => '2026-07-01']);
        foreach (['A', 'B'] as $k) {
            $this->insert('academic.class_subjects', ['class_id' => $this->f["c$k"], 'subject_id' => $this->f['subject'], 'tentor_id' => $this->f["t$k"]]);
        }
    }

    protected function as(string $user, string $method, string $uri, array $data = []): TestResponse
    {
        return $this->api($method, $uri, $this->tokenFor($this->f[$user]), $data);
    }

    protected function classSession(string $date, string $status, ?string $attendance = null, string $class = 'A'): string
    {
        $session = $this->insert('academic.schedule_sessions', [
            'schedule_id' => $this->f["sch$class"], 'subject_id' => $this->f['subject'], 'tentor_id' => $this->f["t$class"],
            'day_of_week' => 1, 'meeting_no' => random_int(2, 30000), 'session_date' => $date,
            'start_time' => '15:00', 'end_time' => '16:30', 'status' => $status,
        ]);
        if ($attendance) {
            $this->insert('academic.student_attendances', ['session_id' => $session, 'student_id' => $this->f['sA'], 'attendance_status' => $attendance]);
        }

        return $session;
    }

    protected function examResult(int $score, int $total, string $submittedAtUtc, string $status = 'GRADED', string $class = 'A'): void
    {
        $exam = $this->insert('exam.exams', ['subject_id' => $this->f['subject'], 'title' => 'Ujian', 'duration' => 30, 'total_score' => $total]);
        $this->insert('exam.exam_classes', ['exam_id' => $exam, 'class_id' => $this->f["c$class"]], false);
        $this->insert('exam.exam_results', ['exam_id' => $exam, 'student_id' => $this->f['sA'], 'status' => $status, 'score' => $score, 'submitted_at' => $submittedAtUtc]);
    }

    protected function tentorNote(string $period, string $note, string $class = 'A'): TestResponse
    {
        return $this->as("tu$class", 'PUT', '/tentor/progress-notes', [
            'period' => $period, 'class_id' => $this->f["c$class"], 'subject_id' => $this->f['subject'],
            'notes' => [['student_id' => $this->f['sA'], 'note' => $note]],
        ]);
    }

    protected function noticesOf(string $user): array
    {
        return User::findOrFail($this->f[$user])->notifications()->get()
            ->map->data->where('kind', 'report_published')->values()->all();
    }
}
