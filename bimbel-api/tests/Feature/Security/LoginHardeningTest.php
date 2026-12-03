<?php

namespace Tests\Feature\Security;

use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/**
 * BE-005: batas gagal login per IP lintas email (password spraying).
 * BE-006: akun dengan profil nonaktif tidak boleh bisa dibedakan dari password salah.
 */
class LoginHardeningTest extends TestCase
{
    use BuildsAuditFixtures;

    private const IP = '10.0.0.66';
    private const IP_LIMIT = 50;

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
    }

    private function spray(int $times, string $ip = self::IP): void {
        for ($i = 0; $i < $times; $i++) {
            $this->login("korban$i@uji.test", 'tebakan', $ip)->assertStatus(401);
        }
    }

    public function test_lima_puluh_gagal_dari_satu_ip_mengunci_semua_email(): void {
        $this->spray(self::IP_LIMIT);

        $this->login('admin@uji.test', self::PASSWORD, self::IP)
            ->assertStatus(429)
            ->assertHeader('Retry-After')
            ->assertJsonStructure(['message', 'retry_after']);
        // IP lain tidak terpengaruh
        $this->login('admin@uji.test', self::PASSWORD, '10.0.0.77')->assertOk();
    }

    public function test_di_bawah_batas_pengguna_lain_dari_ip_sama_tetap_bisa_masuk(): void {
        $this->spray(self::IP_LIMIT - 1);

        $this->login('admin@uji.test', self::PASSWORD, self::IP)->assertOk();
    }

    public function test_login_sukses_tidak_mereset_hitungan_ip(): void {
        // Penyerang yang punya satu akun sah tidak boleh bisa mengosongkan hitungan IP
        $this->spray(self::IP_LIMIT - 1);
        $this->login('tentorA@uji.test', self::PASSWORD, self::IP)->assertOk();
        $this->login('lagi@uji.test', 'tebakan', self::IP)->assertStatus(401);

        $this->login('admin@uji.test', self::PASSWORD, self::IP)->assertStatus(429);
    }

    public function test_kunci_ip_lepas_setelah_satu_menit(): void {
        $this->spray(self::IP_LIMIT);
        $this->travel(61)->seconds();

        $this->login('admin@uji.test', self::PASSWORD, self::IP)->assertOk();
    }

    public function test_profil_nonaktif_mendapat_jawaban_sama_dengan_password_salah(): void {
        DB::table('master.students')->where('id', $this->f['sA'])->update(['is_active' => false]);
        DB::table('master.tentors')->where('id', $this->f['tA'])->update(['is_active' => false]);

        foreach (['siswaA@uji.test', 'tentorA@uji.test'] as $email) {
            $wrong = $this->login($email, 'salah', '10.0.0.5')->assertStatus(401);
            $correct = $this->login($email, self::PASSWORD, '10.0.0.5')->assertStatus(401);

            $this->assertSame($wrong->json(), $correct->json(), $email);
        }
    }

    public function test_password_benar_pada_profil_nonaktif_tetap_dihitung_gagal(): void {
        DB::table('master.students')->where('id', $this->f['sA'])->update(['is_active' => false]);
        for ($i = 0; $i < 5; $i++) {
            $this->login('siswaA@uji.test', self::PASSWORD, self::IP)->assertStatus(401);
        }

        $this->login('siswaA@uji.test', self::PASSWORD, self::IP)->assertStatus(429);
    }
}
