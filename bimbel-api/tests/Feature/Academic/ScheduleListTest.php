<?php

namespace Tests\Feature\Academic;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Daftar agenda sesi: saringan periode, urutan, status, dan ringkasan kartu. */
class ScheduleListTest extends TestCase
{
    use BuildsAuditFixtures;

    private string $token;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        Carbon::setTestNow(Carbon::parse('2027-03-03 08:00', 'Asia/Jakarta')); // Rabu
        $this->token = $this->tokenFor($this->f['admin']);
        // ssA: Senin lalu (selesai); ssB: hari ini; tambahan: Senin depan dan bulan depan (batal)
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssA'])->update(['session_date' => '2027-03-01']);
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssB'])->update(['session_date' => '2027-03-03', 'status' => 'IN_PROGRESS']);
        foreach ([[2, '2027-03-08', 'SCHEDULED'], [3, '2027-04-05', 'CANCELLED']] as [$no, $date, $status]) {
            $this->insert('academic.schedule_sessions', ['schedule_id' => $this->f['schA'], 'subject_id' => $this->f['subject'], 'tentor_id' => $this->f['tA'],
                'meeting_no' => $no, 'session_date' => $date, 'day_of_week' => 1, 'start_time' => '15:00', 'end_time' => '16:00', 'status' => $status]);
        }
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function dates(string $query): array
    {
        return array_column($this->api('GET', "/admin/schedules/sessions?$query", $this->token)->assertOk()->json('data'), 'session_date');
    }

    public function test_menyaring_rentang_tanggal(): void
    {
        $this->assertSame(['2027-03-03', '2027-03-08', '2027-04-05'], $this->dates('date_from=2027-03-03'));
        $this->assertSame(['2027-03-01', '2027-03-03'], $this->dates('date_from=2027-03-01&date_to=2027-03-07'));
    }

    public function test_riwayat_diurutkan_dari_yang_terbaru(): void
    {
        $this->assertSame(['2027-03-03', '2027-03-01'], $this->dates('date_to=2027-03-03&order=desc'));
    }

    public function test_status_berlangsung_bisa_disaring(): void
    {
        $this->assertSame(['2027-03-03'], $this->dates('status=IN_PROGRESS'));
    }

    public function test_menolak_tanggal_dan_urutan_yang_tidak_sah(): void
    {
        $this->api('GET', '/admin/schedules/sessions?date_from=kemarin', $this->token)->assertStatus(422);
        $this->api('GET', '/admin/schedules/sessions?order=acak', $this->token)->assertStatus(422);
    }

    public function test_ringkasan_menghitung_sesi_dan_pola(): void
    {
        DB::table('academic.schedules')->where('id', $this->f['schA'])->update(['is_active' => true]);
        $this->insert('academic.reschedule_requests', ['session_id' => $this->f['ssA'], 'requested_by' => $this->f['tuA'], 'requester_type' => 'TENTOR',
            'original_date' => '2027-03-01', 'original_start_time' => '15:00', 'proposed_date' => '2027-03-10', 'proposed_start_time' => '08:00', 'proposed_end_time' => '09:00', 'reason' => 'x', 'status' => 'PENDING']);

        // Minggu ini = Senin 1 s.d. Minggu 7 Maret; sesi batal tidak dihitung
        $this->api('GET', '/admin/schedules/summary', $this->token)->assertOk()->assertJsonPath('data', [
            'today' => 1, 'week' => 2, 'active_patterns' => 1, 'pending_requests' => 1,
        ]);
    }
}
