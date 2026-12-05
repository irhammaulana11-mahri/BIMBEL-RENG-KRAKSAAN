<?php

namespace Tests\Feature\Academic;

use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\BuildsReportData;
use Tests\TestCase;

/** Angka dashboard: kehadiran tanpa sesi yang belum dicatat, dan rapor terbit per semester. */
class DashboardNumbersTest extends TestCase
{
    use BuildsReportData;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpReportData();
    }

    private function detail(): TestResponse
    {
        return $this->as('admin', 'GET', '/admin/progress-reports/recap/detail?'.http_build_query(
            ['period' => '2026-10', 'class_id' => $this->f['cA'], 'student_id' => $this->f['sA']]
        ));
    }

    public function test_sesi_belum_dicatat_tidak_dihitung_tidak_hadir(): void
    {
        $this->classSession('2026-10-06', 'COMPLETED', 'ALPA');
        $this->classSession('2026-10-07', 'COMPLETED'); // belum dicatat

        // Fixture: 1 sesi HADIR, lalu 1 ALPA dan 1 belum dicatat
        $this->as('puA', 'GET', '/parent/dashboard')->assertOk()
            ->assertJsonPath('data.attendance.0.held', 3)
            ->assertJsonPath('data.attendance.0.recorded', 2)
            ->assertJsonPath('data.attendance.0.percentage', 50)
            ->assertJsonPath('data.summary.attendance_percentage', 50);

        $this->as('suA', 'GET', '/student/dashboard')->assertOk()
            ->assertJsonPath('data.attendance.held_sessions', 3)
            ->assertJsonPath('data.attendance.recorded_sessions', 2)
            ->assertJsonPath('data.attendance.percentage', 50);

        $this->detail()->assertJsonPath('data.attendance.recorded_sessions', 2)
            ->assertJsonPath('data.subjects.0.recorded_sessions', 2)
            ->assertJsonPath('data.subjects.0.attendance_percentage', 50);
    }

    public function test_belum_ada_absensi_sama_sekali_bukan_nol_persen(): void
    {
        DB::table('academic.student_attendances')->where('student_id', $this->f['sA'])->delete();

        $this->as('puA', 'GET', '/parent/dashboard')->assertOk()
            ->assertJsonPath('data.attendance.0.held', 1)
            ->assertJsonPath('data.attendance.0.recorded', 0)
            ->assertJsonPath('data.attendance.0.percentage', null)
            ->assertJsonPath('data.summary.attendance_percentage', null);
    }

    public function test_rapor_terbit_di_dashboard_admin_dihitung_per_semester(): void
    {
        $this->as('admin', 'GET', '/admin/dashboard')->assertOk()
            ->assertJsonPath('data.month_close.report_period', 'Semester Ganjil 2026/2027')
            ->assertJsonPath('data.month_close.reports_published', 0)
            ->assertJsonPath('data.month_close.reports_expected', 2);

        $this->as('admin', 'POST', '/admin/progress-reports/semester/publish', [
            'academic_year' => 2026, 'term' => 'GANJIL', 'class_id' => $this->f['cA'],
        ])->assertOk()->assertJsonPath('data.published', 1);

        $this->as('admin', 'GET', '/admin/dashboard')->assertJsonPath('data.month_close.reports_published', 1);
    }
}
