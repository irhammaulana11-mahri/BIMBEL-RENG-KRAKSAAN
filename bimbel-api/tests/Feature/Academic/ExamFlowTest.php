<?php

namespace Tests\Feature\Academic;

use Carbon\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Alur ujian: kapan percobaan berakhir, kapan kunci dibuka, dan ulang percobaan. */
class ExamFlowTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        // Siswa B ikut kelas A agar ada dua peserta pada ujian yang sama
        DB::table('academic.class_students')->insert([
            'id' => (string) Str::uuid(), 'class_id' => $this->f['cA'], 'student_id' => $this->f['sB'],
            'created_at' => now(), 'updated_at' => now(),
        ]);
        $this->at('2027-03-10 08:00');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_kunci_jawaban_baru_terbuka_setelah_jadwal_ujian_ditutup(): void
    {
        [$exam] = $this->scheduledExam();
        $result = $this->startExam('suA', $exam);
        $this->as_('suA', 'POST', "/student/exam-results/$result/submit")->assertOk();

        $this->as_('suA', 'GET', "/student/exam-results/$result")->assertOk()
            ->assertJsonPath('data.status', 'GRADED')
            ->assertJsonPath('data.show_review', false)
            ->assertJsonPath('data.review_locked', true)
            ->assertJsonPath('data.review_available_at', '2027-03-10 12:00')
            ->assertJsonPath('data.score', 0)
            ->assertJsonMissingPath('data.answers.0.correct_answer')
            ->assertJsonMissingPath('data.answers.0.is_correct');

        // Admin tetap melihat kunci selama ujian berjalan
        $this->as_('admin', 'GET', "/admin/exam-results/$result")->assertJsonPath('data.answers.0.correct_answer', 'A');

        $this->at('2027-03-10 12:00');
        $this->as_('suA', 'GET', "/student/exam-results/$result")
            ->assertJsonPath('data.show_review', true)
            ->assertJsonPath('data.review_locked', false)
            ->assertJsonPath('data.answers.0.correct_answer', 'A');
    }

    public function test_menutup_aktivitas_ujian_mengumpulkan_semua_percobaan_dan_membuka_kunci(): void
    {
        [$exam, $question] = $this->publishedExam();
        [$session, $activity] = $this->runningExamActivity($exam);
        $result = $this->startExam('suA', $exam, $activity);
        $this->as_('suA', 'PUT', "/student/exam-results/$result/answers", ['question_id' => $question, 'answer' => 'A'])->assertOk();

        $this->as_('tuA', 'PATCH', "/tentor/sessions/$session/activities/$activity/complete")->assertOk();

        $this->assertSame('GRADED', $this->resultStatus($result));
        $this->as_('suA', 'PUT', "/student/exam-results/$result/answers", ['question_id' => $question, 'answer' => 'B'])
            ->assertStatus(422);
        $this->as_('suA', 'GET', "/student/exam-results/$result")
            ->assertJsonPath('data.score', 100)
            ->assertJsonPath('data.show_review', true);
    }

    public function test_kunci_tertahan_selama_ujian_yang_sama_masih_berjalan_di_sesi_lain(): void
    {
        [$exam] = $this->publishedExam();
        [$session, $activity] = $this->runningExamActivity($exam);
        $result = $this->startExam('suA', $exam, $activity);
        $this->as_('tuA', 'PATCH', "/tentor/sessions/$session/activities/$activity/complete")->assertOk();
        $this->runningExamActivity($exam, 'ssB');

        $this->as_('suA', 'GET', "/student/exam-results/$result")->assertJsonPath('data.show_review', false);
    }

    public function test_sesi_diselesaikan_admin_ikut_mengumpulkan_ujian(): void
    {
        [$exam] = $this->publishedExam();
        [$session, $activity] = $this->runningExamActivity($exam);
        $result = $this->startExam('suA', $exam, $activity);
        $this->insert('academic.tentor_attendances', [
            'session_id' => $session, 'tentor_id' => $this->f['tA'], 'attendance_status' => 'HADIR',
            'checked_out_at' => '2027-03-10 02:30:00',
        ]);
        foreach (['sA', 'sB'] as $student) {
            $this->insert('academic.student_attendances', [
                'session_id' => $session, 'student_id' => $this->f[$student], 'attendance_status' => 'HADIR',
            ]);
        }

        $this->at('2027-03-11 08:00');
        $this->as_('admin', 'POST', "/admin/attendances/sessions/$session/complete", ['reason' => 'Tentor lupa mengakhiri'])->assertOk();

        $this->assertNotSame('IN_PROGRESS', $this->resultStatus($result));
    }

    public function test_penjadwal_menyelesaikan_percobaan_yang_waktunya_habis(): void
    {
        [$exam, $question] = $this->scheduledExam();
        $result = $this->startExam('suB', $exam);
        $this->as_('suB', 'PUT', "/student/exam-results/$result/answers", ['question_id' => $question, 'answer' => 'A']);

        $this->at('2027-03-10 08:10');
        Artisan::call('exams:finalize-expired');
        $this->assertSame('IN_PROGRESS', $this->resultStatus($result));

        $this->at('2027-03-11 08:00');
        Artisan::call('exams:finalize-expired');

        $this->assertSame('GRADED', $this->resultStatus($result));
        $this->as_('admin', 'GET', "/admin/exams/$exam/results")->assertJsonPath('summary.total', 1)
            ->assertJsonPath('data.0.score', 100)
            ->assertJsonPath('data.0.submitted_at', '2027-03-10 08:30');
    }

    public function test_ujian_terbit_tidak_bisa_dikosongkan(): void
    {
        [$exam, $question] = $this->publishedExam();

        $this->as_('admin', 'DELETE', "/admin/exams/$exam/questions/$question")->assertStatus(422);
        $this->as_('admin', 'PUT', "/admin/exams/$exam/questions/$question", $this->questionData(['is_active' => false]))
            ->assertStatus(422);

        // Boleh setelah ada soal aktif pengganti
        $this->as_('admin', 'POST', "/admin/exams/$exam/questions", $this->questionData())->assertSuccessful();
        $this->as_('admin', 'DELETE', "/admin/exams/$exam/questions/$question")->assertOk();
    }

    public function test_ujian_tanpa_soal_aktif_tidak_bisa_dimulai(): void
    {
        [$exam, $question] = $this->scheduledExam();
        DB::table('exam.questions')->where('id', $question)->update(['is_active' => false]);

        $this->as_('suA', 'POST', "/student/exams/$exam/start")->assertStatus(422);
    }

    public function test_admin_mengulang_percobaan_dengan_alasan_yang_dicatat(): void
    {
        [$exam] = $this->scheduledExam();
        $result = $this->startExam('suA', $exam);
        $this->as_('suA', 'POST', "/student/exam-results/$result/submit")->assertOk();

        $this->as_('admin', 'POST', "/admin/exam-results/$result/reset", [])->assertStatus(422);
        $this->as_('tuA', 'POST', "/admin/exam-results/$result/reset", ['reason' => 'HP mati'])->assertForbidden();
        $this->as_('admin', 'POST', "/admin/exam-results/$result/reset", ['reason' => 'HP siswa mati'])->assertOk()
            ->assertJsonPath('data.can_retake', true);

        $this->assertDatabaseMissing('exam.exam_results', ['id' => $result]);
        $log = DB::table('logs.activity_logs')->where('activity', 'like', '%HP siswa mati%')->first();
        $this->assertSame($this->f['admin'], $log->user_id);
        $this->assertStringContainsString('Terjadwal', $log->activity);

        $this->assertNotSame($result, $this->startExam('suA', $exam));
    }

    public function test_ulang_percobaan_memberi_tahu_bila_ujian_sudah_ditutup(): void
    {
        [$exam] = $this->scheduledExam();
        $result = $this->startExam('suA', $exam);
        $this->as_('suA', 'POST', "/student/exam-results/$result/submit")->assertOk();
        $this->at('2027-03-11 08:00');

        $this->as_('admin', 'POST', "/admin/exam-results/$result/reset", ['reason' => 'HP siswa mati'])->assertOk()
            ->assertJsonPath('data.can_retake', false);
    }

    public function test_urutan_soal_diacak_per_siswa_dan_tetap_untuk_siswa_yang_sama(): void
    {
        [$exam, $original] = $this->examWithQuestions(8);
        $a = $this->startExam('suA', $exam);
        $b = $this->startExam('suB', $exam);

        $orderA = $this->studentOrder('suA', $a);
        $this->assertNotSame($original, $orderA);
        $this->assertNotSame($orderA, $this->studentOrder('suB', $b));
        $this->assertSame($orderA, $this->studentOrder('suA', $a));
        $this->assertEqualsCanonicalizing($original, $orderA);

        // Pembahasan siswa memakai urutan yang ia kerjakan; admin tetap urutan asli
        $this->as_('suA', 'POST', "/student/exam-results/$a/submit")->assertOk();
        $review = collect($this->as_('suA', 'GET', "/student/exam-results/$a")->json('data.answers'));
        $this->assertSame($orderA, $review->pluck('question_id')->all());
        $this->assertSame(range(1, 8), $review->pluck('order_no')->all());
        $this->assertSame($original, collect($this->as_('admin', 'GET', "/admin/exam-results/$a")->json('data.answers'))->pluck('question_id')->all());
    }

    public function test_acak_soal_bisa_dimatikan_dan_terkunci_setelah_dikerjakan(): void
    {
        [$exam, $original] = $this->examWithQuestions(8, ['shuffle_questions' => false]);
        $this->as_('admin', 'GET', "/admin/exams/$exam")->assertJsonPath('data.shuffle_questions', false);
        $this->assertSame($original, $this->studentOrder('suA', $this->startExam('suA', $exam)));

        $this->as_('admin', 'PUT', "/admin/exams/$exam", [
            'subject_id' => $this->f['subject'], 'title' => 'Terjadwal', 'duration' => 30, 'shuffle_questions' => true,
        ])->assertStatus(422);
    }

    public function test_pilihan_jawaban_diacak_dengan_huruf_menurut_posisi(): void
    {
        $options = ['option_a' => 'satu', 'option_b' => 'dua', 'option_c' => 'tiga', 'option_d' => 'empat', 'option_e' => 'lima'];
        [$exam] = $this->examWithQuestions(8, questionExtra: $options + ['correct_answer' => 'C'], first: $options + ['correct_answer' => 'C']);
        $result = $this->startExam('suA', $exam);
        $questions = collect($this->as_('suA', 'GET', "/student/exam-results/$result")->json('data.questions'));

        foreach ($questions as $question) {
            // Huruf yang dilihat siswa berurutan, sedangkan key yang dikirim balik tetap milik isinya
            $this->assertSame(['A', 'B', 'C', 'D', 'E'], array_column($question['options'], 'label'));
            $this->assertEqualsCanonicalizing(
                ['A:satu', 'B:dua', 'C:tiga', 'D:empat', 'E:lima'],
                array_map(fn($o) => "{$o['key']}:{$o['text']}", $question['options'])
            );
        }
        $this->assertTrue($questions->contains(fn($q) => array_column($q['options'], 'key') !== ['A', 'B', 'C', 'D', 'E']));

        foreach ($questions as $question) {
            $correct = collect($question['options'])->firstWhere('text', 'tiga');
            $this->as_('suA', 'PUT', "/student/exam-results/$result/answers", ['question_id' => $question['id'], 'answer' => $correct['key']])->assertOk();
        }
        $this->as_('suA', 'POST', "/student/exam-results/$result/submit")->assertOk();
        $this->at('2027-03-10 12:00');

        $review = $this->as_('suA', 'GET', "/student/exam-results/$result")->assertJsonPath('data.score', 100)->json('data.answers');
        $this->assertSame($questions->pluck('options')->all(), array_column($review, 'options'));

        $admin = $this->as_('admin', 'GET', "/admin/exam-results/$result")->json('data.answers.0.options');
        $this->assertSame(['A', 'B', 'C', 'D', 'E'], array_column($admin, 'key'));
        $this->assertSame(['A', 'B', 'C', 'D', 'E'], array_column($admin, 'label'));
    }

    public function test_pilihan_tidak_diacak_bila_acak_dimatikan(): void
    {
        $options = ['option_a' => 'satu', 'option_b' => 'dua', 'option_c' => 'tiga', 'option_d' => 'empat'];
        [$exam] = $this->examWithQuestions(8, ['shuffle_questions' => false], $options, $options);
        $result = $this->startExam('suA', $exam);

        foreach ($this->as_('suA', 'GET', "/student/exam-results/$result")->json('data.questions') as $question) {
            $this->assertSame(['A', 'B', 'C', 'D'], array_column($question['options'], 'key'));
        }
    }

    /** @return array{0: string, 1: list<string>} id ujian terjadwal & id soal sesuai urutan asli */
    private function examWithQuestions(int $count, array $extra = [], array $questionExtra = [], array $first = []): array
    {
        [$exam, $firstId] = $this->publishedExam('Terjadwal', $extra + [
            'opens_at' => '2027-03-10 07:00', 'closes_at' => '2027-03-10 12:00', 'class_ids' => [$this->f['cA']],
        ]);
        if ($first) {
            $this->as_('admin', 'PUT', "/admin/exams/$exam/questions/$firstId", $this->questionData($first))->assertOk();
        }
        $ids = [$firstId];
        for ($i = 1; $i < $count; $i++) {
            $ids[] = $this->as_('admin', 'POST', "/admin/exams/$exam/questions", $this->questionData($questionExtra))->json('data.id');
        }

        return [$exam, $ids];
    }

    private function studentOrder(string $who, string $result): array
    {
        return collect($this->as_($who, 'GET', "/student/exam-results/$result")->json('data.questions'))->pluck('id')->all();
    }

    private function at(string $wib): void
    {
        Carbon::setTestNow(Carbon::parse($wib, 'Asia/Jakarta'));
    }

    private function as_(string $who, string $method, string $uri, array $data = []): TestResponse
    {
        return $this->api($method, $uri, $this->tokenFor($this->f[$who]), $data);
    }

    private function questionData(array $extra = []): array
    {
        return $extra + [
            'question_type' => 'MULTIPLE_CHOICE', 'question' => '1+1', 'option_a' => '2', 'option_b' => '3',
            'correct_answer' => 'A', 'score' => 1,
        ];
    }

    /** @return array{0: string, 1: string} id ujian & soal */
    private function publishedExam(string $title = 'Kuis', array $extra = []): array
    {
        $exam = $this->as_('admin', 'POST', '/admin/exams', ['subject_id' => $this->f['subject'], 'title' => $title, 'duration' => 30] + $extra)
            ->assertSuccessful()->json('data.id');
        $question = $this->as_('admin', 'POST', "/admin/exams/$exam/questions", $this->questionData())->json('data.id');
        $this->as_('admin', 'PATCH', "/admin/exams/$exam/status", ['status' => 'PUBLISHED'])->assertOk();

        return [$exam, $question];
    }

    private function scheduledExam(): array
    {
        return $this->publishedExam('Terjadwal', [
            'opens_at' => '2027-03-10 07:00', 'closes_at' => '2027-03-10 12:00', 'class_ids' => [$this->f['cA']],
        ]);
    }

    /** @return array{0: string, 1: string} id sesi & aktivitas */
    private function runningExamActivity(string $exam, string $fixtureSession = 'ssA'): array
    {
        $isA = $fixtureSession === 'ssA';
        $session = $this->insert('academic.schedule_sessions', [
            'schedule_id' => $this->f[$isA ? 'schA' : 'schB'], 'subject_id' => $this->f['subject'],
            'tentor_id' => $this->f[$isA ? 'tA' : 'tB'], 'day_of_week' => 3, 'meeting_no' => 9,
            'session_date' => '2027-03-10', 'start_time' => '08:00', 'end_time' => '09:30', 'status' => 'IN_PROGRESS',
        ]);
        $activity = $this->insert('academic.session_activities', [
            'schedule_session_id' => $session, 'activity_type' => 'EXAM', 'title' => 'Kuis', 'activityable_type' => 'exam',
            'activityable_id' => $exam, 'status' => 'IN_PROGRESS', 'display_order' => 1,
        ]);

        return [$session, $activity];
    }

    private function startExam(string $who, string $exam, ?string $activity = null): string
    {
        return $this->as_($who, 'POST', "/student/exams/$exam/start", $activity ? ['session_activity_id' => $activity] : [])
            ->assertOk()->json('data.result_id');
    }

    private function resultStatus(string $result): string
    {
        return DB::table('exam.exam_results')->where('id', $result)->value('status');
    }
}
