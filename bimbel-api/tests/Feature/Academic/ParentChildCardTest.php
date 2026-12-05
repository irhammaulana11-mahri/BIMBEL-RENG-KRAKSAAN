<?php

namespace Tests\Feature\Academic;

use Tests\Concerns\BuildsReportData;
use Tests\TestCase;

/** Kartu per anak di dashboard orang tua: ujian terakhir, les berikutnya, dan bukti yang diperiksa. */
class ParentChildCardTest extends TestCase
{
    use BuildsReportData;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpReportData(); // sekarang 20 Okt 2026 17.00 WIB
    }

    public function test_les_berikutnya_melewati_sesi_batal_dan_yang_sudah_lewat(): void
    {
        $this->classSession('2026-10-20', 'COMPLETED');
        $this->classSession('2026-10-21', 'CANCELLED');
        $this->classSession('2026-10-22', 'SCHEDULED');
        $this->classSession('2026-10-23', 'SCHEDULED');

        $this->as('puA', 'GET', '/parent/dashboard')->assertOk()
            ->assertJsonCount(1, 'data.children_summary')
            ->assertJsonPath('data.children_summary.0.id', $this->f['sA'])
            ->assertJsonPath('data.children_summary.0.next_session.session_date', '2026-10-22')
            ->assertJsonPath('data.children_summary.0.next_session.start_time', '15:00')
            ->assertJsonPath('data.attendance.0.student_id', $this->f['sA']);
    }

    public function test_ujian_terakhir_dan_kosong_bila_belum_ada(): void
    {
        $this->as('puA', 'GET', '/parent/dashboard')
            ->assertJsonPath('data.children_summary.0.last_result', null)
            ->assertJsonPath('data.children_summary.0.next_session', null);

        $this->examResult(30, 50, '2026-10-10 03:00:00');
        $this->examResult(44, 50, '2026-10-12 03:00:00');

        $this->as('puA', 'GET', '/parent/dashboard')
            ->assertJsonPath('data.children_summary.0.last_result.score', 44)
            ->assertJsonPath('data.children_summary.0.last_result.total_score', 50);
    }

    public function test_jumlah_tagihan_yang_buktinya_sedang_diperiksa(): void
    {
        $this->as('puA', 'GET', '/parent/dashboard')->assertJsonPath('data.summary.pending_proof_count', 0);

        $payment = $this->insert('finance.payments', [
            'student_id' => $this->f['sA'], 'payment_no' => 'PAY-UJI', 'payment_date' => '2026-10-19',
            'payment_method' => 'TRANSFER', 'total_amount' => 300000, 'status' => 'PENDING',
        ]);
        $this->insert('finance.payment_details', ['payment_id' => $payment, 'invoice_id' => $this->f['invA'], 'amount_paid' => 300000]);

        $this->as('puA', 'GET', '/parent/dashboard')->assertJsonPath('data.summary.pending_proof_count', 1);
    }
}
