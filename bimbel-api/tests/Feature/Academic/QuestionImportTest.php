<?php

namespace Tests\Feature\Academic;

use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Ambil soal dari ujian lain (disaring menurut jenjang, tingkat, mapel): disalin menjadi baris baru, aslinya tidak tersentuh. */
class QuestionImportTest extends TestCase
{
    use BuildsAuditFixtures;

    private string $source;

    private string $target;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        DB::table('master.subjects')->where('id', $this->f['subject'])->update(['education_level_id' => $this->level('SD', 5)]);
        $this->source = $this->exam('UH 1');
        $this->target = $this->exam('UH 2');
    }

    public function test_saring_menurut_mapel_tingkat_dan_jenjang(): void
    {
        $this->question($this->source, ['question' => 'Soal sumber']);
        $this->question($this->target, ['question' => 'Soal milik tujuan sendiri']);
        $this->question($this->source, ['question' => 'Soal nonaktif', 'is_active' => false]);
        $level = DB::table('master.subjects')->where('id', $this->f['subject'])->value('education_level_id');
        $sameLevel = $this->subject('Mapel Setingkat', $level);
        $this->question($this->exam('Setingkat', $sameLevel), ['question' => 'Soal setingkat']);
        $otherLevel = $this->level('SMA', 12);
        $this->question($this->exam('Beda jenjang', $this->subject('Mapel SMA', $otherLevel)), ['question' => 'Soal SMA']);

        $texts = fn (string $query) => collect($this->sources($query)->assertOk()->json('data'))->pluck('question')->sort()->values()->all();

        $this->assertSame(['Soal sumber'], $texts("subject_id={$this->f['subject']}"));
        $this->assertSame(['Soal setingkat', 'Soal sumber'], $texts("education_level_id=$level"));
        $this->assertSame(['Soal SMA'], $texts('education_level=SMA'));
        $this->assertSame(['Soal SMA', 'Soal setingkat', 'Soal sumber'], $texts(''));

        $this->sources("subject_id={$this->f['subject']}")
            ->assertJsonPath('data.0.correct_answer', 'A')
            ->assertJsonPath('data.0.source_exam_title', 'UH 1')
            ->assertJsonPath('data.0.already_added', false)
            // Pilihan ujian mengikuti saringan mapel; pilihan mapel tetap lengkap
            ->assertJsonCount(1, 'exams')
            ->assertJsonCount(3, 'subjects');

        $sma = collect($this->sources('education_level=SMA')->json('data.0'));
        $this->assertSame('Mapel SMA · SMA Kelas 12', $sma['source_subject']);
    }

    public function test_mapel_ujian_tujuan_selalu_ada_di_pilihan_walau_belum_punya_soal_lama(): void
    {
        $this->sources()->assertOk()
            ->assertJsonCount(0, 'data')
            ->assertJsonPath('subjects.0.id', $this->f['subject']);
    }

    public function test_boleh_menyalin_soal_dari_mapel_lain(): void
    {
        $foreign = $this->question($this->exam('Beda jenjang', $this->subject('Mapel SMA', $this->level('SMA', 12))));

        $this->import([$foreign])->assertOk()->assertJsonPath('data.imported', 1);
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

    public function test_menolak_soal_milik_tujuan_sendiri_soal_nonaktif_ujian_terkunci_dan_peran_bukan_admin(): void
    {
        $original = $this->question($this->source);
        $own = $this->question($this->target, ['question' => 'Milik tujuan']);
        $inactive = $this->question($this->source, ['question' => 'Nonaktif', 'is_active' => false]);

        $this->import([$original, $own])->assertStatus(422);
        $this->import([$inactive])->assertStatus(422);
        $this->assertSame(1, DB::table('exam.questions')->where('exam_id', $this->target)->count());

        $this->api('GET', "/admin/exams/{$this->target}/question-sources", $this->tokenFor($this->f['tuA']))->assertForbidden();

        $this->insert('exam.exam_results', ['exam_id' => $this->target, 'student_id' => $this->f['sA'], 'status' => 'GRADED']);
        $this->import([$original])->assertStatus(422);
    }

    private function level(string $jenjang, int $grade): string
    {
        return DB::table('master.education_levels')->where(['education_level' => $jenjang, 'grade_level' => $grade])->value('id')
            ?? $this->insert('master.education_levels', [
                'level_code' => "UJI-$jenjang$grade", 'education_level' => $jenjang, 'grade_level' => $grade,
                'display_name' => "$jenjang Kelas $grade", 'sort_order' => 900,
            ]);
    }

    private function subject(string $name, string $level): string
    {
        return $this->insert('master.subjects', ['code' => substr(md5($name), 0, 8), 'name' => $name, 'education_level_id' => $level]);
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
