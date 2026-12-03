<?php

namespace Tests\Feature\Security;

use App\Models\Admin\User;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/**
 * Password sementara akun anak hanya tersimpan di notifikasi orang tua sampai anak berhasil login.
 */
class IssuedPasswordCleanupTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
    }

    /** @return array{email:string,password:string} */
    private function approveRegistration(string $name = 'Anak Baru'): array {
        $id = $this->insert('master.student_registration_requests', [
            'parent_id' => $this->f['pA'], 'full_name' => $name, 'gender' => 'L', 'status' => 'PENDING',
        ]);

        return $this->api('PATCH', "/admin/student-registrations/$id/approve", $this->tokenFor($this->f['admin']))
            ->assertOk()->json('credentials');
    }

    /** @return list<array> */
    private function parentNotices(): array {
        return User::findOrFail($this->f['puA'])->notifications()->get()->map(fn($n) => $n->data)->all();
    }

    private function noticeFor(string $email): array {
        return collect($this->parentNotices())->firstOrFail(fn($d) => ($d['details']['Email login'] ?? null) === $email);
    }

    public function test_password_dihapus_setelah_anak_berhasil_login(): void {
        $first = $this->approveRegistration('Anak Satu');
        $second = $this->approveRegistration('Anak Dua');

        $this->login($first['email'], $first['password'])->assertOk();

        $cleared = $this->noticeFor($first['email']);
        $this->assertArrayNotHasKey('Password sementara', $cleared['details']);
        $this->assertArrayHasKey('NIS', $cleared['details']);
        $this->assertStringContainsString('sudah dihapus', $cleared['message']);
        $this->assertStringNotContainsString($first['password'], json_encode($this->parentNotices()));
        // Anak lain belum login: passwordnya masih diperlukan orang tua
        $this->assertSame($second['password'], $this->noticeFor($second['email'])['details']['Password sementara']);
    }

    public function test_login_gagal_tidak_menghapus_password(): void {
        $c = $this->approveRegistration();

        $this->login($c['email'], 'salah-password')->assertUnauthorized();

        $this->assertSame($c['password'], $this->noticeFor($c['email'])['details']['Password sementara']);
    }

    public function test_login_berulang_tidak_mengubah_pesan_dua_kali(): void {
        $c = $this->approveRegistration();

        $this->login($c['email'], $c['password'])->assertOk();
        $message = $this->noticeFor($c['email'])['message'];
        $this->login($c['email'], $c['password'])->assertOk();

        $this->assertSame($message, $this->noticeFor($c['email'])['message']);
    }

    public function test_tetap_dihapus_bila_email_anak_sudah_diganti_admin(): void {
        $c = $this->approveRegistration();
        User::where('email', $c['email'])->update(['email' => 'baru@uji.test']);

        $this->login('baru@uji.test', $c['password'])->assertOk();

        $this->assertArrayNotHasKey('Password sementara', $this->noticeFor($c['email'])['details']);
    }
}
