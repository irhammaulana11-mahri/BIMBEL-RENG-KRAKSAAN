<?php

namespace Tests\Feature\Academic;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Dashboard tentor: pekerjaan diringkas per jenis dan sesi berikutnya setelah hari ini. */
class TentorDashboardSummaryTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        Carbon::setTestNow(Carbon::parse('2026-10-06 08:00', 'Asia/Jakarta'));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function dashboard(): array
    {
        return $this->api('GET', '/tentor/dashboard', $this->tokenFor($this->f['tuA']))->assertOk()->json('data');
    }

    public function test_perlu_perhatian_diringkas_per_jenis_termasuk_yang_nol(): void
    {
        DB::table('academic.class_students')->insert([
            'id' => (string) Str::uuid(), 'class_id' => $this->f['cA'], 'student_id' => $this->f['sB'],
            'created_at' => now(), 'updated_at' => now(),
        ]);

        $summary = collect($this->dashboard()['attention_summary'])->keyBy('key');

        $this->assertSame(['stuck', 'attendance', 'material', 'essays', 'notes'], $summary->keys()->all());
        $this->assertSame(1, $summary['attendance']['count']);
        $this->assertSame("/tentor/sessions/{$this->f['ssA']}/workspace", $summary['attendance']['link']);
        $this->assertSame(0, $summary['essays']['count']);
        $this->assertSame('/tentor/evaluations', $summary['essays']['link']);
        // Hanya Siswa A yang sudah mengikuti sesi bulan ini; Siswa B baru masuk sesudahnya
        $this->assertSame(1, $summary['notes']['count']);
    }

    public function test_sesi_berikutnya_setelah_hari_ini(): void
    {
        $this->assertNull($this->dashboard()['following_session']);

        $this->insert('academic.schedule_sessions', [
            'schedule_id' => $this->f['schA'], 'subject_id' => $this->f['subject'], 'tentor_id' => $this->f['tA'],
            'day_of_week' => 4, 'meeting_no' => 2, 'session_date' => '2026-10-08',
            'start_time' => '15:00', 'end_time' => '16:30', 'status' => 'SCHEDULED',
        ]);

        $next = $this->dashboard()['following_session'];
        $this->assertSame('2026-10-08', $next['session_date']);
        $this->assertSame('15:00', $next['start_time']);
        $this->assertSame('Kelas A', $next['class_name']);
    }
}
