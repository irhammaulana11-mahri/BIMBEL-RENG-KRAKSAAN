<?php

namespace Tests\Feature\Academic;

use App\Services\Academic\ProgressReportService;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Penanda periode rapor: bulanan dan semester. */
class SemesterPeriodTest extends TestCase
{
    use BuildsAuditFixtures;

    public function test_bulan_dipetakan_ke_semester_yang_benar(): void
    {
        $this->assertSame([2026, 'GANJIL'], ProgressReportService::termOf(2026, 7));
        $this->assertSame([2026, 'GANJIL'], ProgressReportService::termOf(2026, 12));
        $this->assertSame([2026, 'GENAP'], ProgressReportService::termOf(2027, 1));
        $this->assertSame([2026, 'GENAP'], ProgressReportService::termOf(2027, 6));

        [$from, $to] = ProgressReportService::termRange(2026, 'GENAP');
        $this->assertSame(['2027-01-01', '2027-06-30'], [$from->toDateString(), $to->toDateString()]);
    }

    public function test_baris_bulanan_dan_semester_punya_keunikan_masing_masing(): void
    {
        $this->buildAuditFixtures();
        $key = ['student_id' => $this->f['sA'], 'class_id' => $this->f['cA'], 'period_year' => 2026];
        $this->insert('academic.progress_reports', $key + ['period_month' => 10]);
        $this->insert('academic.progress_reports', $key + ['period_type' => 'SEMESTER', 'term' => 'GANJIL']);
        $this->insert('academic.progress_reports', $key + ['period_type' => 'SEMESTER', 'term' => 'GENAP']);

        $this->expectException(QueryException::class);
        DB::transaction(fn () => $this->insert('academic.progress_reports', $key + ['period_type' => 'SEMESTER', 'term' => 'GANJIL']));
    }
}
