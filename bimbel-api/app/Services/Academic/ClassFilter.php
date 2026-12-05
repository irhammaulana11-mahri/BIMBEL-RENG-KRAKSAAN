<?php

namespace App\Services\Academic;

use App\Models\Academic\ClassRoom;
use Illuminate\Support\Collection;

/** Saringan bertingkat rekap dan rapor Admin: jenjang, lalu kelas, lalu mata pelajaran. */
class ClassFilter
{
    public static function all(): Collection
    {
        return ClassRoom::with('classSubjects.subject')->orderBy('name')->get();
    }

    public static function apply(Collection $classes, array $filters): Collection
    {
        return $classes
            ->when($filters['education_level'] ?? null, fn ($all, $level) => $all->where('education_level', $level))
            ->when($filters['class_id'] ?? null, fn ($all, $id) => $all->where('id', $id))
            ->when($filters['subject_id'] ?? null, fn ($all, $id) => $all->filter(fn ($c) => $c->classSubjects->contains('subject_id', $id)))
            ->values();
    }

    /** Pilihan dropdown: selalu semua kelas, walau daftarnya sedang disaring. */
    public static function options(Collection $classes): Collection
    {
        return $classes->map(fn ($c) => [
            'id' => $c->id,
            'name' => $c->name,
            'education_level' => $c->education_level,
            'subjects' => $c->classSubjects->sortBy('display_order')
                ->map(fn ($cs) => ['id' => $cs->subject_id, 'name' => $cs->subject?->name])->values(),
        ])->values();
    }
}
