<?php

namespace Tests\Feature\Academic;

use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Ambil soal dari ujian lain bermapel sama: disalin menjadi baris baru, aslinya tidak tersentuh. */
class QuestionImportTest extends TestCase
{
    use BuildsAuditFixtures;

    private string $source;

    private string $target;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        $this->source = $this->exam('UH 1');
        $this->target = $this->exam('UH 2');
    }

    public function test_daftar_sumber_hanya_dari_ujian_lain_pada_mapel_yang_sama(): void
    {
        $this->question($this->source, ['question' => 'Soal sumber']);
        $this->question($this->target, ['question' => 'Soal milik tujuan sendiri']);
        $otherSubject = $this->insert('master.subjects', [
            'code' => 'LAIN', 'name' => 'Mapel Lain',
            'education_level_id' => DB::table('master.subjects')->where('id', $this->f['subject'])->value('education_level_id'),
        ]);
        $this->question($this->exam('Mapel lain', $otherSubject), ['question' => 'Soal mapel lain']);
        $this->question($this->source, ['question' => 'Soal nonaktif', 'is_active' => false]);

        $response = $this->sources()->assertOk();

        $response->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.question', 'Soal sumber')
            ->assertJsonPath('data.0.correct_answer', 'A')
            ->assertJsonPath('data.0.source_exam_title', 'UH 1')
            ->assertJsonPath('data.0.already_added', false)
            ->assertJsonPath('exams.0.id', $this->source);
    }

    public function test_soal_yang_sama_persis_tampil_sekali_dan_yang_berbeda_tersendiri(): void
    {
        $third = $this->exam('Tryout');
        $this->question($this->source, ['question' => 'Soal kembar']);
        $this->question($third, ['question' => 'Soal kembar', 'score' => 5]);
        $this->question($third, ['question' => 'Soal kembar', 'correct_answer' => 'B']);

        $rows = collect($this->sources()->json('data'));

        $this->assertCount(2, $rows);
        $this->assertSame(1, $rows->firstWhere('correct_answer', 'A')['other_count']);
        $this->assertSame(0, $rows->firstWhere('correct_answer', 'B')['other_count']);
    }

    public function test_saring_menurut_teks_ujian_dan_tipe(): void
    {
        $third = $this->exam('Tryout');
        $this->question($this->source, ['question' => 'Pecahan senilai']);
        $this->question($third, ['question_type' => 'ESSAY', 'question' => 'Jelaskan bangun datar']);

        $this->sources('keyword=pecahan')->assertJsonCount(1, 'data')->assertJsonPath('data.0.question', 'Pecahan senilai');
        $this->sources("source_exam_id=$third")->assertJsonCount(1, 'data')->assertJsonPath('data.0.question_type', 'ESSAY');
        $this->sources('type=ESSAY')->assertJsonCount(1, 'data');
        // Pilihan ujian di saringan tetap lengkap walau hasilnya disaring
        $this->sources('type=ESSAY')->assertJsonCount(2, 'exams');
    }

    public function test_menyalin_menjadi_baris_baru_dan_mengedit_salinan_tidak_mengubah_asli(): void
    {
        $original = $this->question($this->source, ['question' => 'Asli', 'score' => 3]);
        $this->question($this->target, ['question' => 'Sudah ada']);
        // Ujian sumber sudah pernah dikerjakan: soalnya terkunci, tetapi tetap bisa disalin
        $this->insert('exam.exam_results', ['exam_id' => $this->source, 'student_id' => $this->f['sA'], 'status' => 'GRADED']);

        $this->import([$original])->assertOk()->assertJsonPath('data.imported', 1)->assertJsonPath('data.skipped', 0);

        $copy = DB::table('exam.questions')->where('exam_id', $this->target)->where('question', 'Asli')->first();
        $this->assertNotSame($original, $copy->id);
        $this->assertSame([2, 3, 'A'], [(int) $copy->order_no, (int) $copy->score, $copy->correct_answer]);

        $this->as_('PUT', "/admin/exams/{$this->target}/questions/{$copy->id}", $this->questionData(['question' => 'Diedit']))->assertOk();
        $this->assertSame('Asli', DB::table('exam.questions')->where('id', $original)->value('question'));

        // Versi yang sudah diedit muncul tersendiri bagi ujian berikutnya
        $texts = collect($this->as_('GET', "/admin/exams/{$this->exam('UH 3')}/question-sources")->json('data'))->pluck('question');
        $this->assertContains('Asli', $texts);
        $this->assertContains('Diedit', $texts);
    }

    public function test_soal_yang_sudah_ada_di_tujuan_tidak_disalin_lagi(): void
    {
        $original = $this->question($this->source, ['question' => 'Sama']);
        $twin = $this->question($this->exam('Tryout'), ['question' => 'Sama']);

        $this->import([$original, $twin])->assertJsonPath('data.imported', 1)->assertJsonPath('data.skipped', 1);
        $this->import([$original])->assertJsonPath('data.imported', 0)->assertJsonPath('data.skipped', 1);
        $this->sources()->assertJsonPath('data.0.already_added', true);

        $this->assertSame(1, DB::table('exam.questions')->where('exam_id', $this->target)->count());
    }

    public function test_menolak_soal_mapel_lain_ujian_terkunci_dan_peran_bukan_admin(): void
    {
        $original = $this->question($this->source);
        $otherSubject = $this->insert('master.subjects', [
            'code' => 'LAIN', 'name' => 'Mapel Lain',
            'education_level_id' => DB::table('master.subjects')->where('id', $this->f['subject'])->value('education_level_id'),
        ]);
        $foreign = $this->question($this->exam('Mapel lain', $otherSubject));

        $this->import([$original, $foreign])->assertStatus(422);
        $this->assertSame(0, DB::table('exam.questions')->where('exam_id', $this->target)->count());

        $this->api('GET', "/admin/exams/{$this->target}/question-sources", $this->tokenFor($this->f['tuA']))->assertForbidden();

        $this->insert('exam.exam_results', ['exam_id' => $this->target, 'student_id' => $this->f['sA'], 'status' => 'GRADED']);
        $this->import([$original])->assertStatus(422);
    }

    private function as_(string $method, string $uri, array $data = []): TestResponse
    {
        return $this->api($method, $uri, $this->tokenFor($this->f['admin']), $data);
    }

    private function sources(string $query = ''): TestResponse
    {
        return $this->as_('GET', "/admin/exams/{$this->target}/question-sources?$query");
    }

    private function import(array $ids): TestResponse
    {
        return $this->as_('POST', "/admin/exams/{$this->target}/questions/import", ['question_ids' => $ids]);
    }

    private function exam(string $title, ?string $subject = null): string
    {
        return $this->as_('POST', '/admin/exams', ['subject_id' => $subject ?? $this->f['subject'], 'title' => $title, 'duration' => 30])
            ->assertSuccessful()->json('data.id');
    }

    private function questionData(array $extra = []): array
    {
        return $extra + [
            'question_type' => 'MULTIPLE_CHOICE', 'question' => '1+1', 'option_a' => '2', 'option_b' => '3',
            'correct_answer' => 'A', 'score' => 1,
        ];
    }

    private function question(string $exam, array $extra = []): string
    {
        return $this->as_('POST', "/admin/exams/$exam/questions", $this->questionData($extra))->assertSuccessful()->json('data.id');
    }
}
