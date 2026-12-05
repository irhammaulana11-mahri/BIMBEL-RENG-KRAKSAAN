<?php

namespace App\Http\Requests\Academic;

use App\Models\Academic\Curriculum;
use App\Models\Academic\Material;
use App\Models\Admin\Tentor;
use App\Services\Academic\MaterialFileService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;


class MaterialRequest extends FormRequest {
    /** PDF = jenis pada data lama. */
    public const TYPES = ['DOCUMENT', 'PDF', 'VIDEO', 'LINK', 'PRESENTATION', 'IMAGE'];
    private const FILE_TYPES = ['DOCUMENT', 'PDF', 'PRESENTATION', 'IMAGE'];

    public function authorize(): bool {
        return true;
    }

    private function type(): string {
        return (string) $this->input('material_type');
    }

    /** Urutan unik per bab (uq_materials_curriculum_order); tanpa ini bentrok menjadi galat server. */
    private function uniqueOrder(): \Closure {
        return function (string $attribute, mixed $value, \Closure $fail) {
            $curriculum = (string) $this->input('curriculum_id');
            if (!Str::isUuid($curriculum)) return;

            $taken = Material::where('curriculum_id', $curriculum)->where('sort_order', $value)
                ->when($this->route('material'), fn($q, $current) => $q->whereKeyNot($current->id))
                ->exists();
            if ($taken) $fail("Urutan {$value} sudah dipakai materi lain di bab ini.");
        };
    }

    /**
     * Akses siswa & tentor mengikuti mapel dan tingkat bab. Materi yang sudah dipakai di sesi
     * tidak boleh dipindah keluar dari keduanya agar riwayat kelas tetap bisa dibuka.
     */
    private function keepsHistory(): \Closure {
        return function (string $attribute, mixed $value, \Closure $fail) {
            $current = $this->route('material');
            if (!$current instanceof Material || $current->curriculum_id === $value || !Str::isUuid((string) $value)) return;
            if (!$current->sessionActivities()->exists()) return;

            $from = $current->curriculum;
            $to = Curriculum::find($value);
            if ($to && ($to->subject_id !== $from->subject_id || $to->education_level_id !== $from->education_level_id)) {
                $fail('Materi sudah dipakai di sesi kelas, jadi hanya bisa dipindah ke bab lain pada mata pelajaran dan tingkat yang sama.');
            }
        };
    }

    public function rules(): array {
        return [
            'curriculum_id'    => ['required', Rule::exists(Curriculum::class, 'id'), $this->keepsHistory()],
            'tentor_id'        => ['nullable', Rule::exists(Tentor::class, 'id')],
            'title'            => ['required', 'string', 'max:200'],
            'description'      => ['nullable', 'string'],
            'material_type'    => ['required', Rule::in(self::TYPES)],
            'file_path'        => [Rule::requiredIf(in_array($this->type(), self::FILE_TYPES, true)), 'nullable', 'string', function (string $attribute, mixed $value, \Closure $fail) {
                $current = $this->route('material');
                // Berkas lama yang tidak diganti dibiarkan apa adanya
                if ($current instanceof Material && $current->file_path === $value) return;
                if (!MaterialFileService::isUploadPath((string) $value)) $fail('Berkas tidak valid. Unggah ulang berkas PDF atau gambar.');
            }],
            // Data lama bisa menyimpan video/halaman sebagai berkas, jadi tautan wajib hanya bila tidak ada berkas
            'video_url'        => [Rule::requiredIf($this->type() === 'VIDEO' && !$this->filled('file_path')), 'nullable', 'url:http,https'],
            'external_url'     => [Rule::requiredIf($this->type() === 'LINK' && !$this->filled('file_path')), 'nullable', 'url:http,https'],
            'duration_minutes' => ['nullable', 'integer', 'min:1'],
            'sort_order'       => ['nullable', 'integer', 'min:1', $this->uniqueOrder()],
            'is_active'        => ['boolean'],
        ];
    }

    public function messages(): array {
        return [
            'curriculum_id.required' => 'Bab wajib dipilih.',
            'curriculum_id.exists'   => 'Bab tidak ditemukan.',
            'title.required'         => 'Judul materi wajib diisi.',
            'file_path.required'     => 'Unggah berkas materi.',
            'video_url.required'     => 'Alamat video wajib diisi.',
            'external_url.required'  => 'Tautan wajib diisi.',
            'title.max'              => 'Judul materi maksimal 200 karakter.',
            'material_type.required' => 'Jenis materi wajib dipilih.',
            'material_type.in'       => 'Jenis materi tidak dikenal.',
            'video_url.url'          => 'Alamat video harus diawali http:// atau https://.',
            'external_url.url'       => 'Tautan harus diawali http:// atau https://.',
            'duration_minutes.min'   => 'Estimasi belajar minimal 1 menit.',
            'duration_minutes.integer' => 'Estimasi belajar harus berupa angka bulat.',
            'sort_order.min'         => 'Urutan minimal 1.',
            'sort_order.integer'     => 'Urutan harus berupa angka bulat.',
        ];
    }
}
