<?php

namespace App\Http\Requests\Academic;

use App\Support\LocalTime;
use Illuminate\Foundation\Http\FormRequest;

class ScheduleSessionRequest extends FormRequest {
    public function authorize(): bool {
        return true;
    }

    public function rules(): array {
        // Mendapatkan nama fungsi/method di Controller yang sedang dijalankan
        // Contoh: 'cancelSession', 'rescheduleSession', dll.
        $method = $this->route()->getActionMethod();

        return match ($method) {
            'cancelSession' => [
                'reason' => ['required', 'string', 'max:30'],
            ],

            'updateSessionDetails' => [
                'meeting_url' => ['nullable', 'url'],
                'room_name'   => ['nullable', 'string', 'max:100'],
                'note'        => ['nullable', 'string'],
            ],

            'validateReschedule' => [
                'schedule_session_id' => ['required', 'uuid'],
                'session_date'        => $this->newDate(),
                'start_time'          => ['required', 'date_format:H:i'],
                'end_time'            => ['required', 'date_format:H:i', 'after:start_time'],
                'tentor_id'           => ['required', 'uuid'],
            ],

            'rescheduleSession' => [
                'session_date' => $this->newDate(),
                'start_time'   => ['required', 'date_format:H:i'],
                'end_time'     => ['required', 'date_format:H:i', 'after:start_time'],
                'tentor_id'    => ['required', 'uuid'],
                'room_name'    => ['nullable', 'string', 'max:100'],
                'meeting_url'  => ['nullable', 'url'],
                'reason'       => ['required', 'string', 'max:30'],
                'note'         => ['nullable', 'string'],
            ],

            // Default fallback jika nama method tidak cocok
            default => [], 
        };
    }

    public function messages(): array {
        return [
            'session_date.required'       => 'Tanggal baru wajib diisi.',
            'session_date.date_format'    => 'Tanggal baru tidak valid.',
            'session_date.after_or_equal' => 'Tanggal baru tidak boleh sudah lewat.',
        ];
    }

    /** Sesi hanya boleh dipindah ke hari ini atau sesudahnya (WIB). */
    private function newDate(): array {
        return ['required', 'date_format:Y-m-d', 'after_or_equal:' . LocalTime::today()];
    }
}
