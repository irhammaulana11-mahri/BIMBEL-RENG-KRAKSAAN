<?php

namespace App\Services\Exam;

use App\Models\Exam\Exam;
use App\Models\Exam\Question;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Ambil soal dari ujian lain pada mapel yang sama (mapel sudah menentukan jenjang & tingkat).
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
     * Filter: keyword, source_exam_id, type.
     */
    public function sources(Exam $target, array $filters = []): array
    {
        $questions = $this->candidates($target)->with('exam')->orderByDesc('created_at')->get();
        $existing = $this->contentKeys($target);

        $rows = $questions
            ->groupBy(fn ($q) => $this->contentKey($q))
            ->map(fn (Collection $same, $key) => $this->row($same, $existing->has($key), $filters))
            ->filter()
            ->values();

        return [
            'data' => $rows,
            'exams' => $questions->pluck('exam')->unique('id')->map(fn ($e) => ['id' => $e->id, 'title' => $e->title])->values(),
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
                throw ValidationException::withMessages(['question_ids' => ['Soal yang dipilih harus berasal dari ujian lain pada mata pelajaran yang sama.']]);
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
        return Question::where('is_active', true)
            ->where('exam_id', '!=', $target->id)
            ->whereHas('exam', fn ($q) => $q->where('subject_id', $target->subject_id));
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
