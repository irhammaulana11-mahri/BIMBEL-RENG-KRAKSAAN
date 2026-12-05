<?php

namespace Tests\Feature\Academic;

use App\Models\Admin\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Lokasi les sementara: tampil di portal, dicabut Admin / karena ganti tanggal, dan data daftar Admin. */
class LocationRequestFlowTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        Carbon::setTestNow(Carbon::parse('2027-02-01 08:00', 'Asia/Jakarta'));
        $branch = $this->insert('academic.learning_locations', ['code' => 'LOK', 'location_name' => 'Cabang Uji', 'address' => 'x', 'latitude' => -7.7, 'longitude' => 113.4, 'radius_meter' => 100, 'is_active' => true]);
        DB::table('academic.schedules')->where('id', $this->f['schA'])->update(['learning_location_id' => $branch, 'is_active' => true]);
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssA'])->update(['status' => 'SCHEDULED', 'session_date' => '2027-03-01', 'start_time' => '08:00', 'end_time' => '09:00', 'location_id' => $branch]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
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

    // Titik 0,01 derajat lintang dari cabang: sekitar 1,1 km
    private function propose(): string
    {
        return $this->as_('puA', 'POST', "/parent/sessions/{$this->f['ssA']}/location-requests", [
            'student_id' => $this->f['sA'], 'location_name' => 'Rumah nenek', 'address' => 'Jalan Uji 1', 'latitude' => -7.71, 'longitude' => 113.4, 'reason' => 'Menginap',
        ])->assertSuccessful()->json('data.id');
    }

    private function approved(): string
    {
        $id = $this->propose();
        $this->as_('admin', 'PATCH', "/admin/location-requests/$id/approve")->assertOk();

        return $id;
    }

    private function studentSees(): ?string
    {
        return $this->as_('suA', 'GET', '/student/sessions?from=2027-03-01&to=2027-03-31')->assertOk()->json('data.0.location_name');
    }

    private function row(string $id): object
    {
        return DB::table('academic.location_change_requests')->where('id', $id)->first();
    }

    private function reschedule(string $date, string $start, string $end): void
    {
        $this->as_('admin', 'PUT', "/admin/schedules/sessions/{$this->f['ssA']}/reschedule", ['session_date' => $date, 'start_time' => $start, 'end_time' => $end, 'tentor_id' => $this->f['tA'], 'reason' => 'x'])->assertOk();
    }

    public function test_siswa_melihat_lokasi_sementara_yang_disetujui(): void
    {
        $this->assertSame('Cabang Uji', $this->studentSees());
        $this->approved();

        $this->assertSame('Lokasi sementara: Rumah nenek', $this->studentSees());
    }

    public function test_admin_mencabut_lokasi_dan_semua_yang_terkait_diberi_tahu(): void
    {
        $id = $this->approved();

        $this->as_('admin', 'PATCH', "/admin/location-requests/$id/revoke")->assertStatus(422)->assertJsonValidationErrors('review_note');
        $this->as_('admin', 'PATCH', "/admin/location-requests/$id/revoke", ['review_note' => 'Titik keliru'])->assertOk();

        $row = $this->row($id);
        $this->assertSame(['REJECTED', 'Titik keliru'], [$row->status, $row->review_note]);
        $this->assertNotNull($row->revoked_at);
        $this->assertTrue($this->as_('puA', 'GET', '/parent/schedules?from=2027-03-01&to=2027-03-31')->assertOk()->json('data.0.my_location_request.revoked'));
        $this->assertSame('Cabang Uji', $this->studentSees());
        $this->assertSame('Titik keliru', $this->inbox('puA', 'Lokasi sementara dicabut')[0]['details']['Keterangan']);
        foreach (['tuA', 'suA'] as $key) {
            $this->assertCount(1, $this->inbox($key, 'Lokasi les kembali'), $key);
        }
        $this->assertSame([], $this->inbox('puA', 'Lokasi les kembali'));
    }

    public function test_cabut_ditolak_untuk_yang_belum_disetujui_atau_sesi_sudah_lewat(): void
    {
        $pending = $this->propose();
        $this->as_('admin', 'PATCH', "/admin/location-requests/$pending/revoke", ['review_note' => 'abc'])->assertStatus(422);

        $this->as_('admin', 'PATCH', "/admin/location-requests/$pending/approve")->assertOk();
        Carbon::setTestNow(Carbon::parse('2027-03-01 10:00', 'Asia/Jakarta'));
        $this->as_('admin', 'PATCH', "/admin/location-requests/$pending/revoke", ['review_note' => 'abc'])->assertStatus(422);
        $this->assertSame('APPROVED', $this->row($pending)->status);
    }

    public function test_ganti_jam_tetap_memakai_lokasi_sementara(): void
    {
        $id = $this->approved();

        $this->reschedule('2027-03-01', '10:00', '11:00');

        $this->assertSame('APPROVED', $this->row($id)->status);
    }

    public function test_ganti_tanggal_mencabut_lokasi_sementara(): void
    {
        $id = $this->approved();

        $this->reschedule('2027-03-08', '08:00', '09:00');

        $row = $this->row($id);
        $this->assertSame(['REJECTED', 'Sesi dipindah ke tanggal lain. Ajukan lagi bila masih diperlukan.'], [$row->status, $row->review_note]);
        $this->assertCount(1, $this->inbox('puA', 'Lokasi sementara dicabut'));
        $this->assertCount(1, $this->inbox('tuA', 'Lokasi les kembali'));
        // Siswa sudah mendapat pemberitahuan pindah jadwal
        $this->assertSame([], $this->inbox('suA', 'Lokasi les kembali'));
    }

    public function test_daftar_admin_menyertakan_jarak_jumlah_siswa_dan_urutan_sesi(): void
    {
        $this->insert('academic.class_students', ['class_id' => $this->f['cA'], 'student_id' => $this->f['sB']]);
        $later = $this->propose();
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssB'])->update(['status' => 'SCHEDULED', 'session_date' => '2027-02-02', 'start_time' => '07:00', 'end_time' => '08:00']);
        $sooner = $this->as_('tuB', 'POST', "/tentor/sessions/{$this->f['ssB']}/location-request", [
            'location_name' => 'Balai desa', 'address' => 'x', 'latitude' => -7.7, 'longitude' => 113.4, 'reason' => 'Renovasi',
        ])->assertSuccessful()->json('data.id');

        $response = $this->as_('admin', 'GET', '/admin/location-requests')->assertOk();

        $this->assertSame([$sooner, $later], array_column($response->json('data'), 'id'));
        $this->assertSame(1, $response->json('stats.urgent'));
        $row = $response->json('data.1');
        $this->assertSame(2, $row['session']['students_count']);
        $this->assertEqualsWithDelta(1112, $row['distance_meter'], 5);
        $this->assertEquals([-7.7, 113.4], [$row['session']['current_latitude'], $row['session']['current_longitude']]);
        $this->assertNull($response->json('data.0.distance_meter'));

        $this->as_('admin', 'PATCH', "/admin/location-requests/$later/approve")->assertOk();
        $approved = $this->as_('admin', 'GET', '/admin/location-requests?status=APPROVED')->json('data.0');
        $this->assertSame([true, false], [$approved['can_revoke'], $approved['revoked']]);

        $this->assertSame(2, $this->as_('puA', 'GET', '/parent/schedules?from=2027-03-01&to=2027-03-31')->assertOk()->json('data.0.students_count'));
    }
}
