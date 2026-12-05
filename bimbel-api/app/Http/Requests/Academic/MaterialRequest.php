<?php

namespace App\Http\Requests\Academic;

use App\Models\Academic\Curriculum;
use App\Models\Academic\Material;
use App\Models\Admin\Tentor;
use App\Services\Academic\MaterialFileService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;


class MaterialRequest extends FormRequest {
    /** PDF = jenis pada data lama. */
    public const TYPES = ['DOCUMENT', 'PDF', 'VIDEO', 'LINK', 'PRESENTATION', 'IMAGE'];

    public function authorize(): bool {
        return true;
    }

    public function rules(): array {
        return [
            'curriculum_id'    => ['required', Rule::exists(Curriculum::class, 'id')],
            'tentor_id'        => ['nullable', Rule::exists(Tentor::class, 'id')],
            'title'            => ['required', 'string', 'max:200'],
            'description'      => ['nullable', 'string'],
            'material_type'    => ['required', Rule::in(self::TYPES)],
            'file_path'        => ['nullable', 'string', function (string $attribute, mixed $value, \Closure $fail) {
                $current = $this->route('material');
                // Berkas lama yang tidak diganti dibiarkan apa adanya
                if ($current instanceof Material && $current->file_path === $value) return;
                if (!MaterialFileService::isUploadPath((string) $value)) $fail('Berkas tidak valid. Unggah ulang berkas PDF atau gambar.');
            }],
            'video_url'        => ['nullable', 'url:http,https'],
            'external_url'     => ['nullable', 'url:http,https'],
            'duration_minutes' => ['nullable', 'integer', 'min:1'],
            'sort_order'       => ['nullable', 'integer', 'min:1'],
            'is_active'        => ['boolean'],
        ];
    }

    public function messages(): array {
        return [
            'curriculum_id.required' => 'Bab wajib dipilih.',
            'curriculum_id.exists'   => 'Bab tidak ditemukan.',
            'title.required'         => 'Judul materi wajib diisi.',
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
