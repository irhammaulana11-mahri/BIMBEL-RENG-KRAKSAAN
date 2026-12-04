<?php

namespace Tests\Feature\Regression;

use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Tanggal bergabung tentor tidak boleh tertukar dengan tanggal data dibuat. */
class AdminTentorJoiningDateTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        DB::table('master.tentors')->where('id', $this->f['tA'])->update(['joining_date' => '2024-02-01']);
    }

    public function test_menyimpan_ulang_profil_mempertahankan_tanggal_bergabung(): void
    {
        $token = $this->tokenFor($this->f['admin']);
        $uri = "/admin/tentors/{$this->f['tA']}";

        // Form ubah mengisi nilainya dari respons ini, lalu mengirimnya kembali
        $shown = $this->api('GET', $uri, $token)->assertOk()->json('data.joining_date');
        $this->assertSame('2024-02-01', $shown);

        $this->api('PUT', $uri, $token, [
            'name' => 'Tentor A', 'email' => 'tentora@uji.test', 'phone' => '081200000001', 'nik' => '3513000000000001',
            'gender' => 'L', 'birth_date' => '1995-01-01', 'education' => 'S1', 'specialization' => 'UMUM',
            'joining_date' => $shown,
        ])->assertOk()->assertJsonPath('data.joining_date', '2024-02-01');

        $this->assertSame('2024-02-01', DB::table('master.tentors')->where('id', $this->f['tA'])->value('joining_date'));
    }
}
