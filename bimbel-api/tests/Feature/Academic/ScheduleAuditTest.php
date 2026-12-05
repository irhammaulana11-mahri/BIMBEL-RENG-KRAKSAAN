<?php

namespace Tests\Feature\Academic;

use App\Models\Admin\User;
use App\Notifications\PortalNotification;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Menu Jadwal: pola tambahan, tanggal lampau, lokasi kelas reguler, notifikasi hapus pola, dan tanggal lampau saat memindah. */
class ScheduleAuditTest extends TestCase
{
    use BuildsAuditFixtures;

    private string $token;

    private string $location;

    private string $second;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        Carbon::setTestNow(Carbon::parse('2027-02-01 08:00', 'Asia/Jakarta'));
        $this->token = $this->tokenFor($this->f['admin']);
        $this->location = $this->insert('academic.learning_locations', ['code' => 'AUD', 'location_name' => 'Gedung', 'address' => 'x', 'latitude' => -7.7, 'longitude' => 113.4, 'radius_meter' => 100, 'is_active' => true]);
        $this->second = $this->insert('master.subjects', ['code' => 'UJI2', 'name' => 'Mapel Dua']);
        foreach ([$this->f['subject'], $this->second] as $i => $subject) {
            $this->insert('academic.class_subjects', ['class_id' => $this->f['cA'], 'subject_id' => $subject, 'tentor_id' => $this->f['tA'], 'meeting_target' => 4, 'display_order' => $i + 1]);
        }
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function wizard(string $subject, array $values = [], string $date = '2027-04-02')
    {
        $slot = ['subject_id' => $subject, 'tentor_id' => $this->f['tA'], 'start_time' => '10:00', 'end_time' => '11:00'];

        return $this->api('POST', '/admin/schedules/wizard', $this->token, $values + [
            'class_id' => $this->f['cA'], 'location_id' => $this->location,
            'patterns' => [$slot + ['day_of_week' => 5]],
            'sessions' => [$slot + ['meeting_no' => 1, 'session_date' => $date]],
        ]);
    }

    private function unscheduled(string $query = ''): array
    {
        return $this->api('GET', "/admin/classes/unscheduled{$query}", $this->token)->assertOk()->json('data');
    }

    public function test_kelas_dengan_mapel_belum_berpola_tetap_ditawarkan(): void
    {
        $class = collect($this->unscheduled())->firstWhere('id', $this->f['cA']);

        $this->assertNotNull($class);
        $this->assertSame([$this->f['subject']], $class['scheduled_subject_ids']);
        // Kelas B hanya punya pola tanpa mapel tersisa
        $this->assertNull(collect($this->unscheduled())->firstWhere('id', $this->f['cB']));
    }

    public function test_pencarian_tidak_meloloskan_kelas_yang_sudah_lengkap(): void
    {
        DB::table('academic.classes')->where('id', $this->f['cB'])->update(['code' => 'LENGKAP']);

        $this->assertSame([], $this->unscheduled('?keyword=LENGKAP'));
    }

    public function test_wizard_menambah_pola_mapel_lain_tapi_menolak_mapel_yang_sudah_berpola(): void
    {
        $response = $this->wizard($this->f['subject'])->assertStatus(422);
        $this->assertStringContainsString('sudah punya pola', $response->json('message'));

        $this->wizard($this->second)->assertCreated();
        $this->assertSame(2, DB::table('academic.schedules')->where('class_id', $this->f['cA'])->count());
    }

    public function test_pindah_jadwal_menolak_tanggal_yang_sudah_lewat(): void
    {
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssA'])->update(['status' => 'SCHEDULED']);
        $data = ['session_date' => '2027-01-29', 'start_time' => '07:00', 'end_time' => '08:00', 'tentor_id' => $this->f['tA'], 'reason' => 'x'];
        $before = DB::table('academic.schedule_sessions')->where('id', $this->f['ssA'])->value('session_date');

        $this->api('POST', '/admin/schedules/sessions/validate-reschedule', $this->token, $data + ['schedule_session_id' => $this->f['ssA']])
            ->assertStatus(422)->assertJsonPath('errors.session_date.0', 'Tanggal baru tidak boleh sudah lewat.');
        $this->api('PUT', "/admin/schedules/sessions/{$this->f['ssA']}/reschedule", $this->token, $data)
            ->assertStatus(422)->assertJsonPath('errors.session_date.0', 'Tanggal baru tidak boleh sudah lewat.');
        $this->assertSame($before, DB::table('academic.schedule_sessions')->where('id', $this->f['ssA'])->value('session_date'));

        // Hari ini masih boleh
        $this->api('PUT', "/admin/schedules/sessions/{$this->f['ssA']}/reschedule", $this->token, ['session_date' => '2027-02-01'] + $data)->assertOk();
    }

    public function test_ubah_pola_menolak_tanggal_berlaku_yang_sudah_lewat(): void
    {
        $data = ['day_of_week' => 2, 'start_time' => '07:00', 'end_time' => '08:00', 'tentor_id' => $this->f['tA'], 'apply_method' => 'date'];

        $this->api('PUT', "/admin/schedules/{$this->f['schA']}/pattern", $this->token, $data + ['apply_date' => '2027-01-31'])
            ->assertStatus(422)->assertJsonPath('errors.apply_date.0', 'Tanggal berlaku tidak boleh sudah lewat.');
        $this->api('PUT', "/admin/schedules/{$this->f['schA']}/pattern", $this->token, $data + ['apply_date' => '2027-02-01'])->assertOk();
    }

    public function test_wizard_menolak_tanggal_yang_sudah_lewat(): void
    {
        $this->wizard($this->second, [], '2027-01-29')->assertStatus(422)->assertJsonValidationErrors('sessions.0.session_date');
        $this->wizard($this->second, [], '2027-02-05')->assertCreated();
    }

    public function test_kelas_reguler_wajib_berlokasi_kelas_online_tidak(): void
    {
        $this->wizard($this->second, ['location_id' => null])->assertStatus(422)->assertJsonValidationErrors('location_id');

        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['class_type' => 'ONLINE']);
        $this->wizard($this->second, ['location_id' => null])->assertCreated();
    }

    public function test_hapus_pola_memberi_tahu_peserta_tentang_sesi_mendatang(): void
    {
        DB::table('academic.schedules')->where('id', $this->f['schA'])->update(['is_active' => true]);
        $this->wizard($this->second)->assertCreated();
        $schedule = DB::table('academic.schedules')->where('class_id', $this->f['cA'])->where('subject_id', $this->second)->value('id');
        Notification::fake();

        $this->api('DELETE', "/admin/schedules/{$schedule}", $this->token)->assertOk();

        foreach (['suA', 'puA', 'tuA'] as $who) {
            Notification::assertSentTo(User::find($this->f[$who]), PortalNotification::class, fn ($n, $channels, $user) => $n->toArray($user)['kind'] === 'session_cancelled');
        }
        $this->assertFalse(DB::table('academic.schedules')->where('id', $schedule)->exists());
    }
}
