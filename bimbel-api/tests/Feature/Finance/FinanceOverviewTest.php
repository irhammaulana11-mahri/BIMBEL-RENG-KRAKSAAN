<?php

namespace Tests\Feature\Finance;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Ringkasan pekerjaan keuangan di atas halaman Admin, lintas periode. */
class FinanceOverviewTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        Storage::fake('local');
    }

    public function test_ringkasan_menghitung_bukti_menunggu_tunggakan_semua_bulan_dan_kas_bulan_ini(): void
    {
        // Fixture: tagihan A & B Rp 300.000, jatuh tempo 30 Okt 2026
        $this->travelTo('2026-12-05 03:00:00');
        $this->uploadProof();
        $this->api('POST', '/admin/finance/payments', $this->tokenFor($this->f['admin']), [
            'student_id' => $this->f['sA'], 'payment_date' => '2026-12-03', 'payment_method' => 'CASH',
            'allocations' => [['invoice_id' => $this->f['invA'], 'amount' => 100000]],
        ])->assertSuccessful();

        $this->api('GET', '/admin/finance/overview', $this->tokenFor($this->f['admin']))->assertOk()
            ->assertJsonPath('data.pending_count', 1)
            ->assertJsonPath('data.pending_amount', 300000)
            ->assertJsonPath('data.overdue_count', 2)
            ->assertJsonPath('data.overdue_amount', 500000)
            ->assertJsonPath('data.collected', 100000)
            ->assertJsonPath('data.period_label', 'Desember 2026');
    }

    public function test_ringkasan_hanya_untuk_admin(): void
    {
        $this->api('GET', '/admin/finance/overview', $this->tokenFor($this->f['puA']))->assertForbidden();
    }

    public function test_detail_tagihan_admin_menandai_bukti_yang_menunggu(): void
    {
        $admin = $this->tokenFor($this->f['admin']);
        $this->api('GET', "/admin/finance/invoices/{$this->f['invB']}", $admin)->assertJsonPath('data.has_pending_payment', false);

        $this->uploadProof();

        $this->api('GET', "/admin/finance/invoices/{$this->f['invB']}", $admin)->assertJsonPath('data.has_pending_payment', true);
    }

    private function uploadProof(): void
    {
        DB::table('finance.invoices')->where('id', $this->f['invB'])->update(['status' => 'UNPAID']);
        $this->api('POST', "/parent/invoices/{$this->f['invB']}/payments", $this->tokenFor($this->f['puB']), [
            'amount' => 300000, 'payment_date' => '2026-10-20', 'payment_channel' => 'BRI',
            'proof' => UploadedFile::fake()->create('bukti.pdf', 20, 'application/pdf'),
        ])->assertOk();
    }
}
