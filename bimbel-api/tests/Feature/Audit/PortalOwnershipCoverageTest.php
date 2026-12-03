<?php

namespace Tests\Feature\Audit;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/**
 * BE-003: setiap route portal yang menerima ID diuji dengan data milik keluarga/tentor B oleh pengguna A.
 * Daftar route dibaca dari router, jadi route baru tanpa pemetaan di sini membuat test gagal.
 */
class PortalOwnershipCoverageTest extends TestCase
{
    use BuildsAuditFixtures;

    private const PREFIXES = ['parent/' => 'puA', 'student/' => 'suA', 'tentor/' => 'tuA', 'materials/' => 'suA', 'notifications/' => 'puA'];

    /** @var array<string, string> data milik B */
    private array $v = [];

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
        $this->buildVictimData();
    }

    private function buildVictimData(): void {
        $request = [
            'session_id' => $this->f['ssB'], 'original_date' => '2026-10-05', 'original_start_time' => '15:00',
            'proposed_date' => '2026-11-20', 'proposed_start_time' => '15:00', 'proposed_end_time' => '16:30', 'reason' => 'uji', 'status' => 'PENDING',
        ];
        $location = [
            'session_id' => $this->f['ssB'], 'location_name' => 'Lokasi Uji', 'address' => 'Alamat dummy',
            'latitude' => -7.7, 'longitude' => 113.4, 'reason' => 'uji', 'status' => 'PENDING',
        ];
        $this->v['parent.reschedule'] = $this->insert('academic.reschedule_requests', $request + ['requested_by' => $this->f['puB'], 'requester_type' => 'PARENT', 'student_id' => $this->f['sB']]);
        $this->v['tentor.reschedule'] = $this->insert('academic.reschedule_requests', ['proposed_date' => '2026-11-21'] + $request + ['requested_by' => $this->f['tuB'], 'requester_type' => 'TENTOR']);
        $this->v['parent.location'] = $this->insert('academic.location_change_requests', $location + ['requested_by' => $this->f['puB'], 'requester_type' => 'PARENT', 'student_id' => $this->f['sB']]);
        $this->v['tentor.location'] = $this->insert('academic.location_change_requests', $location + ['requested_by' => $this->f['tuB'], 'requester_type' => 'TENTOR']);
        $this->v['registration'] = $this->insert('master.student_registration_requests', ['parent_id' => $this->f['pB'], 'full_name' => 'Calon Uji', 'status' => 'PENDING']);

        $this->v['exam'] = $this->insert('exam.exams', ['subject_id' => $this->f['subject'], 'title' => 'Ujian Uji', 'status' => 'PUBLISHED']);
        $this->insert('exam.exam_classes', ['exam_id' => $this->v['exam'], 'class_id' => $this->f['cB']], false);
        $this->v['result'] = $this->insert('exam.exam_results', ['exam_id' => $this->v['exam'], 'student_id' => $this->f['sB'], 'status' => 'IN_PROGRESS', 'started_at' => now()]);

        $this->v['payroll'] = $this->insert('finance.payrolls', ['payroll_no' => 'PRL-UJI-B', 'period_month' => 10, 'period_year' => 2026, 'payroll_date' => '2026-10-31', 'status' => 'PAID', 'total_amount' => 100000]);
        $this->insert('finance.payroll_details', ['payroll_id' => $this->v['payroll'], 'tentor_id' => $this->f['tB'], 'subtotal' => 100000]);
        $this->insert('finance.payroll_transfers', ['payroll_id' => $this->v['payroll'], 'tentor_id' => $this->f['tB'], 'transfer_date' => '2026-10-31']);

        $this->v['payment'] = $this->insert('finance.payments', ['payment_no' => 'PAY-UJI-B', 'student_id' => $this->f['sB'], 'payment_date' => '2026-10-10', 'payment_method' => 'TRANSFER', 'total_amount' => 100000, 'status' => 'PENDING']);
        $this->v['report'] = $this->insert('academic.progress_reports', ['student_id' => $this->f['sB'], 'class_id' => $this->f['cB'], 'period_month' => 10, 'period_year' => 2026, 'status' => 'PUBLISHED']);
        $this->v['activity'] = $this->insert('academic.session_activities', ['schedule_session_id' => $this->f['ssB'], 'activity_type' => 'DISCUSSION', 'title' => 'Aktivitas B', 'status' => 'READY']);

        $level = $this->insert('master.education_levels', ['level_code' => 'UJI', 'education_level' => 'UJI', 'grade_level' => '1', 'display_name' => 'Uji']);
        $curriculum = $this->insert('academic.curriculums', ['subject_id' => $this->f['subject'], 'title' => 'Kurikulum Uji', 'education_level_id' => $level]);
        $this->v['material'] = $this->insert('academic.materials', ['curriculum_id' => $curriculum, 'tentor_id' => $this->f['tB'], 'title' => 'Materi Uji', 'is_active' => true]);

        $this->v['notification'] = (string) Str::uuid();
        DB::table('public.notifications')->insert(['id' => $this->v['notification'], 'type' => 'uji', 'notifiable_type' => 'App\\Models\\Admin\\User',
            'notifiable_id' => $this->f['puB'], 'data' => json_encode(['title' => 'Uji']), 'created_at' => now(), 'updated_at' => now()]);
    }

    /** URI route => URI berisi ID milik B. */
    private function victimUri(string $uri): ?string {
        $id = match (true) {
            str_starts_with($uri, 'parent/invoices/') => $this->f['invB'],
            str_starts_with($uri, 'parent/payments/') => $this->v['payment'],
            str_starts_with($uri, 'parent/location-requests/') => $this->v['parent.location'],
            str_starts_with($uri, 'parent/reschedule-requests/') => $this->v['parent.reschedule'],
            str_starts_with($uri, 'parent/student-registrations/') => $this->v['registration'],
            str_starts_with($uri, 'parent/progress-reports/'), str_starts_with($uri, 'student/progress-reports/') => $this->v['report'],
            str_starts_with($uri, 'parent/sessions/'), str_starts_with($uri, 'student/sessions/'), str_starts_with($uri, 'tentor/sessions/') => $this->f['ssB'],
            str_starts_with($uri, 'student/exam-results/'), str_starts_with($uri, 'tentor/exam-results/') => $this->v['result'],
            str_starts_with($uri, 'student/exams/') => $this->v['exam'],
            str_starts_with($uri, 'tentor/honor/') => $this->v['payroll'],
            str_starts_with($uri, 'tentor/location-requests/') => $this->v['tentor.location'],
            str_starts_with($uri, 'tentor/reschedule-requests/') => $this->v['tentor.reschedule'],
            str_starts_with($uri, 'materials/') => $this->v['material'],
            str_starts_with($uri, 'notifications/') => $this->v['notification'],
            default => null,
        };
        if ($id === null) return null;

        $uri = str_replace('{activity}', $this->v['activity'], $uri);
        return preg_replace('/\{[^}]+\}/', $id, $uri);
    }

    /** Isi permintaan yang lolos validasi, agar penolakan benar-benar berasal dari cek kepemilikan. */
    private function payload(): array {
        return [
            'amount' => 100000, 'payment_date' => '2026-10-29', 'payment_channel' => 'BRI',
            'proof' => \Illuminate\Http\UploadedFile::fake()->create('bukti.pdf', 10, 'application/pdf'),
            'proposed_date' => '2026-11-20', 'proposed_start_time' => '15:00', 'reason' => 'Alasan pengujian', 'student_id' => $this->f['sB'],
            'location_name' => 'Lokasi Uji', 'address' => 'Alamat dummy', 'latitude' => -7.7, 'longitude' => 113.4,
            'status' => 'RECEIVED', 'note' => 'Catatan uji', 'activity_type' => 'DISCUSSION', 'title' => 'Uji', 'activities' => [],
            'attendances' => [['student_id' => $this->f['sB'], 'attendance_status' => 'HADIR']],
            'question_id' => (string) Str::uuid(), 'answer' => 'x',
            'new_status' => 'IZIN', 'type' => 'DISCUSSION', 'start_time' => '15:00', 'end_time' => '15:30',
            'activity_ids' => [$this->v['activity']], 'grades' => [['answer_id' => (string) Str::uuid(), 'score' => 10]],
        ];
    }

    private function snapshot(): array {
        $tables = ['academic.reschedule_requests', 'academic.location_change_requests', 'master.student_registration_requests',
            'exam.exam_results', 'finance.payments', 'finance.payroll_transfers', 'academic.session_activities',
            'academic.schedule_sessions', 'academic.student_attendances', 'public.notifications'];

        return array_combine($tables, array_map(
            fn($t) => md5(json_encode(DB::table($t)->orderBy('id')->get())), $tables));
    }

    public function test_setiap_route_portal_ber_id_menolak_data_milik_orang_lain(): void {
        \Illuminate\Support\Facades\Storage::fake('local');
        $before = $this->snapshot();
        $checked = 0;
        $unmapped = $leaks = [];

        foreach (Route::getRoutes()->getRoutes() as $route) {
            $uri = Str::after($route->uri(), 'api/');
            $user = collect(self::PREFIXES)->first(fn($u, $prefix) => str_starts_with($uri, $prefix));
            if (!$user || !str_contains($uri, '{')) continue;

            $method = collect($route->methods())->first(fn($m) => $m !== 'HEAD');
            $target = $this->victimUri($uri);
            if ($target === null) { $unmapped[] = "$method $uri"; continue; }

            $status = $this->api($method, '/' . $target, $this->tokenFor($this->f[$user]), $method === 'GET' ? [] : $this->payload())->getStatusCode();
            $checked++;
            if (!in_array($status, [403, 404], true)) $leaks[] = "$method $uri → $status";
        }

        $this->assertSame([], $unmapped, 'Route portal ber-ID yang belum dipetakan ke data korban');
        $this->assertSame([], $leaks, 'Route yang tidak menolak data milik orang lain');
        $this->assertGreaterThanOrEqual(35, $checked);
        $this->assertSame($before, $this->snapshot(), 'Data milik B berubah');
    }
}
