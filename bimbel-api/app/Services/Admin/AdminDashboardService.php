<?php
namespace App\Services\Admin;

use App\Services\Academic\AttendanceLocationService;
use App\Services\Academic\AttendanceService;
use App\Models\Academic\ClassRoom;
use App\Models\Academic\RescheduleRequest;
use App\Models\Academic\LocationChangeRequest;
use App\Models\Academic\ScheduleSession;
use App\Models\Admin\Student;
use App\Models\Admin\StudentRegistrationRequest;
use App\Models\Admin\Tentor;
use App\Models\Exam\ExamResult;
use App\Models\Finance\Invoice;
use App\Models\Finance\Payment;
use App\Models\Finance\Payroll;
use App\Models\Website\Lead;
use App\Services\Academic\ProgressReportService;
use App\Services\Finance\CashflowService;
use App\Support\LocalTime;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Ringkasan operasional bimbel untuk Admin (tanggal menurut WIB).
 */
class AdminDashboardService {

    public function __construct(protected CashflowService $cashflow) {}

    public function summary(): array {
        $now = Carbon::now(LocalTime::TIMEZONE);
        $today = $now->toDateString();
        $monthStart = $now->copy()->startOfMonth()->toDateString();
        $monthEnd = $now->copy()->endOfMonth()->toDateString();
        $previous = $now->copy()->subMonthNoOverflow();

        $cash = $this->cashflow->summary($now->year, $now->month);

        $monthSessions = ScheduleSession::whereBetween('session_date', [$monthStart, $monthEnd])->where('status', '!=', 'CANCELLED');

        $todaySessions = ScheduleSession::with(['schedule.classroom', 'subject', 'tentor.user', 'tentorAttendance'])
            ->whereDate('session_date', $today)
            ->where('status', '!=', 'CANCELLED')
            ->orderBy('start_time')
            ->get()
            ->map(fn($s) => [
                'id'           => $s->id,
                'start_time'   => substr($s->start_time, 0, 5),
                'end_time'     => substr($s->end_time, 0, 5),
                'class_name'   => $s->schedule?->classroom?->name,
                'subject_name' => $s->subject?->name,
                'tentor_name'  => $s->tentor?->user?->name,
                'status'       => $s->status,
                'checked_in'   => (bool) $s->tentorAttendance?->checked_in_at,
                'checkin_time' => LocalTime::format($s->tentorAttendance?->checked_in_at, 'H:i'),
                'remarks'      => AttendanceLocationService::remarks($s->tentorAttendance),
            ]);

        // Rapor terbit per semester: semester yang mencakup bulan lalu, bagi siswa yang masih di kelas
        [$academicYear, $term] = ProgressReportService::termOf($previous->year, $previous->month);
        $enrolled = DB::table('academic.class_students')->count();
        $publishedReports = DB::table('academic.class_students as cs')
            ->join('academic.progress_reports as r', fn ($j) => $j->on('r.student_id', '=', 'cs.student_id')->on('r.class_id', '=', 'cs.class_id'))
            ->where('r.period_type', 'SEMESTER')->where('r.period_year', $academicYear)->where('r.term', $term)
            ->where('r.status', 'PUBLISHED')
            ->count();

        $payroll = Payroll::where('period_year', $previous->year)->where('period_month', $previous->month)->first();

        return [
            'period' => ProgressReportService::periodLabel($now->year, $now->month),
            'stats'  => [
                'active_students' => Student::where('is_active', true)->count(),
                'enrolled_students' => DB::table('academic.class_students')->distinct()->count('student_id'),
                'active_tentors'  => Tentor::where('is_active', true)->count(),
                'active_classes'  => ClassRoom::where('is_active', true)->count(),
                'sessions_month'  => (clone $monthSessions)->count(),
                'sessions_done'   => (clone $monthSessions)->where('status', 'COMPLETED')->count(),
            ],
            'finance' => [
                'income'               => $cash['income'],
                'payroll'              => $cash['payroll'],
                'expenses'             => $cash['expenses'],
                'net'                  => $cash['net'],
                'receivables'          => $cash['receivables'],
                'trend'                => $cash['trend'],
            ],
            // Pekerjaan yang menunggu tindakan Admin
            'inbox' => [
                ['key' => 'payments',      'label' => 'Bukti bayar menunggu verifikasi', 'count' => Payment::where('status', 'PENDING')->count(), 'amount' => (float) Payment::where('status', 'PENDING')->sum('total_amount'), 'link' => '/admin/finance?tab=payment'],
                ['key' => 'reschedule',    'label' => 'Pengajuan pindah jadwal', 'count' => RescheduleRequest::where('status', 'PENDING')->count(), 'amount' => null, 'link' => '/admin/reschedule-requests'],
                ['key' => 'locations',     'label' => 'Pengajuan lokasi les sementara', 'count' => LocationChangeRequest::where('status', 'PENDING')->count(), 'amount' => null, 'link' => '/admin/location-requests'],
                ['key' => 'registrations', 'label' => 'Pendaftaran anak dari orang tua', 'count' => StudentRegistrationRequest::where('status', 'PENDING')->count(), 'amount' => null, 'link' => '/admin/enrollments'],
                ['key' => 'leads',         'label' => 'Lead baru belum dihubungi', 'count' => Lead::where('status', 'NEW')->count(), 'amount' => null, 'link' => '/admin/leads'],
                ['key' => 'essays',        'label' => 'Jawaban ujian menunggu penilaian', 'count' => ExamResult::where('status', 'SUBMITTED')->count(), 'amount' => null, 'link' => '/admin/exam?perlu=nilai'],
                ['key' => 'stuck',         'label' => 'Sesi lewat belum diselesaikan', 'count' => app(AttendanceService::class)->needingAction()['unfinished']->count(), 'amount' => null, 'link' => '/admin/attandances?perlu=unfinished'],
                ['key' => 'overdue',       'label' => 'Tagihan lewat jatuh tempo', 'count' => $cash['receivables']['overdue_count'], 'amount' => $cash['receivables']['overdue_total'], 'link' => '/admin/finance?tab=invoice&overdue=1'],
            ],
            'month_close' => [
                'previous_period'     => ProgressReportService::periodLabel($previous->year, $previous->month),
                'report_period'       => ProgressReportService::termLabel($academicYear, $term),
                'reports_published'   => $publishedReports,
                'reports_expected'    => $enrolled,
                'payroll_status'      => $payroll?->status,
            ],
            'today_sessions' => $todaySessions->values(),
            'next_session' => $todaySessions->isEmpty() ? $this->nextSession($today) : null,
            'billing' => $this->billing($now),
            'new_students' => $this->newStudents($now),
            'class_attendance' => $this->classAttendance($now),
            'package_distribution' => DB::table('academic.class_students')
                ->join('academic.classes', 'academic.classes.id', '=', 'academic.class_students.class_id')
                ->leftJoin('website.packages', 'website.packages.id', '=', 'academic.classes.package_id')
                ->selectRaw("COALESCE(website.packages.package_name, 'Tanpa paket') as name, COUNT(DISTINCT academic.class_students.student_id) as total")
                ->groupByRaw("COALESCE(website.packages.package_name, 'Tanpa paket')")
                ->orderByDesc('total')
                ->get()
                ->map(fn($r) => ['name' => $r->name, 'total' => (int) $r->total]),
            'recent_leads' => Lead::with('package')->latest()->take(5)->get()->map(fn($l) => [
                'id'              => $l->id,
                'parent_name'     => $l->parent_name,
                'student_name'    => $l->student_name,
                'education_level' => $l->education_level,
                'package_name'    => $l->package?->package_name,
                'status'          => $l->status,
                'created_at'      => LocalTime::format($l->created_at, 'Y-m-d H:i'),
            ]),
        ];
    }

    // Sesi terdekat setelah hari ini, agar kotak sesi tidak kosong
    private function nextSession(string $today): ?array {
        $s = ScheduleSession::with(['schedule.classroom', 'subject', 'tentor.user'])
            ->whereDate('session_date', '>', $today)
            ->where('status', '!=', 'CANCELLED')
            ->orderBy('session_date')->orderBy('start_time')
            ->first();

        return $s ? [
            'session_date' => substr((string) $s->session_date, 0, 10),
            'start_time'   => substr($s->start_time, 0, 5),
            'class_name'   => $s->schedule?->classroom?->name,
            'subject_name' => $s->subject?->name,
            'tentor_name'  => $s->tentor?->user?->name,
        ] : null;
    }

    // Berapa bagian tagihan periode bulan ini yang sudah terbayar
    private function billing(Carbon $now): array {
        $invoices = Invoice::where('period_year', $now->year)->where('period_month', $now->month)->where('status', '!=', 'CANCELLED');
        $total = (float) (clone $invoices)->sum('total_amount');
        $paid = (float) (clone $invoices)->sum('paid_amount');

        return ['total' => $total, 'paid' => $paid, 'percentage' => $total > 0 ? (int) round($paid / $total * 100) : null];
    }

    // Siswa yang didaftarkan per bulan WIB; siswa keluar tidak tercatat sehingga tidak digambar
    private function newStudents(Carbon $now): array {
        return collect(range(5, 0))->map(function (int $back) use ($now) {
            $month = $now->copy()->startOfMonth()->subMonths($back);

            return [
                'label' => $month->locale('id')->translatedFormat('M Y'),
                'total' => Student::whereBetween('created_at', LocalTime::monthRangeUtc($month->year, $month->month))->count(),
            ];
        })->all();
    }

    // Kehadiran 30 hari terakhir per kelas aktif; hanya absensi yang tercatat, terendah di atas
    private function classAttendance(Carbon $now): array {
        return DB::table('academic.student_attendances as a')
            ->join('academic.schedule_sessions as s', 's.id', '=', 'a.session_id')
            ->join('academic.schedules as j', 'j.id', '=', 's.schedule_id')
            ->join('academic.classes as c', 'c.id', '=', 'j.class_id')
            ->where('c.is_active', true)
            ->whereIn('s.status', ProgressReportService::HELD_SESSION_STATUSES)
            ->whereBetween('s.session_date', [$now->copy()->subDays(29)->toDateString(), $now->toDateString()])
            ->groupBy('c.id', 'c.name')
            ->selectRaw("c.name as class_name, COUNT(*) as recorded, COUNT(*) FILTER (WHERE a.attendance_status = 'HADIR') as hadir")
            ->get()
            ->map(fn($r) => [
                'class_name' => $r->class_name,
                'recorded'   => (int) $r->recorded,
                'percentage' => ProgressReportService::percentage((int) $r->hadir, (int) $r->recorded),
            ])
            ->sortBy([['percentage', 'asc'], ['class_name', 'asc']])
            ->values()
            ->all();
    }
}
