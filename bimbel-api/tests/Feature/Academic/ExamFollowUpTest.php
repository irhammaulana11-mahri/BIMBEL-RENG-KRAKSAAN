<?php

namespace Tests\Feature\Academic;

use App\Models\Admin\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Tindak lanjut ujian: siapa yang belum mengumpulkan, notifikasi, dan penilaian. */
class ExamFollowUpTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        DB::table('academic.class_students')->insert([
            'id' => (string) Str::uuid(), 'class_id' => $this->f['cA'], 'student_id' => $this->f['sB'],
            'created_at' => now(), 'updated_at' => now(),
        ]);
        Carbon::setTestNow(Carbon::parse('2027-03-10 08:00', 'Asia/Jakarta'));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_hasil_menyertakan_siswa_yang_belum_mengumpulkan(): void
    {
        [$exam] = $this->essayExam();
        $this->submit('suA', $exam);
        $url = "/admin/exams/$exam/results";

        $this->as_('admin', 'GET', $url)->assertOk()
            ->assertJsonCount(1, 'not_submitted')
            ->assertJsonPath('not_submitted.0.student_id', $this->f['sB'])
            ->assertJsonPath('not_submitted.0.status', 'NOT_STARTED');

        $this->start('suB', $exam);
        $this->as_('admin', 'GET', $url)->assertJsonPath('not_submitted.0.status', 'IN_PROGRESS');

        // Filter status hasil tidak membuat yang sudah mengumpulkan terhitung belum
        $this->as_('admin', 'GET', "$url?status=GRADED")->assertJsonCount(1, 'not_submitted');
    }

    public function test_peserta_ujian_sesi_diambil_dari_kelas_yang_menjalankannya(): void
    {
        [$exam] = $this->essayExam(scheduled: false);
        $this->as_('admin', 'GET', "/admin/exams/$exam/results")->assertJsonCount(0, 'not_submitted');

        $this->insert('academic.session_activities', [
            'schedule_session_id' => $this->f['ssA'], 'activity_type' => 'EXAM', 'title' => 'Kuis', 'activityable_type' => 'exam',
            'activityable_id' => $exam, 'status' => 'COMPLETED', 'display_order' => 1,
        ]);

        $this->as_('admin', 'GET', "/admin/exams/$exam/results")->assertJsonCount(2, 'not_submitted');
    }

    public function test_tentor_penanggung_jawab_diberi_tahu_sekali_sampai_dibaca(): void
    {
        [$exam] = $this->essayExam(['tutor_id' => $this->f['tA']]);
        $this->submit('suA', $exam);
        $this->submit('suB', $exam);

        $notes = $this->inbox('tuA', 'exam_essay_pending');
        $this->assertCount(1, $notes);
        $this->assertSame('/tentor/evaluations', $notes[0]['link']);
        $this->assertStringContainsString('Essay Uji', $notes[0]['message']);
        $this->assertSame([], $this->inbox('admin', 'exam_essay_pending'));
    }

    public function test_tanpa_tentor_admin_yang_diberi_tahu(): void
    {
        [$exam] = $this->essayExam();
        $this->submit('suA', $exam);

        $this->assertSame('/admin/exam?perlu=nilai', $this->inbox('admin', 'exam_essay_pending')[0]['link']);
    }

    public function test_ujian_berbeda_dengan_judul_sama_tetap_diberitahukan(): void
    {
        $this->submit('suA', $this->essayExam()[0]);
        $this->submit('suA', $this->essayExam()[0]);

        $this->assertCount(2, $this->inbox('admin', 'exam_essay_pending'));
    }

    public function test_siswa_dan_orang_tua_diberi_tahu_saat_essay_selesai_dinilai(): void
    {
        [$exam] = $this->essayExam();
        $result = $this->submit('suA', $exam);
        $this->assertSame([], $this->inbox('suA', 'exam_graded'));

        $this->grade($result, ['feedback' => 'Bagus'])->assertOk();
        $this->grade($result)->assertOk();

        $this->assertCount(1, $this->inbox('suA', 'exam_graded'));
        $this->assertSame('/student/exams', $this->inbox('suA', 'exam_graded')[0]['link']);
        $this->assertSame('/parent/exam', $this->inbox('puA', 'exam_graded')[0]['link']);
        $this->assertSame([], $this->inbox('puB', 'exam_graded'));
    }

    public function test_catatan_umum_bisa_dikosongkan_tetapi_tidak_hilang_bila_tidak_dikirim(): void
    {
        [$exam] = $this->essayExam();
        $result = $this->submit('suA', $exam);
        $this->grade($result, ['feedback' => 'Bagus']);

        $this->grade($result)->assertJsonPath('data.feedback', 'Bagus');
        $this->grade($result, ['feedback' => null])->assertJsonPath('data.feedback', null);
    }

    public function test_daftar_ujian_bisa_disaring_yang_perlu_dinilai_dan_dashboard_menautkannya(): void
    {
        [$pending] = $this->essayExam();
        $this->essayExam();
        $this->submit('suA', $pending);

        $this->as_('admin', 'GET', '/admin/exams?needs_grading=1')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $pending);

        $inbox = collect($this->as_('admin', 'GET', '/admin/dashboard')->assertOk()->json('data.inbox'))->keyBy('key');
        $this->assertSame('/admin/exam?perlu=nilai', $inbox['essays']['link']);
    }

    public function test_tentor_melihat_siswa_yang_belum_mengumpulkan_pada_ujiannya(): void
    {
        [$exam] = $this->essayExam(['tutor_id' => $this->f['tA']]);
        $this->submit('suA', $exam);

        $this->as_('tuA', 'GET', '/tentor/exam-results/not-submitted')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.exam_id', $exam)
            ->assertJsonPath('data.0.exam_title', 'Essay Uji')
            // Waktu dikirim dalam WIB seperti daftar ujian lain
            ->assertJsonPath('data.0.closes_at', '2027-03-10T12:00')
            ->assertJsonCount(1, 'data.0.students')
            ->assertJsonPath('data.0.students.0.student_id', $this->f['sB'])
            ->assertJsonPath('data.0.students.0.status', 'NOT_STARTED');
        $this->as_('tuB', 'GET', '/tentor/exam-results/not-submitted')->assertOk()->assertJsonCount(0, 'data');

        // Ujian yang sudah ditutup lebih dari 30 hari tidak lagi ditagih
        Carbon::setTestNow(Carbon::parse('2027-05-01 08:00', 'Asia/Jakarta'));
        $this->as_('tuA', 'GET', '/tentor/exam-results/not-submitted')->assertJsonCount(0, 'data');
    }

    public function test_tentor_melihat_peserta_ujian_pada_sesinya_saja(): void
    {
        // Ujian terjadwal untuk Kelas A dan B; tentor B hanya menjalankan di sesinya (Kelas B)
        [$exam] = $this->essayExam(['class_ids' => [$this->f['cA'], $this->f['cB']], 'opens_at' => '2027-03-10 07:00', 'closes_at' => '2027-03-10 12:00']);
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssB'])->update(['session_date' => '2027-03-09']);
        $this->insert('academic.session_activities', [
            'schedule_session_id' => $this->f['ssB'], 'activity_type' => 'EXAM', 'title' => 'Kuis', 'activityable_type' => 'exam',
            'activityable_id' => $exam, 'status' => 'COMPLETED', 'display_order' => 1,
        ]);

        $this->as_('tuB', 'GET', '/tentor/exam-results/not-submitted')->assertOk()
            ->assertJsonCount(1, 'data.0.students')
            ->assertJsonPath('data.0.students.0.student_id', $this->f['sB']);
        $this->as_('tuA', 'GET', '/tentor/exam-results/not-submitted')->assertJsonCount(0, 'data');
    }

    private function as_(string $who, string $method, string $uri, array $data = []): TestResponse
    {
        return $this->api($method, $uri, $this->tokenFor($this->f[$who]), $data);
    }

    private function inbox(string $key, string $kind): array
    {
        return User::findOrFail($this->f[$key])->notifications()->get()->map->data->where('kind', $kind)->values()->all();
    }

    /** @return array{0: string} id ujian terbit dengan satu soal essay */
    private function essayExam(array $extra = [], bool $scheduled = true): array
    {
        if ($scheduled) {
            $extra += ['opens_at' => '2027-03-10 07:00', 'closes_at' => '2027-03-10 12:00', 'class_ids' => [$this->f['cA']]];
        }
        $exam = $this->as_('admin', 'POST', '/admin/exams', $extra + ['subject_id' => $this->f['subject'], 'title' => 'Essay Uji', 'duration' => 30])
            ->assertSuccessful()->json('data.id');
        $this->as_('admin', 'POST', "/admin/exams/$exam/questions", ['question_type' => 'ESSAY', 'question' => 'Jelaskan', 'score' => 10])->assertSuccessful();
        $this->as_('admin', 'PATCH', "/admin/exams/$exam/status", ['status' => 'PUBLISHED'])->assertOk();

        return [$exam];
    }

    private function start(string $who, string $exam): string
    {
        return $this->as_($who, 'POST', "/student/exams/$exam/start")->assertOk()->json('data.result_id');
    }

    private function submit(string $who, string $exam): string
    {
        $result = $this->start($who, $exam);
        $question = DB::table('exam.questions')->where('exam_id', $exam)->value('id');
        $this->as_($who, 'PUT', "/student/exam-results/$result/answers", ['question_id' => $question, 'answer' => 'Jawaban'])->assertOk();
        $this->as_($who, 'POST', "/student/exam-results/$result/submit")->assertOk();

        return $result;
    }

    private function grade(string $result, array $extra = []): TestResponse
    {
        $answer = DB::table('exam.exam_answers')->where('exam_result_id', $result)->value('id');

        return $this->as_('admin', 'PUT', "/admin/exam-results/$result/grade", $extra + ['grades' => [['answer_id' => $answer, 'score' => 8]]]);
    }
}
