<?php

namespace App\Http\Requests\Academic;

use App\Models\Academic\ClassRoom;
use App\Models\Admin\Student;
use App\Models\Admin\Subject;
use App\Services\Academic\ProgressReportService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validasi rapor untuk Admin, tentor, orang tua, dan siswa (berdasar method controller).
 */
class ProgressReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $period = ['required', 'date_format:Y-m'];
        $class = ['required', 'uuid', Rule::exists(ClassRoom::class, 'id')];
        $student = ['required', 'uuid', Rule::exists(Student::class, 'id')];
        $semester = [
            'academic_year' => ['required', 'integer', 'between:2000,2100'],
            'term'          => ['required', Rule::in(ProgressReportService::TERMS)],
        ];

        // Siswa hanya melihat miliknya sendiri, tidak mengirim student_id
        $own = $this->is('api/student/*') ? ['prohibited'] : $student;

        $level = ['nullable', 'string', 'max:20'];

        return match ($this->route()->getActionMethod()) {
            'recap' => [
                'period'          => $period,
                'education_level' => $level,
                'subject_id'      => ['nullable', 'uuid'],
                'class_id'   => ['nullable', 'uuid'],
                'student_id' => ['nullable', 'uuid'],
                'keyword'    => ['nullable', 'string', 'max:100'],
            ],
            'recapShow', 'recapTrend' => [
                'period'     => $period,
                'class_id'   => $class,
                'student_id' => $own,
            ],
            'semester' => $semester + [
                'education_level' => $level,
                'class_id' => ['nullable', 'uuid'],
                'keyword'  => ['nullable', 'string', 'max:100'],
                'status'   => ['nullable', 'in:DRAFT,PUBLISHED,draft,published'],
            ],
            'semesterShow' => $semester + ['class_id' => $class, 'student_id' => $student],
            'saveReport' => $semester + [
                'class_id'                                => $class,
                'student_id'                              => $student,
                'general_note'                            => ['present', 'nullable', 'string', 'max:2000'],
                'recommendation'                          => ['present', 'nullable', 'array'],
                'recommendation.summary'                  => ['nullable', 'string', 'max:2000'],
                'recommendation.developmental_note'       => ['nullable', 'string', 'max:2000'],
                'recommendation.strengths'                => ['nullable', 'array', 'max:10'],
                'recommendation.growth_areas'             => ['nullable', 'array', 'max:10'],
                'recommendation.learning_recommendations' => ['nullable', 'array', 'max:10'],
                'recommendation.parent_tips'              => ['nullable', 'array', 'max:10'],
                'recommendation.*.*'                      => ['nullable', 'string', 'max:500'],
            ],
            'publish' => $semester + [
                'class_id'      => $class,
                'student_ids'   => ['nullable', 'array'],
                'student_ids.*' => ['uuid', 'distinct'],
            ],
            // Tentor
            'notes' => ['period' => $period],
            'saveNotes' => [
                'period'             => $period,
                'class_id'           => $class,
                'subject_id'         => ['required', 'uuid', Rule::exists(Subject::class, 'id')],
                'notes'              => ['required', 'array', 'min:1'],
                'notes.*.student_id' => ['required', 'uuid', 'distinct'],
                'notes.*.note'       => ['nullable', 'string', 'max:2000'],
            ],
            default => [],
        };
    }

    public function messages(): array
    {
        return [
            'period.required'      => 'Periode rapor wajib diisi.',
            'period.date_format'   => 'Format periode harus YYYY-MM.',
            'class_id.required'    => 'Kelas wajib dipilih.',
            'student_id.required'  => 'Siswa wajib dipilih.',
            'notes.required'       => 'Tidak ada catatan yang dikirim.',
            'notes.*.note.max'     => 'Catatan maksimal 2000 karakter.',
            'general_note.max'     => 'Catatan bimbel maksimal 2000 karakter.',
        ];
    }

    public function period(): array
    {
        return ProgressReportService::parsePeriod($this->input('period'));
    }
}
