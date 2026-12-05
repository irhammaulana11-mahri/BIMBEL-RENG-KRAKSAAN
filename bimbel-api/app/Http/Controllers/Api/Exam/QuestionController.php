<?php

namespace App\Http\Controllers\Api\Exam;

use App\Http\Controllers\Controller;
use App\Http\Requests\Exam\QuestionRequest;
use App\Http\Resources\Exam\QuestionResource;
use App\Models\Exam\Exam;
use App\Models\Exam\Question;
use App\Services\Exam\ExamService;
use App\Services\Exam\QuestionImportService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class QuestionController extends Controller
{
    public function __construct(protected ExamService $examService) {}

    public function index(Exam $exam)
    {
        return QuestionResource::collection($exam->questions()->get())->additional([
            'meta' => [
                'is_locked'   => $this->examService->hasResults($exam),
                'total_score' => $exam->activeQuestions()->sum('score'),
            ],
        ]);
    }

    public function store(QuestionRequest $request, Exam $exam)
    {
        $question = $this->examService->createQuestion($exam, $request->validated());
        return new QuestionResource($question);
    }

    public function update(QuestionRequest $request, Exam $exam, Question $question)
    {
        abort_unless($question->exam_id === $exam->id, 404);

        return new QuestionResource($this->examService->updateQuestion($question, $request->validated()));
    }

    public function destroy(Exam $exam, Question $question)
    {
        abort_unless($question->exam_id === $exam->id, 404);

        $this->examService->deleteQuestion($question);
        return response()->json(['message' => 'Soal berhasil dihapus.']);
    }

    public function sources(Request $request, Exam $exam, QuestionImportService $importer)
    {
        $filters = $request->validate([
            'education_level'    => ['nullable', 'string', 'max:50'],
            'education_level_id' => ['nullable', 'uuid'],
            'subject_id'         => ['nullable', 'uuid'],
            'keyword'        => ['nullable', 'string', 'max:100'],
            'source_exam_id' => ['nullable', 'uuid'],
            'type'           => ['nullable', Rule::in(Question::TYPES)],
        ]);

        return response()->json($importer->sources($exam, $filters));
    }

    public function import(Request $request, Exam $exam, QuestionImportService $importer)
    {
        $data = $request->validate([
            'question_ids'   => ['required', 'array', 'min:1', 'max:200'],
            'question_ids.*' => ['required', 'uuid', 'distinct'],
        ], ['question_ids.required' => 'Pilih minimal satu soal.']);
        $result = $importer->import($exam, $data['question_ids']);

        $message = "{$result['imported']} soal disalin.";
        if ($result['skipped']) $message .= " {$result['skipped']} dilewati karena sudah ada.";

        return response()->json(['message' => $message, 'data' => $result]);
    }

    public function reorder(Request $request, Exam $exam)
    {
        $data = $request->validate([
            'question_ids'   => ['required', 'array', 'min:1'],
            'question_ids.*' => ['required', 'uuid', 'distinct'],
        ]);

        $this->examService->reorderQuestions($exam, $data['question_ids']);
        return response()->json(['message' => 'Urutan soal diperbarui.']);
    }
}
