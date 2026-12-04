<?php

namespace App\Http\Requests\Academic;

use Illuminate\Validation\Rule;
use Illuminate\Foundation\Http\FormRequest;
use App\Models\Academic\LearningLocation;

class LearningLocationRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array {
        $location = $this->route('location');
        $locationId = $location?->id;

        return [
            'code'=>['required','string','max:20',
                Rule::unique(Learninglocation::class,'code')
                    ->ignore($locationId)
            ],

            'location_name'=>['required','string','max:150'],
            'address'=>['required','string'],
            'latitude'=>['required','numeric','between:-90,90'],
            'longitude'=>['required','numeric','between:-180,180'],
            'radius_meter'=>['required','integer','min:5','max:1000'],
            'description'=>['nullable','string','max:150'],
            'is_active'=>['boolean'],
        ];
    }

    public function messages(): array {
        return [
            'code.required'=>'Kode lokasi wajib diisi.',
            'code.unique'=>'Kode lokasi sudah digunakan.',
            'code.max'=>'Kode lokasi maksimal 20 karakter.',
            'location_name.required'=>'Nama lokasi wajib diisi.',
            'location_name.max'=>'Nama lokasi maksimal 150 karakter.',
            'address.required'=>'Alamat wajib diisi.',
            'latitude.required'=>'Latitude wajib diisi.',
            'longitude.required'=>'Longitude wajib diisi.',
            'radius_meter.required'=>'Radius absensi wajib diisi.',
            'radius_meter.integer'=>'Radius absensi harus berupa angka bulat.',
            'radius_meter.min'=>'Radius absensi harus di antara 5 dan 1000 meter.',
            'radius_meter.max'=>'Radius absensi harus di antara 5 dan 1000 meter.',
            'latitude.numeric'=>'Latitude harus berupa angka.',
            'latitude.between'=>'Latitude harus di antara -90 dan 90.',
            'longitude.numeric'=>'Longitude harus berupa angka.',
            'longitude.between'=>'Longitude harus di antara -180 dan 180.',
            'description.max'=>'Catatan maksimal 150 karakter.',
        ];
    }
}
