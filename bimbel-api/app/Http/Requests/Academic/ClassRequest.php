<?php

namespace App\Http\Requests\Academic;

use App\Models\Academic\ClassRoom;
use App\Models\Website\Package;
use App\Models\Academic\LearningLocation;
use App\Models\Admin\Subject;
use App\Models\Admin\Student;
use App\Models\Admin\Tentor;
use App\Models\Admin\EducationLevel;
use App\Models\Admin\TentorSubject;
use App\Services\Academic\ClassRules;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ClassRequest extends FormRequest
{
    public function authorize(): bool {
        return true;
    }

    protected function prepareForValidation(): void {
        // Nilai bukan teks (mis. array) dibiarkan apa adanya agar ditolak aturan validasi, bukan membuat error di sini
        $upper = fn(string $key, ?string $default) => $this->filled($key)
            ? (is_string($this->input($key)) ? strtoupper(trim($this->input($key))) : $this->input($key))
            : $default;

        $classType = $upper('class_type', 'REGULER');
        // Lokasi mengikuti jenis kelas: PRIVATE = rumah siswa, ONLINE = di mana saja, REGULER = gedung bimbel
        if (in_array($classType, ['PRIVATE', 'ONLINE'], true)) {
            $this->merge(['learning_location_id' => null]);
        }

        $this->merge([
            'class_type'      => $classType,
            'education_level' => $upper('education_level', null),
            'status'          => $upper('status', 'ON_PROGRESS'),
        ]);
    }

    public function rules(): array {
        $classId = $this->route('class')?->id;

        return [
            'code'               => ['required', 'string', 'max:20', Rule::unique(ClassRoom::class, 'code')->ignore($classId)],
            'name'               => ['required', 'string', 'max:100'],
            'class_type'         => ['required', 'string', 'max:30'],
            'education_level_id' => ['required', 'uuid', Rule::exists(EducationLevel::class, 'id')],
            'education_level'    => ['required', 'string', 'max:20'],
            'package_id'         => ['nullable', 'uuid', Rule::exists(Package::class, 'id')],
            
            'meeting_per_month'  => [
                Rule::requiredIf(fn() => !$this->filled('package_id')),
                'nullable', 'integer', 'min:1', 'max:31'
            ],
            'duration_minutes'   => [
                Rule::requiredIf(fn() => !$this->filled('package_id')),
                'nullable', 'integer', 'min:1', 'max:480'
            ],
            
            'learning_location_id' => ['nullable', 'required_if:class_type,REGULER', 'uuid', Rule::exists(LearningLocation::class, 'id')],
            'max_students'         => ['required', 'integer', 'min:1', 'max:100'],
            'description'          => ['nullable', 'string'],
            'is_active'            => ['required', 'boolean'],
            'status'               => ['nullable', 'string', Rule::in(['DRAFT', 'ACTIVE', 'ON_PROGRESS', 'COMPLETED', 'SELESAI', 'ARCHIVED'])],

            // Array Mata Pelajaran & Plotting Tentor
            'subjects'                      => ['nullable', 'array'],
            'subjects.*.subject_id'         => ['required_with:subjects', 'uuid', Rule::exists(Subject::class, 'id')],
            'subjects.*.tentor_id'          => ['nullable', 'uuid', Rule::exists(Tentor::class, 'id')],
            'subjects.*.meeting_target'     => ['nullable', 'integer', 'min:0'],
            'subjects.*.display_order'      => ['nullable', 'integer'],

            // Array ID Siswa Terikat
            'student_ids'   => ['nullable', 'array'],
            'student_ids.*' => ['uuid', Rule::exists(Student::class, 'id')],
        ];
    }

    // Aturan siswa dan tentor sama dengan jendela Kelola Siswa / Mapel
    public function withValidator($validator): void {
        $validator->after(function ($validator) {
            $studentIds = $this->input('student_ids');
            if (is_array($studentIds)) {
                $error = ClassRules::studentCountError(
                    $this->input('class_type'), (int) $this->input('max_students') ?: null, count($studentIds)
                );
                if ($error) $validator->errors()->add('student_ids', $error);
            }

            if ($validator->errors()->has('subjects.*') || !is_array($this->input('subjects'))) return;

            foreach ($this->input('subjects') as $index => $item) {
                if (empty($item['tentor_id']) || empty($item['subject_id'])) continue;

                $qualified = TentorSubject::where('tentor_id', $item['tentor_id'])->where('subject_id', $item['subject_id'])->exists();
                if (!$qualified) {
                    $name = Subject::whereKey($item['subject_id'])->value('name');
                    $validator->errors()->add("subjects.{$index}.tentor_id", "Tentor yang dipilih tidak menguasai mata pelajaran {$name}.");
                }
            }
        });
    }

    public function messages(): array {
        return [
            'code.required'                    => 'Kode kelas wajib diisi.',
            'code.max'                         => 'Kode kelas maksimal 20 karakter.',
            'code.unique'                      => 'Kode kelas sudah digunakan.',
            'name.required'                    => 'Nama kelas wajib diisi.',
            'name.max'                         => 'Nama kelas maksimal 100 karakter.',
            'education_level_id.required'      => 'Tingkat kelas wajib dipilih.',
            'learning_location_id.required_if' => 'Lokasi wajib dipilih untuk kelas reguler.',
            'max_students.required'            => 'Kapasitas wajib diisi.',
            'max_students.min'                 => 'Kapasitas minimal 1 siswa.',
            'max_students.max'                 => 'Kapasitas maksimal 100 siswa.',
        ];
    }
}
