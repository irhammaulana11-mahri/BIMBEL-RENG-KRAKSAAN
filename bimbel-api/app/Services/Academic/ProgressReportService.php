<?php
namespace App\Services\Academic;

use App\Models\Academic\ClassRoom;
use App\Models\Academic\ProgressReport;
use App\Models\Academic\ProgressReportNote;
use App\Models\Academic\ScheduleSession;
use App\Models\Admin\Subject;
use App\Models\Admin\Tentor;
use App\Support\LocalTime;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Hal bersama rapor: periode & semester, penyajian dan akses rapor terbit, tarik ke draft,
 * serta catatan tentor. Rekap bulanan ada di MonthlyRecapService, rapor semester di SemesterReportService.
 */
class ProgressReportService {

    public const HELD_SESSION_STATUSES = ['IN_PROGRESS', 'COMPLETED'];

    public const MONTHS = [
        1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April', 5 => 'Mei', 6 => 'Juni',
        7 => 'Juli', 8 => 'Agustus', 9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember',
    ];

    // Semester ganjil: Juli-Desember tahun ajaran; genap: Januari-Juni tahun berikutnya
    public const TERMS = ['GANJIL', 'GENAP'];

    public function __construct(private ReportCalculator $calculator) {}

    public static function periodLabel(int $year, int $month): string {
        return self::MONTHS[$month] . ' ' . $year;
    }

    // "2026-10" -> [2026, 10]
    public static function parsePeriod(string $period): array {
        [$year, $month] = array_map('intval', explode('-', $period));
        return [$year, $month];
    }

    public static function percentage(int $part, int $total): ?float {
        return $total > 0 ? round($part / $total * 100, 1) : null;
    }

    public static function average(Collection $values): ?float {
        return $values->isEmpty() ? null : round($values->avg(), 2);
    }

    // Naik/turun bila selisih rata-rata minimal 1 poin
    public static function trend(?float $current, ?float $previous): ?string {
        if ($current === null || $previous === null) return null;
        if ($current - $previous >= 1) return 'up';
        if ($previous - $current >= 1) return 'down';
        return 'flat';
    }

    public static function termMonths(int $academicYear, string $term): array {
        return $term === 'GANJIL'
            ? array_map(fn($m) => [$academicYear, $m], range(7, 12))
            : array_map(fn($m) => [$academicYear + 1, $m], range(1, 6));
    }

    public static function termLabel(int $academicYear, string $term): string {
        return 'Semester ' . ucfirst(strtolower($term)) . ' ' . $academicYear . '/' . ($academicYear + 1);
    }

    // [tahun ajaran, semester] yang memuat bulan tsb
    public static function termOf(int $year, int $month): array {
        return $month >= 7 ? [$year, 'GANJIL'] : [$year - 1, 'GENAP'];
    }

    // [tanggal awal, tanggal akhir] satu semester
    public static function termRange(int $academicYear, string $term): array {
        $months = self::termMonths($academicYear, $term);

        return [
            Carbon::create($months[0][0], $months[0][1], 1),
            Carbon::create($months[5][0], $months[5][1], 1)->endOfMonth(),
        ];
    }

    // Tahun ajaran & semester yang sedang berjalan (WIB)
    public static function currentTerm(): array {
        $now = Carbon::now(LocalTime::TIMEZONE);
        return $now->month >= 7 ? [$now->year, 'GANJIL'] : [$now->year - 1, 'GENAP'];
    }

    // Rentang tanggal satu bulan
    /** Ringkasan satu bulan dari hasil hitungan yang rentangnya mencakup bulan itu. */
    public static function monthSummary(array $data, int $year, int $month): array {
        $key = sprintf('%04d-%02d', $year, $month);
        $held = collect($data['subjects'])->flatMap(fn($s) => $s['meetings'])->filter(fn($m) => str_starts_with($m['date'], $key));
        $scores = collect($data['exams'])->filter(fn($e) => str_starts_with($e['date'], $key))->pluck('score');
        $hadir = $held->where('attendance_status', 'HADIR')->count();
        $recorded = $held->whereNotNull('attendance_status')->count();

        return [
            'year' => $year,
            'month' => $month,
            'label' => self::periodLabel($year, $month),
            'held_sessions' => $held->count(),
            'hadir' => $hadir,
            'recorded_sessions' => $recorded,
            'attendance_percentage' => self::percentage($hadir, $recorded),
            'exam_average' => self::average($scores),
            'exam_count' => $scores->count(),
        ];
    }

    public static function monthRange(int $year, int $month): array {
        $start = Carbon::create($year, $month, 1);

        return [$start, $start->copy()->endOfMonth()];
    }

    /*
    |--------------------------------------------------------------------------
    | RAPOR TERBIT (semester, serta rapor bulanan lama sebagai arsip)
    |--------------------------------------------------------------------------
    */

    // Tarik rapor semester ke DRAFT. Arsip bulanan tidak bisa ditarik karena tidak bisa diterbitkan ulang.
    public function unpublish(ProgressReport $report): ProgressReport {
        return DB::transaction(function () use ($report) {
            $report = ProgressReport::lockForUpdate()->findOrFail($report->id);
            if ($report->period_type !== 'SEMESTER') {
                throw ValidationException::withMessages(['report' => 'Arsip rapor bulanan tidak dapat ditarik.']);
            }
            if (!$report->isPublished()) {
                throw ValidationException::withMessages(['report' => 'Rapor ini belum diterbitkan.']);
            }
            $report->update(['status' => 'DRAFT', 'snapshot' => null, 'published_at' => null, 'published_by' => null]);
            return $report;
        });
    }

    // Bentuk rapor terbit untuk ditampilkan (Admin, orang tua, siswa)
    public function present(ProgressReport $report): array {
        $snapshot = $report->snapshot;
        // Arsip bulanan lama menyimpannya sebagai ai_recommendation
        $recommendation = $snapshot['recommendation'] ?? $snapshot['ai_recommendation'] ?? null;
        unset($snapshot['ai_recommendation']);

        return array_merge($snapshot, [
            'recommendation' => $recommendation,
            // Dibaca dari baris rapor agar arsip lama buatan AI tetap berlabel AI
            'recommendation_from_ai' => $report->ai_generated_at !== null,
            'period_type'  => $report->period_type,
            'report_id'    => $report->id,
            'status'       => $report->status,
            'published_at' => LocalTime::format($report->published_at, 'Y-m-d H:i'),
        ]);
    }

    // Daftar rapor terbit; $type SEMESTER (rapor) atau MONTH (arsip), null = keduanya, terbaru dahulu
    public function publishedFor(?array $studentIds, ?string $type = null): Collection {
        return ProgressReport::where('status', 'PUBLISHED')
            ->when($studentIds !== null, fn($q) => $q->whereIn('student_id', $studentIds))
            ->when($type, fn($q) => $q->where('period_type', $type))
            ->orderByDesc('published_at')
            ->orderByDesc('period_year')->orderByDesc('period_month')
            ->get()
            ->map(fn(ProgressReport $r) => [
                'report_id'             => $r->id,
                'period_type'           => $r->period_type,
                'period'                => $r->snapshot['period'],
                'student'               => $r->snapshot['student'],
                'class'                 => $r->snapshot['class'],
                'attendance_percentage' => $r->snapshot['attendance']['percentage'],
                'exam_average'          => $r->snapshot['exam']['average'],
                'exam_count'            => $r->snapshot['exam']['count'],
                'exam_trend'            => $r->snapshot['exam']['trend'] ?? null,
                'published_at'          => LocalTime::format($r->published_at, 'Y-m-d H:i'),
            ]);
    }

    public function findPublishedFor(?array $studentIds, string $reportId, ?string $type = null): array {
        abort_unless(Str::isUuid($reportId), 404, 'Rapor tidak ditemukan.');

        $report = ProgressReport::where('status', 'PUBLISHED')
            ->when($studentIds !== null, fn($q) => $q->whereIn('student_id', $studentIds))
            ->when($type, fn($q) => $q->where('period_type', $type))
            ->where('id', $reportId)
            ->first();
        abort_unless($report, 404, 'Rapor tidak ditemukan.');

        return $this->present($report);
    }

    // Siswa yang catatan tentornya pada bulan ini sudah dibekukan oleh rapor terbit
    private function lockedStudents(string $classId, int $year, int $month): Builder {
        [$academicYear, $term] = self::termOf($year, $month);

        return ProgressReport::where('class_id', $classId)->where('status', 'PUBLISHED')
            ->where(fn($q) => $q
                ->where(fn($m) => $m->monthly()->where('period_year', $year)->where('period_month', $month))
                ->orWhere(fn($s) => $s->semester($academicYear, $term)));
    }

    /*
    |--------------------------------------------------------------------------
    | TENTOR: CATATAN PER MAPEL
    |--------------------------------------------------------------------------
    */

    /**
     * Pasangan kelas-mapel yang diajar tentor: pengampu di kelas, atau mengajar sesi pada bulan tsb.
     */
    public function tentorGroups(Tentor $tentor, int $year, int $month): Collection {
        $start = Carbon::create($year, $month, 1);

        $assigned = DB::table('academic.class_subjects')
            ->where('tentor_id', $tentor->id)
            ->get(['class_id', 'subject_id']);

        $taught = ScheduleSession::query()
            ->join('academic.schedules', 'academic.schedules.id', '=', 'academic.schedule_sessions.schedule_id')
            ->where('academic.schedule_sessions.tentor_id', $tentor->id)
            ->whereBetween('academic.schedule_sessions.session_date', [$start->toDateString(), $start->copy()->endOfMonth()->toDateString()])
            ->whereIn('academic.schedule_sessions.status', self::HELD_SESSION_STATUSES)
            ->distinct()
            ->get(['academic.schedules.class_id', 'academic.schedule_sessions.subject_id']);

        return $assigned->concat($taught->map(fn($s) => (object) ['class_id' => $s->class_id, 'subject_id' => $s->subject_id]))
            ->unique(fn($g) => $g->class_id . '|' . $g->subject_id)
            ->values();
    }

    public function notesForTentor(Tentor $tentor, int $year, int $month): array {
        $groups = $this->tentorGroups($tentor, $year, $month);
        if ($groups->isEmpty()) return [];

        $classes = ClassRoom::whereIn('id', $groups->pluck('class_id')->unique())->get()->keyBy('id');
        $subjectNames = Subject::whereIn('id', $groups->pluck('subject_id')->unique())->pluck('name', 'id');

        $output = [];
        foreach ($groups->groupBy('class_id') as $classId => $classGroups) {
            $class = $classes->get($classId);
            if (!$class) continue;

            [$from, $to] = self::monthRange($year, $month);
            $ids = $this->calculator->memberIds($class, $from, $to);
            $computed = $this->calculator->compute($class, $ids, $from, $to);
            // Pembanding saat tentor menulis: catatan dan nilai mapel itu pada bulan sebelumnya
            $before = Carbon::create($year, $month, 1)->subMonth();
            $previous = $this->calculator->compute($class, $ids, $before, $before->copy()->endOfMonth());
            $locked = $this->lockedStudents($classId, $year, $month)->pluck('student_id')->flip();

            foreach ($classGroups as $group) {
                $students = collect($computed)->map(function ($report) use ($group, $locked, $previous) {
                    $row = collect($report['subjects'])->firstWhere('subject_id', $group->subject_id);
                    $last = collect($previous[$report['student']['id']]['subjects'] ?? [])->firstWhere('subject_id', $group->subject_id);
                    return [
                        'student_id'            => $report['student']['id'],
                        'student_name'          => $report['student']['name'],
                        'held_sessions'         => $row['held_sessions'] ?? 0,
                        'recorded_sessions'     => $row['recorded_sessions'] ?? 0,
                        'hadir'                 => $row['hadir'] ?? 0,
                        'attendance_percentage' => $row['attendance_percentage'] ?? null,
                        'exam_count'            => $row['exam_count'] ?? 0,
                        'exam_average'          => $row['exam_average'] ?? null,
                        'note'                  => $row['notes'][0]['note'] ?? null,
                        'note_by'               => $row['notes'][0]['note_by'] ?? null,
                        'locked'                => $locked->has($report['student']['id']),
                        'previous_average'      => $last['exam_average'] ?? null,
                        'previous_note'         => $last['notes'][0]['note'] ?? null,
                    ];
                })->sortBy('student_name')->values();

                $output[] = [
                    'class_id'      => $classId,
                    'class_name'    => $class->name,
                    'subject_id'    => $group->subject_id,
                    'subject_name'  => $subjectNames->get($group->subject_id),
                    'students'      => $students->all(),
                    'notes_filled'  => $students->whereNotNull('note')->count(),
                ];
            }
        }

        return collect($output)->sortBy([['class_name', 'asc'], ['subject_name', 'asc']])->values()->all();
    }

    /**
     * Simpan catatan tentor untuk beberapa siswa satu kelas-mapel. Catatan kosong = hapus.
     */
    public function saveTentorNotes(Tentor $tentor, string $classId, string $subjectId, int $year, int $month, array $notes): int {
        $this->ensurePeriodStarted($year, $month);

        $allowed = $this->tentorGroups($tentor, $year, $month)
            ->contains(fn($g) => $g->class_id === $classId && $g->subject_id === $subjectId);
        abort_unless($allowed, 403, 'Anda tidak mengajar mapel ini di kelas tersebut.');

        $studentIds = collect($notes)->pluck('student_id')->all();
        $members = $this->calculator->memberIds(ClassRoom::findOrFail($classId), ...self::monthRange($year, $month));
        if (count(array_diff($studentIds, $members)) > 0) {
            throw ValidationException::withMessages(['notes' => 'Sebagian siswa tidak terdaftar di kelas ini.']);
        }

        return DB::transaction(function () use ($tentor, $classId, $subjectId, $year, $month, $notes, $studentIds) {
            $locked = $this->lockedStudents($classId, $year, $month)
                ->whereIn('student_id', $studentIds)
                ->lockForUpdate()
                ->with('student')
                ->get();

            if ($locked->isNotEmpty()) {
                throw ValidationException::withMessages([
                    'notes' => 'Rapor sudah diterbitkan untuk: ' . $locked->pluck('student.full_name')->join(', ') . '. Minta Admin menarik rapor bila catatan perlu diubah.',
                ]);
            }

            $saved = 0;
            foreach ($notes as $item) {
                $key = [
                    'student_id' => $item['student_id'], 'class_id' => $classId, 'subject_id' => $subjectId,
                    'period_year' => $year, 'period_month' => $month,
                ];
                $text = trim((string) ($item['note'] ?? ''));

                if ($text === '') {
                    ProgressReportNote::where($key)->delete();
                    continue;
                }

                ProgressReportNote::updateOrCreate($key, ['note' => $text, 'tentor_id' => $tentor->id]);
                $saved++;
            }

            return $saved;
        });
    }

    /*
    |--------------------------------------------------------------------------
    | HELPER
    |--------------------------------------------------------------------------
    */

    private function ensurePeriodStarted(int $year, int $month): void {
        $now = Carbon::now(LocalTime::TIMEZONE);
        if (sprintf('%04d-%02d', $year, $month) > $now->format('Y-m')) {
            throw ValidationException::withMessages(['period' => 'Periode rapor belum berjalan.']);
        }
    }
}
