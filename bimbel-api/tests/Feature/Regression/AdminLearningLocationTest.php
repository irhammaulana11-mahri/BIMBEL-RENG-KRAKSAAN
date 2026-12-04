<?php

namespace Tests\Feature\Regression;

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
}
