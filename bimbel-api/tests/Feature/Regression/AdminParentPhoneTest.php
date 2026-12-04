<?php

namespace Tests\Feature\Regression;

use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Admin dapat mengubah nomor HP orang tua; nomor tersimpan di akun (master.users). */
class AdminParentPhoneTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
    }

    private function update(array $data)
    {
        return $this->api('PUT', "/admin/parents/{$this->f['pA']}", $this->tokenFor($this->f['admin']),
            ['full_name' => 'Ortu A'] + $data);
    }

    private function phone(): ?string
    {
        return DB::table('master.users')->where('id', $this->f['puA'])->value('phone');
    }

    public function test_nomor_hp_tersimpan_di_akun_orang_tua(): void
    {
        $this->update(['phone' => '081234500001'])->assertOk()->assertJsonPath('data.user.phone', '081234500001');
        $this->assertSame('081234500001', $this->phone());

        // Menyimpan ulang nomor sendiri tidak dianggap bentrok; tanpa field phone nomor tidak berubah
        $this->update(['phone' => '081234500001'])->assertOk();
        $this->update([])->assertOk();
        $this->assertSame('081234500001', $this->phone());
    }

    public function test_nomor_milik_akun_lain_atau_tidak_valid_ditolak(): void
    {
        DB::table('master.users')->where('id', $this->f['puB'])->update(['phone' => '081234500002']);

        $this->update(['phone' => '081234500002'])->assertStatus(422)
            ->assertJsonPath('errors.phone.0', 'Nomor HP sudah dipakai akun lain.');
        $this->update(['phone' => 'abc'])->assertStatus(422);
        $this->update(['phone' => ''])->assertStatus(422);
        $this->assertNull($this->phone());
    }
}
