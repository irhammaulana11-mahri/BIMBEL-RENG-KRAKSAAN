<?php

namespace Tests\Feature\Academic;

use App\Models\Admin\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Notifikasi jadwal: batal & pindah ke orang tua/siswa/tentor, pengajuan masuk ke admin, keputusan ke pengaju. */
class ScheduleNotificationTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        Carbon::setTestNow(Carbon::parse('2027-02-01 08:00', 'Asia/Jakarta'));
        DB::table('academic.schedules')->whereIn('id', [$this->f['schA'], $this->f['schB']])->update(['is_active' => true, 'day_of_week' => 1, 'start_time' => '08:00', 'end_time' => '09:00']);
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssA'])->update(['status' => 'SCHEDULED', 'session_date' => '2027-03-01', 'start_time' => '08:00', 'end_time' => '09:00']);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function inbox(string $key, ?string $kind = null): array
    {
        return User::findOrFail($this->f[$key])->notifications()->get()
            ->map->data->when($kind, fn ($c) => $c->where('kind', $kind))->values()->all();
    }

    private function as_(string $key, string $method, string $uri, array $data = [])
    {
        $this->app['auth']->forgetGuards();

        return $this->api($method, $uri, $this->tokenFor($this->f[$key]), $data);
    }

    private function assertAudience(string $kind, array $links): void
    {
        foreach ($links as $key => $link) {
            $this->assertCount(1, $this->inbox($key, $kind), "$key harus menerima $kind");
            $this->assertSame($link, $this->inbox($key, $kind)[0]['link']);
        }
    }

    private const FAMILY_A = ['puA' => '/parent/schedule', 'suA' => '/student/learning', 'tuA' => '/tentor/schedules'];

    private function assertOthersQuiet(array $keys = ['puB', 'suB', 'tuB']): void
    {
        foreach ($keys as $key) {
            $this->assertSame([], $this->inbox($key), "$key tidak terkait");
        }
    }

    public function test_batal_sesi_memberi_tahu_orang_tua_siswa_dan_tentor_kelasnya(): void
    {
        $this->as_('admin', 'PUT', "/admin/schedules/sessions/{$this->f['ssA']}/cancel", ['reason' => 'Tentor sakit'])->assertOk();

        $this->assertAudience('session_cancelled', self::FAMILY_A);
        $n = $this->inbox('puA', 'session_cancelled')[0];
        $this->assertSame('Sesi Mapel Uji kelas Kelas A pada Sen, 1 Mar 2027 jam 08:00 dibatalkan.', $n['message']);
        $this->assertSame('Tentor sakit', $n['details']['Alasan']);
        $this->assertOthersQuiet();
    }

    public function test_pindah_sesi_memberi_tahu_juga_tentor_lama_dan_baru(): void
    {
        $this->as_('admin', 'PUT', "/admin/schedules/sessions/{$this->f['ssA']}/reschedule", [
            'session_date' => '2027-03-09', 'start_time' => '10:00', 'end_time' => '11:00', 'tentor_id' => $this->f['tB'], 'reason' => 'Rapat',
        ])->assertOk();

        $this->assertAudience('session_moved', self::FAMILY_A + ['tuB' => '/tentor/schedules']);
        $this->assertSame(
            'Sesi Mapel Uji kelas Kelas A pada Sen, 1 Mar 2027 jam 08:00 dipindah ke Sel, 9 Mar 2027 jam 10:00.',
            $this->inbox('suA', 'session_moved')[0]['message']
        );
        $this->assertOthersQuiet(['puB', 'suB']);
    }

    public function test_nonaktifkan_pola_mengirim_satu_ringkasan_per_orang(): void
    {
        $this->insert('academic.schedule_sessions', ['schedule_id' => $this->f['schA'], 'subject_id' => $this->f['subject'], 'tentor_id' => $this->f['tA'], 'meeting_no' => 2,
            'session_date' => '2027-03-08', 'day_of_week' => 1, 'start_time' => '08:00', 'end_time' => '09:00', 'status' => 'SCHEDULED']);

        $this->as_('admin', 'PUT', "/admin/schedules/{$this->f['schA']}/toggle-status", ['is_active' => false])->assertOk();

        $this->assertAudience('session_cancelled', self::FAMILY_A);
        $this->assertSame('2 sesi Mapel Uji kelas Kelas A mulai Sen, 1 Mar 2027 dibatalkan.', $this->inbox('puA')[0]['message']);
    }

    public function test_ubah_pola_mengirim_satu_ringkasan_dan_diam_bila_sesi_tidak_ikut(): void
    {
        $pattern = ['day_of_week' => 2, 'start_time' => '13:00', 'end_time' => '14:00', 'tentor_id' => $this->f['tA']];

        $this->as_('admin', 'PUT', "/admin/schedules/{$this->f['schA']}/pattern", $pattern + ['apply_method' => 'none'])->assertOk();
        $this->assertSame([], $this->inbox('puA'));

        $this->as_('admin', 'PUT', "/admin/schedules/{$this->f['schA']}/pattern", $pattern + ['apply_method' => 'uncompleted'])->assertOk();
        $this->assertAudience('session_moved', self::FAMILY_A);
        $this->assertSame('Jadwal Mapel Uji kelas Kelas A berubah: 1 sesi mulai Sel, 2 Mar 2027 jam 13:00.', $this->inbox('puA')[0]['message']);
    }

    private function submitReschedule(): string
    {
        $this->as_('tuA', 'POST', "/tentor/sessions/{$this->f['ssA']}/reschedule-request", [
            'proposed_date' => '2027-03-10', 'proposed_start_time' => '08:00', 'reason' => 'Ada acara',
        ])->assertSuccessful();

        return DB::table('academic.reschedule_requests')->where('session_id', $this->f['ssA'])->value('id');
    }

    public function test_pengajuan_pindah_masuk_ke_admin_dan_keputusan_ke_pengaju(): void
    {
        $id = $this->submitReschedule();
        $this->assertAudience('reschedule_requested', ['admin' => '/admin/reschedule-requests', 'super' => '/admin/reschedule-requests']);

        $this->as_('admin', 'PATCH', "/admin/reschedule-requests/$id/approve")->assertOk();

        // Pengaju menerima keputusan saja, bukan dua pemberitahuan
        $this->assertAudience('request_approved', ['tuA' => '/tentor/schedules']);
        $this->assertSame([], $this->inbox('tuA', 'session_moved'));
        $this->assertAudience('session_moved', ['puA' => '/parent/schedule', 'suA' => '/student/learning']);
    }

    public function test_pengajuan_ditolak_hanya_memberi_tahu_pengaju_beserta_alasan(): void
    {
        $id = $this->submitReschedule();

        $this->as_('admin', 'PATCH', "/admin/reschedule-requests/$id/reject", ['review_note' => 'Jadwal penuh'])->assertOk();

        $this->assertAudience('request_rejected', ['tuA' => '/tentor/schedules']);
        $this->assertSame('Jadwal penuh', $this->inbox('tuA', 'request_rejected')[0]['details']['Catatan admin']);
        $this->assertSame([], $this->inbox('puA'));
    }

    public function test_pindah_lokasi_masuk_ke_admin_dan_persetujuannya_sampai_ke_tentor(): void
    {
        $id = $this->as_('puA', 'POST', "/parent/sessions/{$this->f['ssA']}/location-requests", [
            'student_id' => $this->f['sA'], 'location_name' => 'Rumah nenek', 'address' => 'Jalan Uji 1', 'latitude' => -7.7, 'longitude' => 113.4, 'reason' => 'Menginap',
        ])->assertSuccessful()->json('data.id');
        $this->assertAudience('location_requested', ['admin' => '/admin/location-requests']);

        $this->as_('admin', 'PATCH', "/admin/location-requests/$id/approve")->assertOk();

        $this->assertAudience('request_approved', ['puA' => '/parent/schedule']);
        $this->assertAudience('session_moved', ['tuA' => '/tentor/schedules', 'suA' => '/student/learning']);
        $this->assertSame([], $this->inbox('puA', 'session_moved'));
    }
}
