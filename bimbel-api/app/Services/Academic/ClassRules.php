<?php

namespace App\Services\Academic;

use App\Models\Academic\ClassRoom;

/** Aturan kelas yang dipakai lebih dari satu pintu simpan. */
class ClassRules
{
    public const PRIVATE_MAX_STUDENTS = 2;

    /** Pesan galat bila jumlah siswa tidak boleh dimasukkan ke kelas, null bila boleh. */
    public static function studentCountError(?string $classType, ?int $capacity, int $count): ?string
    {
        if (strtoupper((string) $classType) === 'PRIVATE' && $count > self::PRIVATE_MAX_STUDENTS) {
            return 'Kelas private maksimal dua siswa.';
        }

        if ($capacity && $count > $capacity) {
            return "Jumlah siswa ({$count}) melebihi kapasitas kelas ({$capacity}).";
        }

        return null;
    }

    /** Kode salinan yang belum dipakai dan muat di kolom (20 karakter): -COPY, -COPY2, dst. */
    public static function copyCode(?string $code): string
    {
        for ($i = 1; ; $i++) {
            $suffix = $i === 1 ? '-COPY' : "-COPY{$i}";
            $candidate = mb_substr($code ?: 'CLS', 0, 20 - strlen($suffix)).$suffix;

            if (! ClassRoom::where('code', $candidate)->exists()) {
                return $candidate;
            }
        }
    }
}
