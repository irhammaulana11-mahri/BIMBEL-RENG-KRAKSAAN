<?php

namespace Tests\Feature\Academic;

use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\BuildsReportData;
use Tests\TestCase;

/** Dashboard admin: nilai pekerjaan tertunda, sesi berikutnya, dan angka perkembangan. */
class AdminDashboardInsightTest extends TestCase
{
    use BuildsReportData;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpReportData(); // sekarang 20 Okt 2026 17.00 WIB
    }

    private function dashboard(): TestResponse
    {
        return $this->as('admin', 'GET', '/admin/dashboard')->assertOk();
    }

    public function test_pekerjaan_keuangan_menyertakan_nilai_uang(): void
    {
        DB::table('finance.invoices')->where('id', $this->f['invA'])->update(['due_date' => '2026-10-10']);
        $payment = $this->insert('finance.payments', [
            'student_id' => $this->f['sB'], 'payment_no' => 'PAY-UJI', 'payment_date' => '2026-10-19',
            'payment_method' => 'TRANSFER', 'total_amount' => 250000, 'status' => 'PENDING',
        ]);
        $this->insert('finance.payment_details', ['payment_id' => $payment, 'invoice_id' => $this->f['invB'], 'amount_paid' => 250000]);

        $inbox = collect($this->dashboard()->json('data.inbox'))->keyBy('key');
        $this->assertEquals(250000, $inbox['payments']['amount']);
        $this->assertEquals(300000, $inbox['overdue']['amount']);
        $this->assertNull($inbox['leads']['amount']);
    }

    public function test_sesi_berikutnya_hanya_bila_hari_ini_kosong(): void
    {
        $this->dashboard()->assertJsonPath('data.next_session', null);

        $this->classSession('2026-10-22', 'CANCELLED');
        $this->classSession('2026-10-23', 'SCHEDULED');
        $this->dashboard()->assertJsonPath('data.next_session.session_date', '2026-10-23')
            ->assertJsonPath('data.next_session.class_name', 'Kelas A')
            ->assertJsonPath('data.next_session.start_time', '15:00');

        $this->classSession('2026-10-20', 'SCHEDULED');
        $this->dashboard()->assertJsonPath('data.next_session', null);
    }

    public function test_persentase_tagihan_bulan_ini_yang_sudah_terbayar(): void
    {
        DB::table('finance.invoices')->where('id', $this->f['invA'])
            ->update(['paid_amount' => 150000, 'remaining_amount' => 150000, 'status' => 'PARTIAL']);

        // Dua tagihan Oktober @300.000, 150.000 terbayar
        $this->dashboard()->assertJsonPath('data.billing.total', 600000)
            ->assertJsonPath('data.billing.paid', 150000)
            ->assertJsonPath('data.billing.percentage', 25);
    }

    public function test_siswa_baru_enam_bulan_menurut_waktu_wib(): void
    {
        DB::table('master.students')->where('id', $this->f['sA'])->update(['created_at' => '2026-08-31 18:00:00']); // 1 Sep WIB
        DB::table('master.students')->where('id', $this->f['sB'])->update(['created_at' => '2026-04-01 03:00:00']); // di luar 6 bulan

        $this->dashboard()->assertJsonCount(6, 'data.new_students')
            ->assertJsonPath('data.new_students.0.label', 'Mei 2026')
            ->assertJsonPath('data.new_students.4.label', 'Sep 2026')
            ->assertJsonPath('data.new_students.4.total', 1)
            ->assertJsonPath('data.new_students.5.total', 0);
    }

    public function test_kehadiran_per_kelas_30_hari_tanpa_sesi_belum_dicatat(): void
    {
        // Fixture: kelas A & B masing-masing 1 sesi 5 Okt HADIR
        $this->classSession('2026-10-06', 'COMPLETED', 'ALPA');
        $this->classSession('2026-10-07', 'COMPLETED');            // belum dicatat
        $this->classSession('2026-09-01', 'COMPLETED', 'ALPA');    // lebih dari 30 hari

        $rows = collect($this->dashboard()->json('data.class_attendance'))->keyBy('class_name');
        $this->assertEquals(50, $rows['Kelas A']['percentage']);
        $this->assertSame(2, $rows['Kelas A']['recorded']);
        $this->assertEquals(100, $rows['Kelas B']['percentage']);
        // yang paling perlu diperhatikan di atas
        $this->assertSame('Kelas A', $this->dashboard()->json('data.class_attendance.0.class_name'));
    }
}
