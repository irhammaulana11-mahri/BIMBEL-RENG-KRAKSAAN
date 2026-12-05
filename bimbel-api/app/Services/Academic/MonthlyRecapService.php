<?php

namespace App\Services\Academic;

use App\Models\Academic\ClassRoom;
use App\Models\Academic\ClassStudent;
use App\Models\Academic\ProgressReportNote;
use App\Models\Academic\StudentAttendance;
use App\Support\LocalTime;
use Carbon\Carbon;
use Illuminate\Support\Collection;

/** Rekap pembelajaran bulanan: selalu dihitung langsung, tanpa draft dan tanpa terbit. */
class MonthlyRecapService
{
    private const TREND_MONTHS = 6;

    public function __construct(private ReportCalculator $calculator) {}

    /** Daftar Admin satu bulan: satu baris per siswa per kelas. */
    public function list(int $year, int $month, array $filters = []): array
    {
        $allClasses = ClassFilter::all();
        $rows = $this->rows(ClassFilter::apply($allClasses, $filters), $year, $month, null, $filters['subject_id'] ?? null);

        if (! empty($filters['keyword'])) {
            $keyword = mb_strtolower($filters['keyword']);
            $rows = $rows->filter(fn ($r) => str_contains(mb_strtolower($r['student_name']), $keyword));
        }
        $rows = $rows->sortBy([['class_name', 'asc'], ['student_name', 'asc']])->values();

        return [
            'data' => $rows,
            'summary' => [
                'students' => $rows->count(),
                'average_attendance' => ProgressReportService::average($rows->pluck('attendance_percentage')->filter(fn ($v) => $v !== null)),
                'average_exam' => ProgressReportService::average($rows->pluck('exam_average')->filter(fn ($v) => $v !== null)),
                'notes_filled' => $rows->sum('notes_filled'),
                'notes_expected' => $rows->sum('subjects_count'),
            ],
            'classes' => ClassFilter::options($allClasses),
        ];
    }

    /** Baris rekap untuk beberapa siswa saja (orang tua dan siswa). */
    public function forStudents(array $studentIds, int $year, int $month, ?string $classId = null): Collection
    {
        [$from, $to] = ProgressReportService::monthRange($year, $month);

        // Kelas yang sekarang diikuti, ditambah kelas yang meninggalkan jejak pada bulan tsb
        $classIds = ClassStudent::whereIn('student_id', $studentIds)->pluck('class_id')
            ->merge(StudentAttendance::whereIn('student_id', $studentIds)
                ->join('academic.schedule_sessions as ss', 'ss.id', '=', 'academic.student_attendances.session_id')
                ->join('academic.schedules as sch', 'sch.id', '=', 'ss.schedule_id')
                ->whereBetween('ss.session_date', [$from->toDateString(), $to->toDateString()])
                ->pluck('sch.class_id'))
            ->merge(ProgressReportNote::whereIn('student_id', $studentIds)
                ->where(['period_year' => $year, 'period_month' => $month])->pluck('class_id'))
            ->unique();

        $classes = ClassRoom::whereIn('id', $classIds)->when($classId, fn ($q) => $q->where('id', $classId))->orderBy('name')->get();

        return $this->rows($classes, $year, $month, $studentIds)
            ->sortBy([['student_name', 'asc'], ['class_name', 'asc']])->values();
    }

    public function detail(string $studentId, ClassRoom $class, int $year, int $month): array
    {
        [$from, $to] = ProgressReportService::monthRange($year, $month);
        abort_unless(in_array($studentId, $this->calculator->memberIds($class, $from, $to), true), 404, 'Rekap tidak ditemukan.');

        $data = $this->calculator->compute($class, [$studentId], $from, $to)[$studentId];
        $data['subjects'] = array_map(function (array $subject) {
            $note = $subject['notes'][0] ?? null;
            unset($subject['notes']);

            return $subject + ['note' => $note['note'] ?? null, 'note_by' => $note['note_by'] ?? null];
        }, $data['subjects']);

        return [
            'period' => ['year' => $year, 'month' => $month, 'label' => ProgressReportService::periodLabel($year, $month)],
            'provisional' => $this->isRunning($year, $month),
        ] + $data + ['notes_filled' => collect($data['subjects'])->whereNotNull('note')->count()];
    }

    /** Enam bulan sampai periode yang diminta; bulan tanpa data tetap ada, nilainya null. */
    public function trend(string $studentId, ClassRoom $class, int $year, int $month): array
    {
        $end = Carbon::create($year, $month, 1);
        $start = $end->copy()->subMonths(self::TREND_MONTHS - 1);
        $to = $end->copy()->endOfMonth();
        abort_unless(in_array($studentId, $this->calculator->memberIds($class, $start, $to), true), 404, 'Rekap tidak ditemukan.');

        $data = $this->calculator->compute($class, [$studentId], $start, $to)[$studentId];

        return collect(range(0, self::TREND_MONTHS - 1))->map(function (int $offset) use ($data, $start) {
            $at = $start->copy()->addMonths($offset);

            return ['period' => $at->format('Y-m')] + ProgressReportService::monthSummary($data, $at->year, $at->month);
        })->all();
    }

    private function rows(Collection $classes, int $year, int $month, ?array $onlyStudents = null, ?string $subjectId = null): Collection
    {
        [$from, $to] = ProgressReportService::monthRange($year, $month);
        $rows = collect();

        foreach ($classes as $class) {
            $ids = $this->calculator->memberIds($class, $from, $to);
            if ($onlyStudents !== null) {
                $ids = array_values(array_intersect($ids, $onlyStudents));
            }

            foreach ($this->calculator->compute($class, $ids, $from, $to, $subjectId) as $studentId => $data) {
                $subjects = collect($data['subjects']);
                $filled = $subjects->filter(fn ($s) => $s['notes'])->count();

                $rows->push([
                    'student_id' => $studentId,
                    'student_name' => $data['student']['name'],
                    'class_id' => $class->id,
                    'class_name' => $class->name,
                    'held_sessions' => $data['attendance']['held_sessions'],
                    'recorded_sessions' => $data['attendance']['recorded_sessions'],
                    'hadir' => $data['attendance']['hadir'],
                    'attendance_percentage' => $data['attendance']['percentage'],
                    'exam_count' => $data['exam']['count'],
                    'exam_average' => $data['exam']['average'],
                    'exam_trend' => $data['exam']['trend'],
                    'subjects_count' => $subjects->count(),
                    'notes_filled' => $filled,
                    'notes_missing' => $subjects->count() - $filled,
                    'pending_exams' => $data['pending_exams'],
                    'not_recorded' => $data['attendance']['not_recorded'],
                    'has_data' => $data['attendance']['held_sessions'] > 0 || $data['exam']['count'] > 0 || $filled > 0,
                ]);
            }
        }

        return $rows;
    }

    private function isRunning(int $year, int $month): bool
    {
        return sprintf('%04d-%02d', $year, $month) >= Carbon::now(LocalTime::TIMEZONE)->format('Y-m');
    }
}
