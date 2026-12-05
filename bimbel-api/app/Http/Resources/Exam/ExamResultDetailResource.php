<?php

namespace App\Http\Resources\Exam;

use App\Models\Exam\Question;
use App\Support\LocalTime;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Detail hasil ujian beserta jawaban per soal.
 *
 * additional:
 * - for_student (bool): kunci & pembahasan hanya tampil jika status GRADED dan ujian sudah ditutup
 */
class ExamResultDetailResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $forStudent = $this->additional['for_student'] ?? false;
        $reviewLocked = $forStudent && $this->status === 'GRADED' && !$this->resource->reviewOpen();
        $showReview = !$forStudent || ($this->status === 'GRADED' && !$reviewLocked);
        $closesAt = $this->exam->closes_at;

        $questions = Question::where('exam_id', $this->exam_id)->where('is_active', true)->orderBy('order_no')->get();
        $answers = $this->answers->keyBy('question_id');

        // Siswa melihat pembahasan dengan urutan dan nomor yang sama seperti saat mengerjakan
        if ($forStudent) {
            $questions = $this->exam->orderForAttempt($questions, $this->id)
                ->each(fn($question, $index) => $question->order_no = $index + 1);
        }

        $summary = (new ExamResultResource($this->resource))
            ->additional(['hide_ungraded' => $forStudent])
            ->toArray($request);

        return array_merge($summary, [
            'show_review' => $showReview,
            'review_locked' => $reviewLocked,
            'review_available_at' => $reviewLocked && $closesAt && now()->lessThan($closesAt)
                ? LocalTime::format($closesAt, 'Y-m-d H:i') : null,
            'answers'     => $questions->map(function ($question) use ($answers, $showReview, $forStudent) {
                $answer = $answers->get($question->id);

                $item = [
                    'answer_id'     => $answer?->id,
                    'question_id'   => $question->id,
                    'order_no'      => $question->order_no,
                    'question_type' => $question->question_type,
                    'question'      => $question->question,
                    'options'       => $this->exam->optionsForAttempt($question, $forStudent ? $this->id : null),
                    'max_score'     => $question->score,
                    'answer'        => $answer?->answer,
                    'needs_grading' => $answer !== null && $answer->graded_at === null,
                ];

                if ($showReview) {
                    $item += [
                        'correct_answer'   => $question->correct_answer,
                        'essay_answer'     => $question->essay_answer,
                        'is_correct'       => $answer?->is_correct,
                        'score'            => $answer ? (float) $answer->score : 0,
                        'teacher_feedback' => $answer?->teacher_feedback,
                    ];
                }

                return $item;
            })->values(),
        ]);
    }
}
