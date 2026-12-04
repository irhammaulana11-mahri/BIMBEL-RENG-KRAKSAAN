<?php

namespace Tests\Feature\Regression;

use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Menu kelas: filter progres dan jenjang di tabel, angka sesi bulan ini di panel detail. */
class AdminClassViewTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['status' => 'SELESAI', 'education_level' => 'SD']);
        DB::table('academic.classes')->where('id', $this->f['cB'])->update(['status' => null, 'education_level' => 'SMP']);
    }

    public function test_tabel_menyaring_progres_dan_jenjang(): void
    {
        $token = $this->tokenFor($this->f['admin']);
        $ids = fn(string $query) => collect($this->api('GET', "/admin/classes?per_page=200&{$query}", $token)->assertOk()->json('data'))
            ->pluck('id')->intersect([$this->f['cA'], $this->f['cB']])->values()->all();

        $this->assertSame([$this->f['cA']], $ids('progress=finished'));
        // Status kosong dianggap masih berjalan
        $this->assertSame([$this->f['cB']], $ids('progress=running'));
        $this->assertSame([$this->f['cB']], $ids('education_level=SMP'));
    }

    public function test_panel_detail_menghitung_sesi_bulan_ini(): void
    {
        // Waktu uji: Oktober 2026; sesi fixture (COMPLETED) ada di bulan itu
        $this->insert('academic.schedule_sessions', [
            'schedule_id' => $this->f['schA'], 'subject_id' => $this->f['subject'], 'tentor_id' => $this->f['tA'],
            'day_of_week' => 1, 'meeting_no' => 2, 'session_date' => '2026-10-26', 'start_time' => '15:00', 'end_time' => '16:30', 'status' => 'SCHEDULED',
        ]);
        $this->insert('academic.schedule_sessions', [
            'schedule_id' => $this->f['schA'], 'subject_id' => $this->f['subject'], 'tentor_id' => $this->f['tA'],
            'day_of_week' => 1, 'meeting_no' => 3, 'session_date' => '2026-11-02', 'start_time' => '15:00', 'end_time' => '16:30', 'status' => 'SCHEDULED',
        ]);

        $this->api('GET', "/admin/classes/{$this->f['cA']}/overview", $this->tokenFor($this->f['admin']))->assertOk()
            ->assertJsonPath('data.sessions_month.done', 1)
            ->assertJsonPath('data.sessions_month.total', 2);
    }
}
