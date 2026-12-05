<?php

namespace Tests\Feature\Academic;

use App\Models\Admin\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Pengajuan pindah jadwal & lokasi: penutupan otomatis, usulan asli, dan data untuk daftar Admin. */
class RequestFlowTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        $this->at('2027-02-01 08:00');
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssA'])->update(['status' => 'SCHEDULED', 'session_date' => '2027-03-01', 'start_time' => '08:00', 'end_time' => '09:00']);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function at(string $time): void
    {
        Carbon::setTestNow(Carbon::parse($time, 'Asia/Jakarta'));
    }

    private function as_(string $key, string $method, string $uri, array $data = [])
    {
        $this->app['auth']->forgetGuards();

        return $this->api($method, $uri, $this->tokenFor($this->f[$key]), $data);
    }

    private function inbox(string $key, string $title): array
    {
        return User::findOrFail($this->f[$key])->notifications()->get()->map->data->where('title', $title)->values()->all();
    }

    private function tentorProposes(string $date = '2027-03-10', string $session = 'ssA', string $tentor = 'tuA'): string
    {
        $this->as_($tentor, 'POST', "/tentor/sessions/{$this->f[$session]}/reschedule-request", [
            'proposed_date' => $date, 'proposed_time' => '08:00', 'reason' => 'Ada acara',
        ])->assertSuccessful();

        return DB::table('academic.reschedule_requests')->where('session_id', $this->f[$session])->where('requested_by', $this->f[$tentor])->value('id');
    }

    private function parentProposes(): string
    {
        return $this->as_('puA', 'POST', "/parent/sessions/{$this->f['ssA']}/reschedule-requests", [
            'student_id' => $this->f['sA'], 'proposed_date' => '2027-03-11', 'proposed_start_time' => '08:00', 'reason' => 'Ujian sekolah',
        ])->assertSuccessful()->json('data.id');
    }

    private function parentProposesLocation(): string
    {
        return $this->as_('puA', 'POST', "/parent/sessions/{$this->f['ssA']}/location-requests", [
            'student_id' => $this->f['sA'], 'location_name' => 'Rumah nenek', 'address' => 'Jalan Uji 1', 'latitude' => -7.7, 'longitude' => 113.4, 'reason' => 'Menginap',
        ])->assertSuccessful()->json('data.id');
    }

    private function request(string $id, string $table = 'reschedule_requests'): object
    {
        return DB::table("academic.$table")->where('id', $id)->first();
    }

    public function test_pengaju_diberi_tahu_saat_sesi_dipindah_admin(): void
    {
        $id = $this->tentorProposes();

        $this->as_('admin', 'PUT', "/admin/schedules/sessions/{$this->f['ssA']}/reschedule", ['session_date' => '2027-03-09', 'start_time' => '10:00', 'end_time' => '11:00', 'tentor_id' => $this->f['tA'], 'reason' => 'Rapat'])->assertOk();

        $this->assertSame('REJECTED', $this->request($id)->status);
        $n = $this->inbox('tuA', 'Pengajuan ditutup');
        $this->assertCount(1, $n);
        $this->assertStringContainsString('Pengajuan pindah jadwal', $n[0]['message']);
        $this->assertSame('Sesi sudah dipindahkan oleh admin.', $n[0]['details']['Keterangan']);
        $this->assertSame('/tentor/schedules', $n[0]['link']);
    }

    public function test_batal_sesi_memberi_tahu_pengaju_jadwal_dan_lokasi(): void
    {
        $this->tentorProposes();
        $this->parentProposesLocation();

        $this->as_('admin', 'PUT', "/admin/schedules/sessions/{$this->f['ssA']}/cancel", ['reason' => 'Libur'])->assertOk();

        $this->assertCount(1, $this->inbox('tuA', 'Pengajuan ditutup'));
        $this->assertStringContainsString('pindah lokasi les', $this->inbox('puA', 'Pengajuan ditutup')[0]['message']);
    }

    public function test_pengajuan_lain_yang_gugur_karena_persetujuan_ikut_diberi_tahu(): void
    {
        $tentor = $this->tentorProposes();
        $parent = $this->parentProposes();

        $this->as_('admin', 'PATCH', "/admin/reschedule-requests/$tentor/approve")->assertOk();

        $this->assertSame('REJECTED', $this->request($parent)->status);
        $this->assertCount(1, $this->inbox('puA', 'Pengajuan ditutup'));
        $this->assertSame([], $this->inbox('tuA', 'Pengajuan ditutup'));
    }

    public function test_pengajuan_basi_ditutup_sekali_saat_daftar_dibuka(): void
    {
        $id = $this->tentorProposes();
        $this->at('2027-03-01 08:30');

        $this->as_('admin', 'GET', '/admin/reschedule-requests')->assertOk()->assertJsonCount(0, 'data')->assertJsonPath('pending.reschedule', 0);
        $this->as_('admin', 'GET', '/admin/reschedule-requests')->assertOk();

        $closed = $this->request($id);
        $this->assertSame(['REJECTED', null], [$closed->status, $closed->reviewed_by]);
        $this->assertSame('Sesi sudah berlangsung atau lewat sebelum pengajuan diputuskan.', $closed->review_note);
        $this->assertCount(1, $this->inbox('tuA', 'Pengajuan ditutup'));
    }

    public function test_penjadwal_menutup_pengajuan_sesuai_batas_masing_masing(): void
    {
        $move = $this->tentorProposes();
        $location = $this->parentProposesLocation();

        // Sesi sedang berjalan: jadwal tak bisa dipindah lagi, lokasi masih bisa sampai sesi selesai
        $this->at('2027-03-01 08:30');
        Artisan::call('requests:close-stale');
        $this->assertSame('REJECTED', $this->request($move)->status);
        $this->assertSame('PENDING', $this->request($location, 'location_change_requests')->status);

        $this->at('2027-03-01 09:30');
        Artisan::call('requests:close-stale');
        $this->assertSame('REJECTED', $this->request($location, 'location_change_requests')->status);
    }

    public function test_usulan_asli_disimpan_saat_admin_mengubah_jadwalnya(): void
    {
        $id = $this->tentorProposes();

        $this->as_('admin', 'PATCH', "/admin/reschedule-requests/$id/approve", ['session_date' => '2027-03-12', 'start_time' => '13:00', 'end_time' => '14:00'])->assertOk();

        $row = $this->as_('admin', 'GET', '/admin/reschedule-requests?status=APPROVED')->assertOk()->json('data.0');
        $this->assertSame(['2027-03-10', '08:00', '09:00'], [$row['requested_date'], $row['requested_start_time'], $row['requested_end_time']]);
        $this->assertSame(['2027-03-12', '13:00', true], [$row['proposed_date'], $row['proposed_start_time'], $row['adjusted']]);
        $this->assertSame(
            'Pengajuan pindah jadwal sesi Mapel Uji Kelas A disetujui dengan penyesuaian. Jadwal baru: Jum, 12 Mar 2027 jam 13:00 (usulan Anda: Rab, 10 Mar 2027 jam 08:00).',
            $this->inbox('tuA', 'Pengajuan disetujui')[0]['message'],
        );
    }

    public function test_daftar_menunggu_diurutkan_dari_sesi_terdekat_dengan_penanda(): void
    {
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssB'])->update(['status' => 'SCHEDULED', 'session_date' => '2027-02-02', 'start_time' => '07:00', 'end_time' => '08:00']);
        $later = $this->tentorProposes('2027-02-03');
        $sooner = $this->tentorProposes('2027-03-20', 'ssB', 'tuB');
        // Usulan sesi A (3 Feb) sudah lewat, sesinya sendiri (1 Mar) belum
        $this->at('2027-02-04 07:00');
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssB'])->update(['session_date' => '2027-02-05', 'start_time' => '06:00']);

        $response = $this->as_('admin', 'GET', '/admin/reschedule-requests')->assertOk();

        $this->assertSame([$sooner, $later], array_column($response->json('data'), 'id'));
        $this->assertSame([false, true], array_column($response->json('data'), 'proposal_passed'));
        $this->assertSame(1, $response->json('stats.urgent'));
        $this->assertSame($this->f['subject'], $response->json('data.1.session.subject_id'));
    }
}
