<?php

namespace Tests\Feature\Academic;

use App\Models\Admin\User;
use App\Notifications\PortalNotification;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Riwayat pindah sesi, jadwal portal tentor, dan penyebutan kelas di notifikasi. */
class ScheduleHistoryTest extends TestCase
{
    use BuildsAuditFixtures;

    private string $token;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        Carbon::setTestNow(Carbon::parse('2027-02-01 08:00', 'Asia/Jakarta'));
        $this->token = $this->tokenFor($this->f['admin']);
        DB::table('academic.schedules')->where('id', $this->f['schA'])->update(['is_active' => true]);
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssA'])->update(['status' => 'SCHEDULED', 'session_date' => '2027-03-01', 'start_time' => '08:00', 'end_time' => '09:00']);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function timeline(): array
    {
        return $this->api('GET', "/admin/schedules/sessions/{$this->f['ssA']}/overview", $this->token)->assertOk()->json('data.timeline');
    }

    private function move(string $date, string $reason = 'Rapat')
    {
        return $this->api('PUT', "/admin/schedules/sessions/{$this->f['ssA']}/reschedule", $this->token,
            ['session_date' => $date, 'start_time' => '10:00', 'end_time' => '11:00', 'tentor_id' => $this->f['tA'], 'reason' => $reason]);
    }

    public function test_riwayat_mencatat_setiap_pindah_beserta_jadwal_lamanya(): void
    {
        $this->move('2027-03-09')->assertOk();
        Carbon::setTestNow(Carbon::parse('2027-02-01 09:00', 'Asia/Jakarta'));
        $this->move('2027-03-10', 'Tentor sakit')->assertOk();

        $moves = collect($this->timeline())->where('title', 'Sesi dipindah')->values();

        $this->assertSame([
            'Sen, 1 Mar 2027 08:00 → Sel, 9 Mar 2027 10:00 • Rapat',
            'Sel, 9 Mar 2027 10:00 → Rab, 10 Mar 2027 10:00 • Tentor sakit',
        ], $moves->pluck('detail')->all());
    }

    public function test_ubah_pola_yang_menggeser_sesi_ikut_tercatat(): void
    {
        $this->api('PUT', "/admin/schedules/{$this->f['schA']}/pattern", $this->token,
            ['day_of_week' => 2, 'start_time' => '13:00', 'end_time' => '14:00', 'tentor_id' => $this->f['tA'], 'apply_method' => 'uncompleted'])->assertOk();

        $this->assertSame(['Sen, 1 Mar 2027 08:00 → Sel, 2 Mar 2027 13:00 • Pola jadwal diubah'],
            collect($this->timeline())->where('title', 'Sesi dipindah')->pluck('detail')->values()->all());
    }

    public function test_notifikasi_tidak_mengulang_kata_kelas(): void
    {
        Notification::fake();

        $this->api('PUT', "/admin/schedules/sessions/{$this->f['ssA']}/cancel", $this->token, ['reason' => 'Libur'])->assertOk();

        $parent = User::find($this->f['puA']);
        Notification::assertSentTo($parent, PortalNotification::class,
            fn ($n) => $n->toArray($parent)['message'] === 'Sesi Mapel Uji Kelas A pada Sen, 1 Mar 2027 jam 08:00 dibatalkan.');
    }

    public function test_jadwal_tentor_punya_daftar_mendatang_berbahasa_indonesia(): void
    {
        $far = $this->insert('academic.schedule_sessions', ['schedule_id' => $this->f['schA'], 'subject_id' => $this->f['subject'], 'tentor_id' => $this->f['tA'], 'meeting_no' => 2,
            'session_date' => '2027-04-05', 'day_of_week' => 1, 'start_time' => '08:00', 'end_time' => '09:00', 'status' => 'SCHEDULED']);

        $rows = $this->api('GET', '/tentor/schedules?filter_mode=mendatang', $this->tokenFor($this->f['tuA']))->assertOk()->json('data');
        $rows = $rows['data'] ?? $rows;

        // 30 hari ke depan: 1 Mar masuk, 5 Apr belum
        $this->assertSame([$this->f['ssA']], array_column($rows, 'id'));
        $this->assertSame('Senin, 01 Maret 2027', $rows[0]['formatted_date']);
        $this->assertNotContains($far, array_column($rows, 'id'));
    }
}
