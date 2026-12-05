<?php
namespace App\Services\Academic;

use App\Models\Admin\ParentModel;
use App\Models\Academic\ClassRoom;
use App\Models\Academic\ClassStudent;
use App\Models\Academic\Material;
use App\Models\Academic\SessionActivity;
use App\Services\StudentPortal\StudentLearningService;
use App\Models\Admin\Student;
use App\Models\Admin\Tentor;
use App\Models\Admin\User;
use App\Services\Tentor\TentorPortalService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Berkas materi disimpan di disk privat (storage/app/private/materials) dan hanya
 * dapat dibuka lewat endpoint ber-otorisasi. Path lama "/storage/..." (disk publik) tetap dibaca.
 */
class MaterialFileService {

    public const DISK = 'local';
    public const FOLDER = 'materials';
    public const LEGACY_PREFIX = '/storage/';
    /** Hanya format yang bisa ditampilkan penampil terlindungi (web & Android). */
    public const UPLOAD_EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg', 'webp'];

    public function __construct(protected TentorPortalService $tentorPortal) {}

    public function store(UploadedFile $file): string {
        return $file->store(self::FOLDER, self::DISK);
    }

    public static function isExternal(?string $path): bool {
        return $path !== null && Str::startsWith($path, ['http://', 'https://']);
    }

    /** Path hasil unggahan materi: satu berkas langsung di folder materi. */
    public static function isUploadPath(string $path): bool {
        $extensions = implode('|', self::UPLOAD_EXTENSIONS);
        return preg_match('#^' . self::FOLDER . '/[A-Za-z0-9_-]+\.(' . $extensions . ')$#i', $path) === 1;
    }

    // [disk, path relatif] untuk file_path tersimpan
    public static function locate(?string $path): ?array {
        if (!$path || self::isExternal($path)) return null;
        if (Str::startsWith($path, self::LEGACY_PREFIX)) {
            return ['public', Str::after($path, self::LEGACY_PREFIX)];
        }
        return [self::DISK, ltrim($path, '/')];
    }

    public static function delete(?string $path): void {
        $location = self::locate($path);
        if ($location && Storage::disk($location[0])->exists($location[1])) {
            Storage::disk($location[0])->delete($location[1]);
        }
    }

    /**
     * Admin: semua. Tentor: mapel yang dikuasai/diajar. Siswa: materi aktif mapel kelasnya yang sejenjang, atau yang dipakai REVIEW di kelasnya.
     * Orang tua: hanya materi aktif yang dibahas di sesi kelas anaknya.
     */
    public function canAccess(User $user, Material $material): bool {
        $role = $user->role?->role_name;
        if (in_array($role, ['admin', 'super_admin'], true)) return true;

        $material->loadMissing('curriculum');
        $subjectId = $material->curriculum?->subject_id;
        if (!$subjectId) return false;

        if ($role === 'tentor') {
            $tentor = Tentor::with('subjects')->where('user_id', $user->id)->first();
            if (!$tentor) return false;
            $teaching = $this->tentorPortal->teachingMap($tentor)->flatten();
            return $tentor->subjects->contains('id', $subjectId) || $teaching->contains($subjectId);
        }

        if ($role === 'siswa') {
            if (!$material->is_active || !$material->curriculum->is_active) return false;
            $student = Student::where('user_id', $user->id)->first();
            if (!$student) return false;

            $classIds = ClassStudent::where('student_id', $student->id)->pluck('class_id');
            $classes = ClassRoom::whereIn('id', $classIds)->with('classSubjects')->get();
            if (!$classes->flatMap(fn($c) => $c->classSubjects->pluck('subject_id'))->contains($subjectId)) return false;

            // Kurikulum khusus jenjang hanya untuk jenjang kelas/siswa yang sesuai...
            $levelId = $material->curriculum->education_level_id;
            if (!$levelId || $classes->pluck('education_level_id')->push($student->education_level_id)->contains($levelId)) return true;

            // ...kecuali materi itu dipakai tentor untuk REVIEW di kelas siswa
            return $this->usedInSession($material, $classIds->all(), 'REVIEW');
        }

        if ($role === 'orang_tua') {
            if (!$material->is_active || !$material->curriculum->is_active) return false;
            $parent = ParentModel::where('user_id', $user->id)->first();
            if (!$parent) return false;

            $childIds = $parent->students()->pluck('master.students.id');
            return $this->usedInSession($material, ClassStudent::whereIn('student_id', $childIds)->pluck('class_id')->all());
        }

        return false;
    }

    /**
     * Materi dipakai pada aktivitas yang terlihat siswa (bukan draf/batal) di sesi tidak batal milik salah satu kelas itu.
     */
    private function usedInSession(Material $material, array $classIds, ?string $type = null): bool {
        return SessionActivity::query()
            ->when($type, fn($q) => $q->where('activity_type', $type))
            ->where('activityable_type', 'material')
            ->where('activityable_id', $material->id)
            ->whereIn('status', StudentLearningService::VISIBLE_ACTIVITY_STATUSES)
            ->whereHas('session', fn($q) => $q->where('status', '!=', 'CANCELLED')
                ->whereHas('schedule', fn($s) => $s->whereIn('class_id', $classIds)))
            ->exists();
    }

    public function stream(Material $material) {
        $location = self::locate($material->file_path);
        abort_unless($location && Storage::disk($location[0])->exists($location[1]), 404, 'Berkas materi tidak ditemukan.');

        [$disk, $path] = $location;
        $fullPath = Storage::disk($disk)->path($path);
        $extension = pathinfo($path, PATHINFO_EXTENSION);
        $filename = Str::slug($material->title ?: 'materi') . ($extension ? ".{$extension}" : '');

        return response()->file($fullPath, [
            'Content-Type'           => Storage::disk($disk)->mimeType($path) ?: 'application/octet-stream',
            'Content-Disposition'    => 'inline; filename="' . $filename . '"',
            'Cache-Control'          => 'no-store, no-cache, must-revalidate, max-age=0',
            'Pragma'                 => 'no-cache',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
