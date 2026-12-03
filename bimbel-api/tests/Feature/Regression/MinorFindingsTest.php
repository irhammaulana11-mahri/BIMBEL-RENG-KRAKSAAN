<?php

namespace Tests\Feature\Regression;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/**
 * BE-015 (404 notifikasi membocorkan nama kelas) dan BE-007 (token kedaluwarsa menumpuk).
 */
class MinorFindingsTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
    }

    public function test_notifikasi_tidak_ditemukan_tanpa_detail_internal(): void {
        config(['app.debug' => false]);
        $token = $this->tokenFor($this->f['puA']);

        $res = $this->api('PATCH', '/notifications/' . Str::uuid() . '/read', $token)->assertNotFound();
        $res->assertJsonPath('message', 'Notifikasi tidak ditemukan.');
        $this->assertStringNotContainsString('Illuminate', $res->getContent());
    }

    public function test_login_membuang_token_kedaluwarsa_milik_akun_itu_saja(): void {
        $this->login('ortuA@uji.test')->assertOk();
        $this->login('ortuB@uji.test')->assertOk();
        $this->travel(13)->hours();
        $this->login('ortuA@uji.test')->assertOk();
        // Perangkat kedua: token yang masih berlaku tidak dicabut
        $this->login('ortuA@uji.test')->assertOk();

        $count = fn(string $key) => DB::table('personal_access_tokens')->where('tokenable_id', $this->f[$key])->count();
        $this->assertSame(2, $count('puA'));
        $this->assertSame(1, $count('puB'));
    }
}
