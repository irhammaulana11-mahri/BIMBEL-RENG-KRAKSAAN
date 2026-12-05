<?php

namespace App\Http\Requests\Academic;

use App\Models\Academic\ClassRoom;
use App\Models\Admin\Tentor;
use App\Models\Academic\LearningLocation;
use App\Models\Admin\Subject;
use App\Support\LocalTime;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Foundation\Http\FormRequest;

class ScheduleRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool {
        return true;
    }

    private function isRegularClass(): bool {
        $id = $this->input('class_id');

        return Str::isUuid($id) && strtoupper((string) ClassRoom::whereKey($id)->value('class_type')) === 'REGULER';
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function messages(): array {
        return [
            'patterns.*.subject_id.distinct' => 'Satu mata pelajaran hanya boleh punya satu pola.',
            'patterns.*.end_time.after'      => 'Jam selesai harus setelah jam mulai.',
            'sessions.*.end_time.after'      => 'Jam selesai harus setelah jam mulai.',
            'sessions.*.subject_id.in'       => 'Ada sesi untuk mata pelajaran yang tidak ada di pola.',
            'count.between'                  => 'Jumlah pertemuan 1 sampai 52.',
            'start_date.after_or_equal'      => 'Tanggal mulai tidak boleh sudah lewat.',
            'sessions.*.session_date.after_or_equal' => 'Tanggal sesi tidak boleh sudah lewat.',
            'apply_date.required'       => 'Tanggal berlaku wajib diisi.',
            'apply_date.after_or_equal' => 'Tanggal berlaku tidak boleh sudah lewat.',
            'location_id.required'           => 'Lokasi wajib dipilih untuk kelas Reguler.',
        ];
    }

    public function rules(): array
    {
        // Mendapatkan nama method controller yang sedang dieksekusi
        $method = $this->route()->getActionMethod();

        return match ($method) {
            'updatePattern' => [
                'day_of_week'  => ['required', 'integer', 'between:0,6'],
                'start_time'   => ['required', 'date_format:H:i'],
                'end_time'     => ['required', 'date_format:H:i', 'after:start_time'],
                'tentor_id'    => ['required', 'uuid'],
                'location_id'  => ['nullable', 'uuid'],
                'room_name'    => ['nullable', 'string', 'max:100'],
                'meeting_url'  => ['nullable', 'url'],
                // 🟢 Pilihan penerapan perubahan pola ke session
                'apply_method' => ['required', 'in:none,uncompleted,date'], 
                'apply_date'   => ['exclude_unless:apply_method,date', 'required', 'date_format:Y-m-d', 'after_or_equal:' . LocalTime::today()],
            ],
            
            'addSessions' => [
                'count'      => ['required', 'integer', 'between:1,52'],
                'start_date' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:' . LocalTime::today()],
            ],

            'toggleStatus' => [
                'is_active' => ['required', 'boolean']
            ],
            'updateDetails' => [
                'class_id'             => ['required', 'uuid', Rule::exists(ClassRoom::class, 'id')],
                'subject_id'           => ['required', 'uuid', Rule::exists(Subject::class, 'id')],
                'tentor_id'            => ['required', 'uuid', Rule::exists(Tentor::class, 'id')],
                'location_id'          => ['nullable', 'uuid', Rule::exists(LearningLocation::class, 'id')],
                'room_name'            => ['nullable', 'string', 'max:100'],
                'meeting_url'          => ['nullable', 'url'],
                'day_of_week'          => ['required', 'integer', 'between:0,6'],
                'start_time'           => ['required'],
                'end_time'             => ['required', 'after:start_time'],
                'is_active'            => ['nullable', 'boolean']
            ],

            // Rules untuk validasi Wizard Step 2
            'validateWizard' => [
                'class_id'             => ['nullable', 'uuid'],
                'patterns'             => ['required', 'array'],
                'patterns.*.subject_id'=> ['required', 'uuid', Rule::exists(Subject::class, 'id')],
                'patterns.*.tentor_id' => ['required', 'uuid', Rule::exists(Tentor::class, 'id')],
                'patterns.*.day_of_week'=> ['required', 'integer', 'between:0,6'],
                'patterns.*.start_time' => ['required', 'date_format:H:i'],
                'patterns.*.end_time'   => ['required', 'date_format:H:i', 'after:patterns.*.start_time'],
                'patterns.*.subject_name'=> ['nullable', 'string'],
                'patterns.*.tentor_name' => ['nullable', 'string'],
            ],

            // Rules untuk penyimpanan massal Wizard (5-Step)
            'storeWizard' => [
                'class_id'             => ['required', 'uuid', Rule::exists(ClassRoom::class, 'id')],
                'location_id'          => [Rule::requiredIf(fn() => $this->isRegularClass()), 'nullable', 'uuid', Rule::exists(LearningLocation::class, 'id')],
                'room_name'            => ['nullable', 'string', 'max:100'],
                'meeting_url'          => ['nullable', 'url'],

                'patterns'             => ['required', 'array'],
                // Satu pola per mapel: sesi dikaitkan ke pola lewat mapelnya
                'patterns.*.subject_id'=> ['required', 'uuid', 'distinct', Rule::exists(Subject::class, 'id')],
                'patterns.*.tentor_id' => ['required', 'uuid', Rule::exists(Tentor::class, 'id')],
                'patterns.*.day_of_week'=> ['required', 'integer', 'between:0,6'],
                'patterns.*.start_time' => ['required', 'date_format:H:i'],
                'patterns.*.end_time'   => ['required', 'date_format:H:i', 'after:patterns.*.start_time'],
                
                'sessions'             => ['required', 'array'],
                'sessions.*.subject_id'=> ['required', 'uuid', Rule::in(array_column((array) $this->input('patterns'), 'subject_id'))],
                'sessions.*.tentor_id' => ['required', 'uuid', Rule::exists(Tentor::class, 'id')],
                'sessions.*.meeting_no'=> ['required', 'integer'],
                'sessions.*.session_date'=> ['required', 'date_format:Y-m-d', 'after_or_equal:' . LocalTime::today()],
                'sessions.*.start_time' => ['required', 'date_format:H:i'],
                'sessions.*.end_time'   => ['required', 'date_format:H:i', 'after:sessions.*.start_time'],
            ],

            default => [],
        };
    }
}