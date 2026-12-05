<?php

namespace App\Services\Academic;

use App\Models\Academic\ClassRoom;
use App\Models\Admin\EducationLevel;
use App\Models\Admin\Student;

/** Template tumbuh kembang menurut jenjang: pengisi awal rekomendasi rapor, bukan penilaian anak. */
class DevelopmentTemplate
{
    public static function group(?string $level, ?int $grade): ?string
    {
        return match (strtoupper((string) $level)) {
            'TK' => 'TK',
            'SD' => $grade === null ? null : ($grade <= 3 ? 'SD_AWAL' : 'SD_AKHIR'),
            'SMP' => 'SMP',
            'SMA' => 'SMA',
            default => null,
        };
    }

    /** Jenjang siswa dipakai lebih dulu, lalu jenjang kelas; null bila keduanya tidak diketahui. */
    public static function for(Student $student, ClassRoom $class): ?array
    {
        foreach ([$student->education_level_id, $class->education_level_id] as $id) {
            $level = $id ? EducationLevel::find($id) : null;
            $group = $level ? self::group($level->education_level, $level->grade_level === null ? null : (int) $level->grade_level) : null;
            if ($group) {
                return ['group' => $group] + config("tumbuh_kembang.$group");
            }
        }

        return null;
    }
}
