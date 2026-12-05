<?php

namespace Tests\Feature\Academic;

use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Menu Jadwal: ubah detail, pindah sesi, ubah pola, dan lokasi pola. */
class ScheduleAdminFixesTest extends TestCase
{
    use BuildsAuditFixtures;

    private string $location;
    private string $token;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        $this->token = $this->tokenFor($this->f['admin']);
        $this->location = $this->insert('academic.learning_locations', ['code' => 'JDW', 'location_name' => 'Gedung Jadwal', 'address' => 'x', 'latitude' => -7.7, 'longitude' => 113.4, 'radius_meter' => 100, 'is_active' => true]);
        $this->setSession('A', ['status' => 'SCHEDULED', 'session_date' => '2027-03-01', 'start_time' => '08:00', 'end_time' => '09:00', 'note' => 'lama']);
    }

    private function setSession(string $k, array $values): void
    {
        DB::table('academic.schedule_sessions')->where('id', $this->f["ss$k"])->update($values);
    }

    private function row(string $table, string $id): object
    {
        return DB::table($table)->where('id', $id)->first();
    }

    private function send(string $method, string $uri, array $data = [])
    {
        return $this->api($method, $uri, $this->token, $data);
    }

    private function wizard(array $values = [])
    {
        // Mapel baru: kelas A sudah punya pola untuk mapel fixture
        $subject = $this->insert('master.subjects', ['code' => 'W' . uniqid(), 'name' => 'Mapel Wizard']);
        $pattern = ['subject_id' => $subject, 'tentor_id' => $this->f['tA'], 'day_of_week' => 2, 'start_time' => '03:00', 'end_time' => '04:00'];
        $session = ['subject_id' => $subject, 'tentor_id' => $this->f['tA'], 'meeting_no' => 1, 'session_date' => '2027-03-02', 'start_time' => '03:00', 'end_time' => '04:00'];

        return $this->send('POST', '/admin/schedules/wizard', $values + ['class_id' => $this->f['cA'], 'location_id' => $this->location, 'patterns' => [$pattern], 'sessions' => [$session]]);
    }

    private function pattern(string $id, array $values = [])
    {
        return $this->send('PUT', "/admin/schedules/$id/pattern", $values + ['day_of_week' => 1, 'start_time' => '08:00', 'end_time' => '09:00', 'tentor_id' => $this->f['tA'], 'apply_method' => 'none']);
    }

    public function test_ubah_detail_sesi_tanpa_alasan_dan_catatan_bisa_dikosongkan(): void
    {
        $this->send('PUT', "/admin/schedules/sessions/{$this->f['ssA']}/details", ['room_name' => 'B2', 'meeting_url' => null, 'note' => null])->assertOk();

        $row = $this->row('academic.schedule_sessions', $this->f['ssA']);
        $this->assertSame('B2', $row->room_name);
        $this->assertNull($row->note);
    }

    public function test_sesi_selesai_tidak_bisa_diubah_atau_dipindah(): void
    {
        $this->setSession('A', ['status' => 'COMPLETED']);

        $this->send('PUT', "/admin/schedules/sessions/{$this->f['ssA']}/details", ['room_name' => 'B2'])->assertStatus(422);
        $this->send('PUT', "/admin/schedules/sessions/{$this->f['ssA']}/reschedule", ['session_date' => '2027-05-05', 'start_time' => '07:00', 'end_time' => '08:00', 'tentor_id' => $this->f['tA'], 'reason' => 'x'])
            ->assertStatus(422)->assertJsonPath('message', 'Hanya sesi yang belum dimulai yang dapat dipindah.');

        $this->assertSame('2027-03-01', $this->row('academic.schedule_sessions', $this->f['ssA'])->session_date);
    }

    public function test_pindah_ke_jam_bentrok_menyebut_sebabnya(): void
    {
        $this->setSession('B', ['status' => 'SCHEDULED', 'tentor_id' => $this->f['tA'], 'session_date' => '2027-03-08', 'start_time' => '08:00', 'end_time' => '09:00']);

        $response = $this->send('PUT', "/admin/schedules/sessions/{$this->f['ssA']}/reschedule", ['session_date' => '2027-03-08', 'start_time' => '08:30', 'end_time' => '09:30', 'tentor_id' => $this->f['tA'], 'reason' => 'x'])
            ->assertStatus(422);

        $this->assertStringContainsString('sudah mengajar', $response->json('message'));
    }

    public function test_daftar_sesi_dan_pola_menyertakan_id_tentor_dan_lokasi(): void
    {
        $this->setSession('A', ['location_id' => $this->location]);
        DB::table('academic.schedules')->where('id', $this->f['schA'])->update(['learning_location_id' => $this->location]);

        $session = collect($this->send('GET', '/admin/schedules/sessions?per_page=100')->assertOk()->json('data'))->firstWhere('id', $this->f['ssA']);
        $schedule = collect($this->send('GET', '/admin/schedules?per_page=100')->assertOk()->json('data'))->firstWhere('id', $this->f['schA']);

        $this->assertSame($this->f['tA'], $session['tentor_id']);
        $this->assertSame($this->location, $session['location_id']);
        $this->assertSame($this->f['tA'], $schedule['tentor_id']);
        $this->assertSame($this->location, $schedule['location_id']);
    }

    public function test_lokasi_pola_tersimpan_dari_wizard_dan_ubah_pola(): void
    {
        $this->wizard(['location_id' => $this->location])->assertCreated();
        $new = DB::table('academic.schedules')->where('start_time', '03:00')->first();
        $this->assertSame($this->location, $new->learning_location_id);

        $this->pattern($this->f['schA'], ['location_id' => $this->location, 'day_of_week' => 5])->assertOk();
        $this->assertSame($this->location, $this->row('academic.schedules', $this->f['schA'])->learning_location_id);
    }

    public function test_ubah_pola_tanpa_lokasi_tidak_menghapus_lokasi_sesi(): void
    {
        $this->setSession('A', ['location_id' => $this->location, 'room_name' => 'A1']);

        $this->pattern($this->f['schA'], ['apply_method' => 'uncompleted'])->assertOk();

        $row = $this->row('academic.schedule_sessions', $this->f['ssA']);
        $this->assertSame($this->location, $row->location_id);
        $this->assertSame('A1', $row->room_name);
    }

    public function test_pola_bentrok_ruang_ditolak_dengan_pesan(): void
    {
        DB::table('academic.schedules')->where('id', $this->f['schB'])->update(['is_active' => true, 'learning_location_id' => $this->location, 'room_name' => 'A1', 'day_of_week' => 5, 'start_time' => '10:00', 'end_time' => '11:00']);

        $response = $this->pattern($this->f['schA'], ['location_id' => $this->location, 'room_name' => 'A1', 'day_of_week' => 5, 'start_time' => '10:00', 'end_time' => '11:00'])
            ->assertStatus(422);

        $this->assertStringContainsString('Ruangan sudah digunakan', $response->json('message'));
    }

    public function test_lokasi_pola_lama_diisi_dari_sesinya(): void
    {
        $this->setSession('A', ['location_id' => $this->location]);

        (require database_path('migrations/2026_12_05_100000_backfill_schedule_locations.php'))->up();

        $this->assertSame($this->location, $this->row('academic.schedules', $this->f['schA'])->learning_location_id);
        $this->assertNull($this->row('academic.schedules', $this->f['schB'])->learning_location_id);
    }
}
