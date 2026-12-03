<?php

namespace App\Services\Parent;

use App\Models\Admin\ParentModel;
use App\Support\SafeDelete;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Hapus data orang tua beserta akun loginnya.
 * Ditolak bila ada anak yang akan tertinggal tanpa orang tua: aplikasi belum bisa menautkannya kembali.
 */
class ParentDeletionService
{
    public function delete(ParentModel $parent): void {
        SafeDelete::run(function () use ($parent) {
            $this->ensureNoStudentLeftAlone($parent);

            $user = $parent->user;
            $parent->delete();
            $user?->delete();
        }, 'Akun orang tua masih terhubung dengan data lain sehingga tidak dapat dihapus.');
    }

    private function ensureNoStudentLeftAlone(ParentModel $parent): void {
        $names = $parent->students()
            ->whereNotExists(fn($q) => $q->select(DB::raw(1))->from('master.parent_students as other')
                ->whereColumn('other.student_id', 'master.students.id')
                ->where('other.parent_id', '!=', $parent->id))
            ->orderBy('full_name')
            ->pluck('full_name');

        if ($names->isNotEmpty()) {
            throw ValidationException::withMessages([
                'delete' => 'Tidak dapat dihapus: masih menjadi satu-satunya orang tua dari ' . $names->join(', ', ' dan ')
                    . '. Bila sudah tidak aktif, nonaktifkan akunnya lewat menu Users.',
            ]);
        }
    }
}
