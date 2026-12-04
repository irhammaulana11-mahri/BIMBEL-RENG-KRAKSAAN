<?php

namespace App\Http\Requests\Admin;
use App\Models\Admin\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ParentRequest extends FormRequest {
    public function authorize(): bool {
        return true;
    }

    public function rules(): array {
        return [
            'full_name' => ['required','string','max:100'],
            // Disimpan di akun (master.users); aturan sama dengan profil di portal orang tua
            'phone' => ['sometimes','required','string','max:20','regex:/^[0-9+\- ]{8,20}$/',
                Rule::unique(User::class,'phone')->ignore($this->route('parent')?->user_id)],
            'occupation' => ['nullable','string','max:100'],
            'relationship' => ['nullable','string','max:50'],
            'address' => ['nullable','string'],
            // Titik rumah keluarga (ikut tersalin ke data anak)
            'latitude' => ['nullable','required_with:longitude','numeric','between:-90,90'],
            'longitude' => ['nullable','required_with:latitude','numeric','between:-180,180'],
        ];
    }

    public function messages(): array {
        return [
            'full_name.required' => 'Nama wajib diisi.',
            'phone.required'     => 'Nomor HP wajib diisi.',
            'phone.regex'        => 'Nomor HP hanya boleh angka, spasi, + atau - (8-20 karakter).',
            'phone.unique'       => 'Nomor HP sudah dipakai akun lain.',
        ];
    }
}
