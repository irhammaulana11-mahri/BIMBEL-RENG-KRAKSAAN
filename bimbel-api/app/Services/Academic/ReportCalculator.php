<?php

namespace App\Services\Academic;

use App\Models\Academic\ClassRoom;
use App\Models\Academic\ClassStudent;
use App\Models\Academic\ProgressReportNote;
use App\Models\Academic\ScheduleSession;
use App\Models\Academic\StudentAttendance;
use App\Models\Admin\Student;
use App\Models\Admin\Subject;
use App\Models\Exam\ExamResult;
use App\Support\LocalTime;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * Hitungan kehadiran, materi, nilai, dan catatan tentor satu kelas pada rentang bulan penuh.
 * Dipakai rekap bulanan, rapor semester, dan ringkasan dashboard.
 */
class ReportCalculator
{
    /**
     * Hitungan beberapa siswa dalam satu kelas. Hasil: [student_id => data].
     * $subjectId membatasi sesi, nilai, dan catatan ke satu mata pelajaran (saringan rekap Admin).
     */
    public function compute(ClassRoom $class, array $studentIds, Carbon $from, Carbon $to, ?string $subjectId = null): array
    {
        if (empty($studentIds)) {
            return [];
        }

        $start = $from->copy()->startOfMonth();
        $end = $to->copy()->endOfMonth();
        // Tren hanya bermakna untuk satu bulan (dibandingkan bulan sebelumnya)
        $monthly = $start->isSameMonth($end);

        $sessions = $this->heldSessions($class, $start, $end)
            ->when($subjectId, fn ($all) => $all->where('subject_id', $subjectId)->values());

        // Sesi sebelum siswa masuk kelas tidak dihitung, kecuali absensinya tercatat
        $joinedAt = ClassStudent::where('class_id', $class->id)
            ->whereIn('student_id', $studentIds)
            ->pluck('created_at', 'student_id')
            ->map(fn ($at) => $at ? Carbon::parse($at)->setTimezone(LocalTime::TIMEZONE)->toDateString() : null);

        $attendances = StudentAttendance::whereIn('session_id', $sessions->pluck('id'))
            ->whereIn('student_id', $studentIds)
            ->get(['session_id', 'student_id', 'attendance_status'])
            ->groupBy('student_id');

        // Essay yang belum dinilai tidak ikut dihitung, jadi jumlahnya ditandai
        $pending = $this->classResults($class, $studentIds, $start, $end)->where('status', 'SUBMITTED')
            ->when($subjectId, fn ($q) => $q->whereHas('exam', fn ($e) => $e->where('subject_id', $subjectId)))
            ->get(['student_id'])->countBy('student_id');

        // Rekap bulanan juga mengambil bulan sebelumnya untuk tren nilai
        $results = $this->gradedResults($class, $studentIds, $monthly ? $start->copy()->subMonth() : $start, $end)
            ->when($subjectId, fn ($all) => $all->map(fn ($mine) => $mine->where('subject_id', $subjectId)->values()));
        $previousKey = $start->copy()->subMonth()->format('Y-m');
        $firstKey = $start->format('Y-m');

        $notes = ProgressReportNote::with('tentor.user')
            ->where('class_id', $class->id)
            ->whereRaw('(period_year * 100 + period_month) BETWEEN ? AND ?', [(int) $start->format('Ym'), (int) $end->format('Ym')])
            ->whereIn('student_id', $studentIds)
            ->when($subjectId, fn ($q) => $q->where('subject_id', $subjectId))
            ->orderBy('period_year')->orderBy('period_month')
            ->get()
            ->groupBy('student_id');

        $subjects = $this->subjectsOf($class, $sessions, $results, $notes->flatten())
            ->when($subjectId, fn ($all) => $all->where('subject_id', $subjectId)->values());
        $students = Student::whereIn('id', $studentIds)->get(['id', 'full_name', 'nis'])->keyBy('id');

        $output = [];
        foreach ($studentIds as $studentId) {
            $student = $students->get($studentId);
            if (! $student) {
                continue;
            }

            $myAttendances = ($attendances->get($studentId) ?? collect())->keyBy('session_id');
            $joined = $joinedAt->get($studentId);
            // Siswa yang sudah keluar: hanya sesi yang absensinya tercatat
            $enrolled = $joinedAt->has($studentId);
            $mySessions = $sessions->filter(fn ($s) => $myAttendances->has($s->id)
                || ($enrolled && (! $joined || $s->session_date >= $joined)));
            $myResults = $results->get($studentId) ?? collect();
            $current = $myResults->where('period_key', '>=', $firstKey)->values();
            $previous = $myResults->where('period_key', $previousKey);
            $myNotes = ($notes->get($studentId) ?? collect())->groupBy('subject_id');

            $subjectRows = $subjects->map(function ($subject) use ($mySessions, $myAttendances, $current, $myNotes) {
                $subjectSessions = $mySessions->where('subject_id', $subject['subject_id']);
                $hadir = $subjectSessions->filter(fn ($s) => $myAttendances->get($s->id)?->attendance_status === 'HADIR')->count();
                $exams = $current->where('subject_id', $subject['subject_id']);
                $subjectNotes = $myNotes->get($subject['subject_id']) ?? collect();
                // Sesi yang belum dicatat tidak dianggap tidak hadir
                $recorded = $subjectSessions->filter(fn ($s) => $myAttendances->has($s->id))->count();

                return [
                    'subject_id' => $subject['subject_id'],
                    'subject_name' => $subject['subject_name'],
                    'tentor_name' => $subjectNotes->last()?->tentor?->user?->name ?? $subject['tentor_name'],
                    'held_sessions' => $subjectSessions->count(),
                    'recorded_sessions' => $recorded,
                    'hadir' => $hadir,
                    'attendance_percentage' => ProgressReportService::percentage($hadir, $recorded),
                    'exam_count' => $exams->count(),
                    'exam_average' => ProgressReportService::average($exams->pluck('score')),
                    'meetings' => $subjectSessions->map(fn ($s) => [
                        'date' => substr((string) $s->session_date, 0, 10),
                        'attendance_status' => $myAttendances->get($s->id)?->attendance_status,
                        'activities' => $s->activities->where('status', '!=', 'CANCELLED')
                            ->map(fn ($a) => ['type' => $a->activity_type, 'title' => $a->title])->values()->all(),
                    ])->values()->all(),
                    'notes' => $subjectNotes->map(fn ($n) => [
                        'year' => $n->period_year, 'month' => $n->period_month,
                        'note' => $n->note, 'note_by' => $n->tentor?->user?->name,
                    ])->values()->all(),
                ];
            })
            // Mapel tanpa sesi, ujian, maupun catatan bulan ini tidak ditampilkan
                ->filter(fn ($row) => $row['held_sessions'] > 0 || $row['exam_count'] > 0 || $row['notes'])
                ->values();

            $statusCount = fn ($status) => $myAttendances->where('attendance_status', $status)->count();
            $hadir = $statusCount('HADIR');
            $currentAverage = ProgressReportService::average($current->pluck('score'));
            $previousAverage = $monthly ? ProgressReportService::average($previous->pluck('score')) : null;

            $output[$studentId] = [
                'student' => ['id' => $student->id, 'name' => $student->full_name, 'nis' => $student->nis],
                'class' => ['id' => $class->id, 'name' => $class->name],
                'attendance' => [
                    'held_sessions' => $mySessions->count(),
                    'recorded_sessions' => $myAttendances->count(),
                    'hadir' => $hadir,
                    'izin' => $statusCount('IZIN'),
                    'sakit' => $statusCount('SAKIT'),
                    'alpa' => $statusCount('ALPA'),
                    'not_recorded' => $mySessions->count() - $myAttendances->count(),
                    'percentage' => ProgressReportService::percentage($hadir, $myAttendances->count()),
                ],
                'exam' => [
                    'count' => $current->count(),
                    'average' => $currentAverage,
                    'previous_average' => $previousAverage,
                    'trend' => ProgressReportService::trend($currentAverage, $previousAverage),
                ],
                'pending_exams' => $pending->get($studentId, 0),
                'exams' => $current->map(fn ($r) => collect($r)->except(['period_key', 'student_id'])->all())->values()->all(),
                'subjects' => $subjectRows->all(),
            ];
        }

        return $output;
    }

    /**
     * Hasil ujian GRADED siswa di kelas ini dalam rentang bulan (WIB), dikelompokkan per siswa.
     */
    private function gradedResults(ClassRoom $class, array $studentIds, Carbon $from, Carbon $to): Collection
    {
        return $this->classResults($class, $studentIds, $from, $to)
            ->with('exam.subject')
            ->where('status', 'GRADED')
            ->orderBy('submitted_at')
            ->get()
            ->map(function (ExamResult $result) {
                $scale = $result->exam->total_score ?: 100;
                $submitted = $result->submitted_at->copy()->setTimezone(LocalTime::TIMEZONE);

                return [
                    'student_id' => $result->student_id,
                    'period_key' => $submitted->format('Y-m'),
                    'subject_id' => $result->exam->subject_id,
                    'subject_name' => $result->exam->subject?->name,
                    'title' => $result->exam->title,
                    'date' => $submitted->toDateString(),
                    'raw_score' => (float) $result->score,
                    'total_score' => $scale,
                    'score' => round((float) $result->score / $scale * 100, 2),
                ];
            })
            ->groupBy('student_id');
    }

    // Hasil ujian milik kelas yang dikumpulkan dalam rentang bulan (WIB); $studentIds null = semua siswa
    private function classResults(ClassRoom $class, ?array $studentIds, Carbon $from, Carbon $to): Builder
    {
        $fromUtc = Carbon::create($from->year, $from->month, 1, 0, 0, 0, LocalTime::TIMEZONE)->setTimezone(config('app.timezone'));
        $toUtc = Carbon::create($to->year, $to->month, 1, 0, 0, 0, LocalTime::TIMEZONE)->addMonth()->setTimezone(config('app.timezone'));

        // Siswa yang terkait kelas ini: anggotanya, atau punya absensi di kelas ini pada rentang tsb
        $members = ClassStudent::where('class_id', $class->id)->select('student_id');
        $attendees = StudentAttendance::whereIn('session_id', $this->heldSessions($class, $from->copy()->startOfMonth(), $to->copy()->endOfMonth())->pluck('id'))
            ->select('student_id');

        return ExamResult::query()
            ->when($studentIds !== null, fn ($q) => $q->whereIn('student_id', $studentIds))
            ->where('submitted_at', '>=', $fromUtc)
            ->where('submitted_at', '<', $toUtc)
            ->where(function ($q) use ($class, $members, $attendees) {
                $q->whereHas('sessionActivity.session.schedule', fn ($s) => $s->where('class_id', $class->id))
                    ->orWhere(fn ($scheduled) => $scheduled
                        ->whereNull('session_activity_id')
                        ->whereHas('exam.classes', fn ($c) => $c->where('academic.classes.id', $class->id))
                        // Ujian bisa dibagikan ke beberapa kelas: peserta kelas lain tidak ikut dihitung
                        ->where(fn ($tied) => $tied->whereIn('student_id', $members)->orWhereIn('student_id', $attendees)));
            });
    }

    private function heldSessions(ClassRoom $class, Carbon $from, Carbon $to): Collection
    {
        return ScheduleSession::query()
            ->with('activities')
            ->whereHas('schedule', fn ($q) => $q->where('class_id', $class->id))
            ->whereBetween('session_date', [$from->toDateString(), $to->toDateString()])
            ->whereIn('status', ProgressReportService::HELD_SESSION_STATUSES)
            ->orderBy('session_date')->orderBy('start_time')
            ->get(['id', 'subject_id', 'tentor_id', 'session_date']);
    }

    /** Siswa di kelas, ditambah yang punya absensi, nilai, atau catatan tentor pada rentang tsb. */
    public function memberIds(ClassRoom $class, Carbon $from, Carbon $to): array
    {
        $start = $from->copy()->startOfMonth();
        $end = $to->copy()->endOfMonth();

        return ClassStudent::where('class_id', $class->id)->pluck('student_id')
            ->merge(StudentAttendance::whereIn('session_id', $this->heldSessions($class, $start, $end)->pluck('id'))->pluck('student_id'))
            ->merge($this->classResults($class, null, $start, $end)->whereIn('status', ['SUBMITTED', 'GRADED'])->pluck('student_id'))
            ->merge(ProgressReportNote::where('class_id', $class->id)
                ->whereRaw('(period_year * 100 + period_month) BETWEEN ? AND ?', [(int) $start->format('Ym'), (int) $end->format('Ym')])
                ->pluck('student_id'))
            ->unique()->values()->all();
    }

    // Mapel kelas (urut display_order) + mapel lain yang muncul di sesi/ujian/catatan
    private function subjectsOf(ClassRoom $class, Collection $sessions, Collection $results, Collection $notes): Collection
    {
        $classSubjects = $class->classSubjects()->with(['subject', 'tentor.user'])->get();

        $subjects = $classSubjects->map(fn ($cs) => [
            'subject_id' => $cs->subject_id,
            'subject_name' => $cs->subject?->name,
            'tentor_name' => $cs->tentor?->user?->name,
        ]);

        $extraIds = $sessions->pluck('subject_id')
            ->merge($results->flatten(1)->pluck('subject_id'))
            ->merge($notes->pluck('subject_id'))
            ->filter()->unique()
            ->diff($subjects->pluck('subject_id'));

        if ($extraIds->isNotEmpty()) {
            Subject::whereIn('id', $extraIds->values())->orderBy('name')->get(['id', 'name'])
                ->each(fn ($s) => $subjects->push(['subject_id' => $s->id, 'subject_name' => $s->name, 'tentor_name' => null]));
        }

        return $subjects->values();
    }
}
