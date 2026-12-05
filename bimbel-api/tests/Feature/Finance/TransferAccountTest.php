<?php

namespace Tests\Feature\Finance;

use App\Models\Finance\Invoice;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Rekening tujuan transfer (diatur di .env) yang ditampilkan ke orang tua. */
class TransferAccountTest extends TestCase
{
    use BuildsAuditFixtures;

    private const ACCOUNT = ['bank' => 'BRI', 'number' => '0011-22-333444-55', 'holder' => 'Bimbel Uji'];

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
    }

    public function test_orang_tua_menerima_rekening_tujuan(): void
    {
        config(['finance.transfer_account' => self::ACCOUNT]);
        $token = $this->tokenFor($this->f['puA']);

        $this->api('GET', '/parent/invoices', $token)->assertOk()->assertJsonPath('payment_account', self::ACCOUNT);
        $this->api('GET', "/parent/invoices/{$this->f['invA']}", $token)->assertOk()->assertJsonPath('payment_account', self::ACCOUNT);
        $this->assertStringContainsString('0011-22-333444-55', $this->invoiceHtml());
    }

    public function test_tanpa_nomor_rekening_tidak_ditampilkan(): void
    {
        config(['finance.transfer_account' => ['bank' => 'BRI', 'number' => '', 'holder' => null]]);

        $this->api('GET', '/parent/invoices', $this->tokenFor($this->f['puA']))->assertOk()->assertJsonPath('payment_account', null);
        $this->assertStringNotContainsString('Rekening tujuan', $this->invoiceHtml());
    }

    private function invoiceHtml(): string
    {
        $invoice = Invoice::with(['student.parents', 'classroom', 'items', 'paymentDetails.payment.approvedReversal', 'adjustedInvoice', 'creditApplications', 'refunds'])
            ->findOrFail($this->f['invA']);

        return view('pdf.invoice', ['invoice' => $invoice, 'company' => ['name' => 'Uji', 'address' => null, 'contact' => '', 'logo' => null]])->render();
    }
}
