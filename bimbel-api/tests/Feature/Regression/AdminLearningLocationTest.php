<?php

namespace Tests\Feature\Regression;

use App\Models\Academic\ScheduleSession;
use App\Services\Academic\AttendanceService;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Menu lokasi: jumlah pemakaian tiap lokasi dan pesan validasi form. */
class AdminLearningLocationTest extends TestCase
{
    use BuildsAuditFixtures;

    private string $location;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        $this->location = $this->insert('academic.learning_locations', [
            'code' => 'UJI-LOK', 'location_name' => 'Gedung Uji', 'address' => 'Jalan Uji',
            'latitude' => -7.75, 'longitude' => 113.41, 'radius_meter' => 100, 'is_active' => true,
        ]);
    }

    public function test_daftar_lokasi_menyertakan_jumlah_kelas_dan_jadwal_aktif(): void
    {
        // Kelas A terikat langsung dan jadwalnya di sini; kelas B hanya lewat jadwal nonaktif
        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['learning_location_id' => $this->location]);
        DB::table('academic.schedules')->where('id', $this->f['schA'])->update(['learning_location_id' => $this->location, 'is_active' => true]);
        DB::table('academic.schedules')->where('id', $this->f['schB'])->update(['learning_location_id' => $this->location, 'is_active' => false]);
        $token = $this->tokenFor($this->f['admin']);

        $this->api('GET', '/admin/locations?keyword=UJI-LOK', $token)->assertOk()
            ->assertJsonPath('data.0.classes_count', 2)
            ->assertJsonPath('data.0.active_schedules_count', 1);

        // Panel detail dibuka lewat show; angkanya harus sama dengan tabel
        $this->api('GET', "/admin/locations/{$this->location}", $token)->assertOk()
            ->assertJsonPath('data.classes_count', 2)
            ->assertJsonPath('data.active_schedules_count', 1);
    }

    public function test_pesan_validasi_lokasi_berbahasa_indonesia(): void
    {
        $this->api('POST', '/admin/locations', $this->tokenFor($this->f['admin']), [
            'code' => 'UJI-LOK', 'location_name' => 'Gedung Lain', 'address' => '',
            'latitude' => 200, 'longitude' => 'x', 'radius_meter' => 2000, 'description' => str_repeat('a', 151),
        ])->assertStatus(422)
            ->assertJsonPath('errors.code.0', 'Kode lokasi sudah digunakan.')
            ->assertJsonPath('errors.address.0', 'Alamat wajib diisi.')
            ->assertJsonPath('errors.latitude.0', 'Latitude harus di antara -90 dan 90.')
            ->assertJsonPath('errors.longitude.0', 'Longitude harus berupa angka.')
            ->assertJsonPath('errors.radius_meter.0', 'Radius absensi harus di antara 5 dan 1000 meter.')
            ->assertJsonPath('errors.description.0', 'Catatan maksimal 150 karakter.');
    }

    public function test_statistik_absen_tetap_terhitung_setelah_lokasi_diganti_nama(): void
    {
        DB::table('academic.schedules')->where('id', $this->f['schA'])->update(['learning_location_id' => $this->location]);

        $attendance = app(AttendanceService::class)->checkInTentor(
            ScheduleSession::findOrFail($this->f['ssA']), ['latitude' => -7.75, 'longitude' => 113.41]
        );
        $this->assertSame($this->location, $attendance->target_location_id);

        DB::table('academic.learning_locations')->where('id', $this->location)->update(['location_name' => 'Nama Baru']);

        $this->assertSame(1, $this->gpsCheckins());
    }

    public function test_absen_lama_dikaitkan_lewat_nama_atau_titik_yang_sama(): void
    {
        // Satu bernama sama, satu dicatat sebelum ganti nama (titik sama), satu di rumah siswa pada titik itu
        $byName = $this->oldCheckin($this->f['ssA'], $this->f['tA'], 'Gedung Uji', -7.70);
        $byPoint = $this->oldCheckin($this->f['ssB'], $this->f['tB'], 'Nama Lama', -7.75);
        $home = $this->oldCheckin($this->f['ssA'], $this->f['tB'], 'Rumah Siswa A', -7.75);

        (require database_path('migrations/2026_12_05_000000_add_target_location_to_tentor_attendances.php'))->backfill();

        $linked = DB::table('academic.tentor_attendances')->pluck('target_location_id', 'id');
        $this->assertSame($this->location, $linked[$byName]);
        $this->assertSame($this->location, $linked[$byPoint]);
        $this->assertNull($linked[$home]);
        $this->assertSame(2, $this->gpsCheckins());
    }

    private function oldCheckin(string $session, string $tentor, string $label, float $latitude): string
    {
        return $this->insert('academic.tentor_attendances', [
            'session_id' => $session, 'tentor_id' => $tentor, 'attendance_status' => 'HADIR',
            'target_label' => $label, 'target_latitude' => $latitude, 'target_longitude' => 113.41,
            'checkin_latitude' => $latitude, 'checkin_longitude' => 113.41,
        ]);
    }

    private function gpsCheckins(): int
    {
        return $this->api('GET', "/admin/locations/{$this->location}/overview", $this->tokenFor($this->f['admin']))
            ->assertOk()->json('data.statistics.gps_checkins');
    }
}
