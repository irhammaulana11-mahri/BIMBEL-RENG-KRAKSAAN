<?php

namespace App\Services\Exam;

use App\Models\Admin\Subject;
use App\Models\Exam\Exam;
use App\Models\Exam\Question;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Ambil soal dari ujian lain, disaring menurut jenjang, tingkat, atau mapel.
 * Soal disalin menjadi baris baru, sehingga mengedit salinan tidak mengubah ujian lama maupun nilainya.
 */
class QuestionImportService
{
    // Soal dianggap sama bila semua ini sama; bobot nilai tidak ikut dibandingkan
    private const CONTENT_FIELDS = [
        'question_type', 'question', 'option_a', 'option_b', 'option_c', 'option_d', 'option_e', 'correct_answer', 'essay_answer',
    ];

    public function __construct(private ExamService $exams) {}

    /**
     * Soal aktif dari ujian lain, satu per isi yang sama (yang terbaru mewakili).
     * Cakupan: education_level (jenjang), education_level_id (tingkat), subject_id; kosong = semua.
     * Saringan: keyword, source_exam_id, type.
     */
    public function sources(Exam $target, array $filters = []): array
    {
        $questions = $this->inScope($this->candidates($target), $filters)
            ->with('exam.subject.educationLevel')->orderByDesc('created_at')->get();
        $existing = $this->contentKeys($target);

        $rows = $questions
            ->groupBy(fn ($q) => $this->contentKey($q))
            ->map(fn (Collection $same, $key) => $this->row($same, $existing->has($key), $filters))
            ->filter()
            ->values();

        return [
            'data' => $rows,
            'exams' => $questions->pluck('exam')->unique('id')->map(fn ($e) => ['id' => $e->id, 'title' => $e->title])->values(),
            'subjects' => $this->subjectOptions($target),
        ];
    }

    /** @return array{imported: int, skipped: int} */
    public function import(Exam $target, array $questionIds): array
    {
        if ($this->exams->hasResults($target)) {
            throw ValidationException::withMessages(['question_ids' => ['Soal tidak dapat ditambah karena sudah ada siswa yang mengerjakan ujian ini.']]);
        }

        return DB::transaction(function () use ($target, $questionIds) {
            // Kunci baris exam agar order_no tidak bentrok (unique exam_id + order_no)
            Exam::whereKey($target->id)->lockForUpdate()->first();

            $chosen = $this->candidates($target)->whereKey($questionIds)->get()->keyBy('id');
            if ($chosen->count() !== count($questionIds)) {
                throw ValidationException::withMessages(['question_ids' => ['Soal yang dipilih harus soal aktif dari ujian lain.']]);
            }

            $existing = $this->contentKeys($target);
            $order = Question::where('exam_id', $target->id)->max('order_no') ?? 0;
            $imported = 0;

            foreach ($questionIds as $id) {
                $source = $chosen[$id];
                $key = $this->contentKey($source);
                if ($existing->has($key)) {
                    continue;
                }

                Question::create($source->only([...self::CONTENT_FIELDS, 'score']) + [
                    'exam_id' => $target->id,
                    'order_no' => ++$order,
                    'is_active' => true,
                ]);
                $existing->put($key, true);
                $imported++;
            }

            return ['imported' => $imported, 'skipped' => count($questionIds) - $imported];
        });
    }

    private function candidates(Exam $target)
    {
        return Question::where('is_active', true)->where('exam_id', '!=', $target->id);
    }

    private function inScope(Builder $query, array $filters): Builder
    {
        if (! empty($filters['subject_id'])) {
            $query->whereHas('exam', fn ($q) => $q->where('subject_id', $filters['subject_id']));
        }
        if (! empty($filters['education_level_id'])) {
            $query->whereHas('exam.subject', fn ($q) => $q->where('education_level_id', $filters['education_level_id']));
        }
        if (! empty($filters['education_level'])) {
            $query->whereHas('exam.subject.educationLevel', fn ($q) => $q->where('education_level', $filters['education_level']));
        }

        return $query;
    }

    // Mapel yang punya soal lama, ditambah mapel ujian tujuan sebagai pilihan awal
    private function subjectOptions(Exam $target): Collection
    {
        $ids = Exam::whereIn('id', $this->candidates($target)->select('exam_id'))->pluck('subject_id')->push($target->subject_id);

        return Subject::with('educationLevel')->whereKey($ids->unique())->get()
            ->sortBy(fn ($s) => [$s->educationLevel?->sort_order, $s->educationLevel?->grade_level, $s->name])
            ->map(fn ($s) => [
                'id' => $s->id,
                'name' => $s->name,
                'education_level' => $s->educationLevel?->education_level,
                'education_level_id' => $s->education_level_id,
                'level_name' => $s->educationLevel?->display_name,
            ])
            ->values();
    }

    // Satu baris daftar untuk soal-soal yang isinya sama; null bila tidak lolos saringan
    private function row(Collection $same, bool $alreadyAdded, array $filters): ?array
    {
        $match = $same;
        if (! empty($filters['source_exam_id'])) {
            $match = $match->where('exam_id', $filters['source_exam_id']);
        }

        $question = $match->first();
        if (! $question) {
            return null;
        }
        if (! empty($filters['type']) && $question->question_type !== $filters['type']) {
            return null;
        }
        if (! empty($filters['keyword']) && mb_stripos($question->question, trim($filters['keyword'])) === false) {
            return null;
        }

        return $question->only(['id', ...self::CONTENT_FIELDS, 'score']) + [
            'source_exam_title' => $question->exam->title,
            'source_subject' => collect([$question->exam->subject?->name, $question->exam->subject?->educationLevel?->display_name])->filter()->implode(' · '),
            'other_count' => $same->pluck('exam_id')->unique()->count() - 1,
            'already_added' => $alreadyAdded,
        ];
    }

    private function contentKeys(Exam $exam): Collection
    {
        return Question::where('exam_id', $exam->id)->get()->mapWithKeys(fn ($q) => [$this->contentKey($q) => true]);
    }

    private function contentKey(Question $question): string
    {
        return md5(json_encode(array_map(fn ($field) => trim((string) $question->{$field}), self::CONTENT_FIELDS)));
    }
}
