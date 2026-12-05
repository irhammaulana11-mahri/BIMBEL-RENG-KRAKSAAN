<?php

namespace Tests\Feature\Academic;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Daftar jadwal tentor: riwayat 30 hari dan penanda absensi yang belum lengkap. */
class TentorScheduleListTest extends TestCase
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

    private function sesi(string $date, string $status = 'COMPLETED'): string
    {
        return $this->insert('academic.schedule_sessions', [
            'schedule_id' => $this->f['schA'], 'subject_id' => $this->f['subject'], 'tentor_id' => $this->f['tA'],
            'day_of_week' => 1, 'meeting_no' => random_int(2, 999), 'session_date' => $date,
            'start_time' => '15:00', 'end_time' => '16:30', 'status' => $status,
        ]);
    }

    private function list(array $query)
    {
        return collect($this->api('GET', '/tentor/schedules?' . http_build_query($query), $this->tokenFor($this->f['tuA']))->assertOk()->json('data'));
    }

    public function test_riwayat_berisi_30_hari_terakhir_dari_yang_terbaru(): void
    {
        $this->sesi('2026-10-06', 'SCHEDULED'); // hari ini: masih di Mendatang
        $this->sesi('2026-09-20');
        $this->sesi('2026-09-01'); // lebih dari 30 hari

        $this->assertSame(['2026-10-05', '2026-09-20'], $this->list(['filter_mode' => 'riwayat'])->pluck('session_date')->all());
    }

    public function test_penanda_absensi_belum_lengkap(): void
    {
        DB::table('academic.class_students')->insert([
            'id' => (string) Str::uuid(), 'class_id' => $this->f['cA'], 'student_id' => $this->f['sB'],
            'created_at' => now(), 'updated_at' => now(),
        ]);
        $future = $this->sesi('2026-10-08', 'SCHEDULED');
        $old = $this->sesi('2026-08-01'); // di luar jendela "Perlu Tindakan"

        $rows = $this->list(['filter_mode' => 'bulanan', 'month' => '2026-10'])->keyBy('id');
        $this->assertSame(1, $rows[$this->f['ssA']]['attendance_missing']);
        $this->assertSame(0, $rows[$future]['attendance_missing']);
        $this->assertSame(0, $this->list(['filter_mode' => 'bulanan', 'month' => '2026-08'])->keyBy('id')[$old]['attendance_missing']);
    }
}
