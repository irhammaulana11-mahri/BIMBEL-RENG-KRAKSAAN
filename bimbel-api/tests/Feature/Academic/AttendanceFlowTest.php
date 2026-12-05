<?php

namespace Tests\Feature\Academic;

use App\Models\Admin\User;
use App\Services\Finance\InvoiceService;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Alur absensi: kuncian tagihan, isian Admin yang tidak sah, penyelesaian sesi oleh Admin, dan daftar per sesi. */
class AttendanceFlowTest extends TestCase
{
    use BuildsAuditFixtures;

    private int $meetingNo = 10;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        Carbon::setTestNow(Carbon::parse('2027-03-10 20:00', 'Asia/Jakarta'));
        DB::table('finance.invoices')->delete();
        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['class_type' => 'ONLINE']);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function makeSession(string $date, string $status = 'SCHEDULED'): string
    {
        return $this->insert('academic.schedule_sessions', [
            'schedule_id' => $this->f['schA'], 'subject_id' => $this->f['subject'], 'tentor_id' => $this->f['tA'], 'day_of_week' => 1,
            'meeting_no' => ++$this->meetingNo, 'session_date' => $date, 'start_time' => '15:00', 'end_time' => '16:30', 'status' => $status,
        ]);
    }

    private function as_(string $key, string $method, string $uri, array $data = []): TestResponse
    {
        return $this->api($method, $uri, $this->tokenFor($this->f[$key]), $data);
    }

    private function students(string $status): array
    {
        return ['attendances' => [['student_id' => $this->f['sA'], 'attendance_status' => $status]]];
    }

    private function tentorPresent(string $session, ?string $checkout = '16:30'): TestResponse
    {
        return $this->as_('admin', 'PUT', "/admin/attendances/sessions/$session/tentor",
            ['attendance_status' => 'HADIR', 'checkin_time' => '15:00', 'checkout_time' => $checkout]);
    }

    private function complete(string $session, array $data = ['reason' => 'Tentor lupa memulai sesi']): TestResponse
    {
        return $this->as_('admin', 'POST', "/admin/attendances/sessions/$session/complete", $data);
    }

    private function sessionStatus(string $session): string
    {
        return DB::table('academic.schedule_sessions')->where('id', $session)->value('status');
    }

    public function test_tagihan_yang_terbit_di_awal_bulan_tidak_mengunci_sesi_yang_belum_selesai(): void
    {
        $this->actingAs(User::findOrFail($this->f['admin']));
        $this->insert('finance.fee_rules', ['rule_type' => 'BILLING', 'method' => 'MONTHLY', 'name' => 'Bulanan', 'amount' => 300000,
            'counted_statuses' => '["HADIR"]', 'is_active' => true, 'effective_from' => '2026-01-01']);
        app(InvoiceService::class)->generateMonthly(2027, 3, '2027-03-20', [$this->f['cA']]);
        $session = $this->makeSession('2027-03-10');

        $this->as_('tuA', 'POST', "/tentor/sessions/$session/start")->assertOk();
        $this->as_('tuA', 'POST', "/tentor/sessions/$session/attendance", $this->students('HADIR'))->assertOk();
        $this->as_('tuA', 'POST', "/tentor/sessions/$session/attendance", $this->students('IZIN'))->assertOk();
        $this->as_('tuA', 'POST', "/tentor/sessions/$session/end")->assertOk();

        // Setelah selesai, kuncian tagihan berlaku seperti biasa
        $this->as_('admin', 'POST', "/admin/attendances/sessions/$session/students", $this->students('HADIR'))
            ->assertStatus(422)->assertJsonPath('locked', true);
    }

    public function test_admin_tidak_bisa_mengisi_sesi_mendatang_atau_batal(): void
    {
        $future = $this->makeSession('2027-03-11');
        $cancelled = $this->makeSession('2027-03-09', 'CANCELLED');

        $this->as_('admin', 'POST', "/admin/attendances/sessions/$future/students", $this->students('HADIR'))->assertStatus(422);
        $this->tentorPresent($future)->assertStatus(422);
        $this->tentorPresent($cancelled)->assertStatus(422);
        $this->assertSame(0, DB::table('academic.tentor_attendances')->whereIn('session_id', [$future, $cancelled])->count());
    }

    public function test_admin_menyelesaikan_sesi_yang_lupa_dimulai_setelah_data_lengkap(): void
    {
        $session = $this->makeSession('2027-03-08');
        $activity = $this->insert('academic.session_activities', ['schedule_session_id' => $session, 'activity_type' => 'DISCUSSION',
            'title' => 'Diskusi', 'start_time' => '15:00', 'end_time' => '15:30', 'status' => 'IN_PROGRESS', 'display_order' => 1]);

        $this->complete($session, [])->assertStatus(422)->assertJsonValidationErrors('reason');
        $this->complete($session)->assertStatus(422);
        $this->tentorPresent($session, null)->assertOk();
        $this->complete($session)->assertStatus(422);
        $this->tentorPresent($session)->assertOk();
        $this->complete($session)->assertStatus(422);
        $this->as_('admin', 'POST', "/admin/attendances/sessions/$session/students", $this->students('HADIR'))->assertOk();
        $this->complete($session)->assertOk();

        $this->assertSame('COMPLETED', $this->sessionStatus($session));
        $this->assertSame('COMPLETED', DB::table('academic.session_activities')->where('id', $activity)->value('status'));
        $this->assertStringContainsString('Tentor lupa memulai sesi', DB::table('academic.tentor_attendances')->where('session_id', $session)->value('note'));
        $this->assertTrue(DB::table('notifications')->where('notifiable_id', $this->f['tuA'])->where('data', 'like', '%diselesaikan Admin%')->exists());
        $this->complete($session)->assertStatus(422);
    }

    public function test_sesi_yang_belum_berakhir_tidak_bisa_diselesaikan_admin(): void
    {
        Carbon::setTestNow(Carbon::parse('2027-03-10 15:30', 'Asia/Jakarta'));
        $session = $this->makeSession('2027-03-10', 'IN_PROGRESS');
        $this->tentorPresent($session, '15:20')->assertOk();
        $this->as_('admin', 'POST', "/admin/attendances/sessions/$session/students", $this->students('HADIR'))->assertOk();

        $this->complete($session)->assertStatus(422);
    }

    public function test_daftar_per_sesi_dan_hitungan_perlu_tindakan(): void
    {
        $stuck = $this->makeSession('2027-03-08', 'IN_PROGRESS');
        $forgotten = $this->makeSession('2027-03-09');
        $this->makeSession('2027-03-09', 'CANCELLED');
        $future = $this->makeSession('2027-03-12');

        $month = $this->as_('admin', 'GET', '/admin/attendances/sessions?filter_mode=bulanan&month=2027-03')->assertOk();
        $rows = collect($month->json('data'))->keyBy('session_id');
        $this->assertSame([1, 0, null], [$rows[$stuck]['total_students'], $rows[$stuck]['students_filled'], $rows[$stuck]['checkin_time']]);
        $this->assertTrue($rows[$stuck]['can_complete']);
        $this->assertContains('1 siswa belum diabsen', $rows[$stuck]['complete_blockers']);
        $this->assertFalse($rows[$future]['can_complete']);
        $this->assertTrue($rows[$future]['is_upcoming']);
        $month->assertJsonPath('needs.unfinished', 2)->assertJsonPath('needs.students_incomplete', 1)->assertJsonPath('needs.tentor_missing', 2);

        $ids = fn (string $need) => collect($this->as_('admin', 'GET', "/admin/attendances/sessions?filter_mode=perlu&need=$need")->assertOk()->json('data'))
            ->pluck('session_id')->sort()->values()->all();
        $this->assertSame(collect([$stuck, $forgotten])->sort()->values()->all(), $ids('unfinished'));
        $this->assertSame([$stuck], $ids('students_incomplete'));

        // Panel absensi dibuka hanya dengan id sesi (juga dari menu Jadwal)
        $this->as_('admin', 'GET', "/admin/attendances/sessions/$stuck/students")->assertOk()
            ->assertJsonPath('row.session_id', $stuck)->assertJsonPath('row.can_complete', true);

        $inbox = collect($this->as_('admin', 'GET', '/admin/dashboard')->assertOk()->json('data.inbox'))->keyBy('key');
        $this->assertSame([2, '/admin/attandances?perlu=unfinished'], [$inbox['stuck']['count'], $inbox['stuck']['link']]);
    }
}
