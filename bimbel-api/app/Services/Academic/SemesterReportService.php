<?php

namespace App\Services\Academic;

use App\Models\Academic\ClassRoom;
use App\Models\Academic\ProgressReport;
use App\Support\LocalTime;
use Carbon\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Rapor semester per siswa per kelas. DRAFT dihitung langsung dari enam bulan;
 * saat terbit dibekukan di snapshot dan baru terlihat oleh orang tua & siswa.
 */
class SemesterReportService
{
    public function __construct(
        private ReportCalculator $calculator,
        private ProgressReportService $reports,
        private ProgressReportNotifier $notifier,
    ) {}

    public function list(int $academicYear, string $term, array $filters = []): array
    {
        $allClasses = ClassFilter::all();
        $classes = ClassFilter::apply($allClasses, $filters);
        $stored = ProgressReport::semester($academicYear, $term)->get()->groupBy('class_id');
        $rows = collect();

        foreach ($classes as $class) {
            $classReports = ($stored->get($class->id) ?? collect())->keyBy('student_id');
            $studentIds = collect($this->memberIds($class, $academicYear, $term));
            $draftIds = $studentIds->reject(fn ($id) => $classReports->get($id)?->isPublished())->values()->all();
            $live = $this->compute($class, $draftIds, $academicYear, $term);

            foreach ($studentIds as $studentId) {
                $report = $classReports->get($studentId);
                $published = (bool) $report?->isPublished();
                $data = $published ? $report->snapshot : ($live[$studentId] ?? null);
                if (! $data) {
                    continue;
                }
                $notes = collect($data['subjects'])->sum(fn ($s) => count($s['notes']));

                $rows->push([
                    'student_id' => $studentId,
                    'student_name' => $data['student']['name'],
                    'class_id' => $class->id,
                    'class_name' => $class->name,
                    'report_id' => $report?->id,
                    'status' => $report?->status ?? 'DRAFT',
                    'published_at' => LocalTime::format($report?->published_at, 'Y-m-d H:i'),
                    'held_sessions' => $data['attendance']['held_sessions'],
                    // Rapor yang dibekukan sebelum aturan ini tidak menyimpannya
                    'recorded_sessions' => $data['attendance']['recorded_sessions'] ?? $data['attendance']['held_sessions'],
                    'hadir' => $data['attendance']['hadir'],
                    'attendance_percentage' => $data['attendance']['percentage'],
                    'exam_count' => $data['exam']['count'],
                    'exam_average' => $data['exam']['average'],
                    'subjects_count' => count($data['subjects']),
                    'notes_filled' => $notes,
                    'has_general_note' => ! empty($data['general_note']),
                    'has_recommendation' => ! empty($data['recommendation']),
                    // Tanda kelengkapan; rapor terbit sudah dibekukan sehingga tidak ditandai lagi
                    'pending_exams' => $published ? 0 : $data['pending_exams'],
                    'not_recorded' => $published ? 0 : $data['attendance']['not_recorded'],
                    'notes_missing' => $published ? 0 : $data['notes_missing'],
                    'has_data' => self::hasData($data),
                ]);
            }
        }

        if (! empty($filters['keyword'])) {
            $keyword = mb_strtolower($filters['keyword']);
            $rows = $rows->filter(fn ($r) => str_contains(mb_strtolower($r['student_name']), $keyword));
        }
        if (! empty($filters['status'])) {
            $rows = $rows->where('status', strtoupper($filters['status']));
        }
        $rows = $rows->sortBy([['class_name', 'asc'], ['student_name', 'asc']])->values();

        return [
            'data' => $rows,
            'summary' => [
                'students' => $rows->count(),
                'published' => $rows->where('status', 'PUBLISHED')->count(),
                'draft' => $rows->where('status', 'DRAFT')->count(),
                'average_attendance' => ProgressReportService::average($rows->pluck('attendance_percentage')->filter(fn ($v) => $v !== null)),
                'average_exam' => ProgressReportService::average($rows->pluck('exam_average')->filter(fn ($v) => $v !== null)),
            ],
            'classes' => ClassFilter::options($allClasses),
            'label' => ProgressReportService::termLabel($academicYear, $term),
            'ongoing' => $this->isOngoing($academicYear, $term),
        ];
    }

    public function detail(string $studentId, ClassRoom $class, int $academicYear, string $term): array
    {
        $report = $this->find($studentId, $class->id, $academicYear, $term);
        $extra = ['ongoing' => $this->isOngoing($academicYear, $term)];

        if ($report?->isPublished()) {
            return $this->reports->present($report) + $extra;
        }

        $this->ensureMember($studentId, $class, $academicYear, $term);

        return $this->compute($class, [$studentId], $academicYear, $term)[$studentId] + [
            'recommendation_from_ai' => false,
            'period_type' => 'SEMESTER',
            'report_id' => $report?->id,
            'status' => 'DRAFT',
            'published_at' => null,
        ] + $extra;
    }

    /** Simpan rekomendasi dan catatan bimbel sekaligus pada rapor DRAFT. Isian kosong = null. */
    public function save(string $studentId, ClassRoom $class, int $academicYear, string $term, ?array $recommendation, ?string $note): ProgressReport
    {
        $this->ensureMember($studentId, $class, $academicYear, $term);

        return DB::transaction(function () use ($studentId, $class, $academicYear, $term, $recommendation, $note) {
            $report = $this->lockOrCreate($studentId, $class->id, $academicYear, $term);
            if ($report->isPublished()) {
                throw ValidationException::withMessages(['report' => 'Rapor sudah diterbitkan. Tarik rapor terlebih dahulu untuk mengubahnya.']);
            }
            $report->update([
                'ai_recommendation' => $this->normalize($recommendation),
                'general_note' => $note !== null && trim($note) !== '' ? trim($note) : null,
            ]);

            return $report;
        });
    }

    /** Terbitkan rapor siswa kelas (semua anggota bila $studentIds kosong). Rapor tanpa data dilewati. */
    public function publish(ClassRoom $class, int $academicYear, string $term, ?array $studentIds = null): array
    {
        [$from] = ProgressReportService::termRange($academicYear, $term);
        if ($from->toDateString() > Carbon::now(LocalTime::TIMEZONE)->toDateString()) {
            throw ValidationException::withMessages(['term' => 'Semester belum berjalan.']);
        }

        $memberIds = $this->memberIds($class, $academicYear, $term);
        if ($studentIds && array_diff($studentIds, $memberIds)) {
            throw ValidationException::withMessages(['student_ids' => 'Sebagian siswa tidak terdaftar di kelas ini.']);
        }
        $targets = $studentIds ?: $memberIds;
        if (empty($targets)) {
            throw ValidationException::withMessages(['class_id' => 'Kelas ini belum memiliki siswa.']);
        }

        return DB::transaction(function () use ($class, $academicYear, $term, $targets) {
            $published = [];
            $skipped = 0;
            $empty = 0;
            $pending = [];

            foreach ($targets as $studentId) {
                $report = $this->lockOrCreate($studentId, $class->id, $academicYear, $term);
                if ($report->isPublished()) {
                    $skipped++;

                    continue;
                }
                $pending[$studentId] = $report;
            }

            // Hitung setelah baris terkunci agar isian yang baru tersimpan ikut dibekukan
            $computed = $this->compute($class, array_keys($pending), $academicYear, $term);

            foreach ($pending as $studentId => $report) {
                if (! self::hasData($computed[$studentId])) {
                    $empty++;

                    continue;
                }
                $report->update([
                    'status' => 'PUBLISHED',
                    'snapshot' => $computed[$studentId],
                    'published_at' => now(),
                    'published_by' => Auth::id(),
                ]);
                $published[$studentId] = $report->id;
            }

            if (! $published && ! $skipped && $empty) {
                throw ValidationException::withMessages(['period' => 'Belum ada data pada periode ini, rapor tidak diterbitkan.']);
            }
            if ($published) {
                $this->notifier->published($published, ProgressReportService::termLabel($academicYear, $term), $class->name);
            }

            return ['published' => count($published), 'skipped' => $skipped, 'empty' => $empty];
        });
    }

    /** Siswa yang punya jejak pada semester ini, atau rapornya sudah diisi/diterbitkan. */
    private function memberIds(ClassRoom $class, int $academicYear, string $term): array
    {
        return collect($this->calculator->memberIds($class, ...ProgressReportService::termRange($academicYear, $term)))
            ->merge(ProgressReport::semester($academicYear, $term)->where('class_id', $class->id)
                ->where(fn ($q) => $q->where('status', 'PUBLISHED')->orWhereNotNull('general_note')->orWhereNotNull('ai_recommendation'))
                ->pluck('student_id'))
            ->unique()->values()->all();
    }

    /** Rapor live: [student_id => data]. Bentuk yang sama dibekukan saat terbit. */
    private function compute(ClassRoom $class, array $studentIds, int $academicYear, string $term): array
    {
        $computed = $this->calculator->compute($class, $studentIds, ...ProgressReportService::termRange($academicYear, $term));
        $stored = ProgressReport::semester($academicYear, $term)->where('class_id', $class->id)
            ->whereIn('student_id', $studentIds)->get()->keyBy('student_id');

        foreach ($computed as $studentId => $data) {
            $subjects = collect($data['subjects']);

            // Mapel-bulan yang ada pertemuannya tetapi belum ada catatan tentor
            $missing = $subjects->sum(fn ($s) => collect($s['meetings'])
                ->map(fn ($m) => (int) substr($m['date'], 5, 2))->unique()
                ->diff(collect($s['notes'])->pluck('month'))->count());

            $computed[$studentId] = [
                'period' => ['academic_year' => $academicYear, 'term' => $term, 'label' => ProgressReportService::termLabel($academicYear, $term)],
                'student' => $data['student'],
                'class' => $data['class'],
                'attendance' => $data['attendance'],
                'exam' => ['count' => $data['exam']['count'], 'average' => $data['exam']['average']],
                'exams' => $data['exams'],
                'subjects' => $subjects->map(fn ($s) => [
                    'subject_id' => $s['subject_id'],
                    'subject_name' => $s['subject_name'],
                    'tentor_name' => $s['tentor_name'],
                    'held_sessions' => $s['held_sessions'],
                    'recorded_sessions' => $s['recorded_sessions'],
                    'hadir' => $s['hadir'],
                    'attendance_percentage' => $s['attendance_percentage'],
                    'exam_count' => $s['exam_count'],
                    'exam_average' => $s['exam_average'],
                    'notes' => array_map(fn ($n) => [
                        'period_label' => ProgressReportService::periodLabel($n['year'], $n['month']),
                        'note' => $n['note'],
                        'note_by' => $n['note_by'],
                    ], $s['notes']),
                ])->all(),
                'months' => $this->months($data, $academicYear, $term),
                'general_note' => $stored->get($studentId)?->general_note,
                'recommendation' => $stored->get($studentId)?->ai_recommendation,
                'pending_exams' => $data['pending_exams'],
                'notes_missing' => $missing,
            ];
        }

        return $computed;
    }

    // Ringkasan tiap bulan yang punya pertemuan atau nilai
    private function months(array $data, int $academicYear, string $term): array
    {
        $meetings = collect($data['subjects'])->flatMap(fn ($s) => $s['meetings']);
        $exams = collect($data['exams']);

        return collect(ProgressReportService::termMonths($academicYear, $term))
            ->map(function (array $period) use ($meetings, $exams) {
                [$year, $month] = $period;
                $key = sprintf('%04d-%02d', $year, $month);
                $held = $meetings->filter(fn ($m) => str_starts_with($m['date'], $key));
                $scores = $exams->filter(fn ($e) => str_starts_with($e['date'], $key))->pluck('score');

                if ($held->isEmpty() && $scores->isEmpty()) {
                    return null;
                }

                return [
                    'year' => $year,
                    'month' => $month,
                    'label' => ProgressReportService::periodLabel($year, $month),
                    'attendance_percentage' => ProgressReportService::percentage($held->where('attendance_status', 'HADIR')->count(), $held->whereNotNull('attendance_status')->count()),
                    'exam_average' => ProgressReportService::average($scores),
                    'exam_count' => $scores->count(),
                ];
            })
            ->filter()->values()->all();
    }

    // Semua isian kosong = tidak ada rekomendasi, agar rapor tidak menampilkan kotak kosong
    private function normalize(?array $data): ?array
    {
        if ($data === null) {
            return null;
        }
        $text = fn ($v) => is_string($v) ? trim($v) : '';
        $items = fn ($v) => array_values(array_filter(array_map($text, is_array($v) ? $v : []), fn ($i) => $i !== ''));

        $normalized = [
            'summary' => $text($data['summary'] ?? ''),
            'strengths' => $items($data['strengths'] ?? []),
            'growth_areas' => $items($data['growth_areas'] ?? []),
            'learning_recommendations' => $items($data['learning_recommendations'] ?? []),
            'parent_tips' => $items($data['parent_tips'] ?? []),
            'developmental_note' => $text($data['developmental_note'] ?? ''),
        ];

        return array_filter($normalized) ? $normalized : null;
    }

    // Ada yang layak dibaca orang tua?
    private static function hasData(array $report): bool
    {
        return $report['attendance']['held_sessions'] > 0
            || $report['exam']['count'] > 0
            || collect($report['subjects'])->contains(fn ($s) => ! empty($s['notes']))
            || ! empty($report['general_note'])
            || ! empty($report['recommendation']);
    }

    private function isOngoing(int $academicYear, string $term): bool
    {
        [, $to] = ProgressReportService::termRange($academicYear, $term);

        return $to->toDateString() >= Carbon::now(LocalTime::TIMEZONE)->toDateString();
    }

    private function ensureMember(string $studentId, ClassRoom $class, int $academicYear, string $term): void
    {
        if (! in_array($studentId, $this->memberIds($class, $academicYear, $term), true)) {
            throw ValidationException::withMessages(['student_id' => 'Siswa tidak terdaftar di kelas ini.']);
        }
    }

    private function find(string $studentId, string $classId, int $academicYear, string $term): ?ProgressReport
    {
        return ProgressReport::semester($academicYear, $term)->where(['student_id' => $studentId, 'class_id' => $classId])->first();
    }

    private function lockOrCreate(string $studentId, string $classId, int $academicYear, string $term): ProgressReport
    {
        $query = ProgressReport::semester($academicYear, $term)->where(['student_id' => $studentId, 'class_id' => $classId]);

        $report = (clone $query)->lockForUpdate()->first();
        if ($report) {
            return $report;
        }

        // Baris baru: hindari bentrok bila dua permintaan membuat rapor yang sama bersamaan
        DB::statement(
            "INSERT INTO academic.progress_reports (id, student_id, class_id, period_type, period_year, term, status, created_by, created_at, updated_at)
             VALUES (uuid_generate_v4(), ?, ?, 'SEMESTER', ?, ?, 'DRAFT', ?, now(), now())
             ON CONFLICT (student_id, class_id, period_year, term) WHERE period_type = 'SEMESTER' DO NOTHING",
            [$studentId, $classId, $academicYear, $term, Auth::id()]
        );

        return $query->lockForUpdate()->firstOrFail();
    }
}
