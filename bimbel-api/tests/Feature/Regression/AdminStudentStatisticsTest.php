<?php

namespace Tests\Feature\Regression;

use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Kartu halaman Murid menghitung seluruh murid, bukan hanya baris pada halaman tabel. */
class AdminStudentStatisticsTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
    }

    public function test_menghitung_seluruh_murid_aktif_dan_nonaktif(): void
    {
        DB::table('master.students')->where('id', $this->f['sA'])->update(['is_active' => false]);
        $total = DB::table('master.students')->count();
        $active = DB::table('master.students')->where('is_active', true)->count();

        $this->api('GET', '/admin/students/statistics', $this->tokenFor($this->f['admin']))
            ->assertOk()
            ->assertExactJson(['total' => $total, 'active' => $active, 'inactive' => $total - $active]);
    }

    public function test_hanya_untuk_admin(): void
    {
        $this->api('GET', '/admin/students/statistics', $this->tokenFor($this->f['puA']))->assertForbidden();
    }
}
