<?php
namespace App\Services\Finance;

use App\Models\Admin\User;
use App\Models\Finance\Invoice;
use App\Models\Finance\Payment;
use App\Notifications\PortalNotification;
use App\Support\Pdf;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Notifikasi alur pembayaran. Dikirim setelah transaksi selesai (afterCommit) dan kegagalannya hanya
 * dicatat: pemberitahuan tidak boleh membatalkan pencatatan keuangan.
 */
class PaymentNotifier {

    private const PARENT_LINK = '/parent/billing';

    public function invoiceIssued(Invoice $invoice): void {
        // Tagihan yang langsung lunas (mis. tertutup saldo kredit) tidak perlu ditagihkan ke orang tua
        $this->later('invoice_issued', function () use ($invoice) {
            $invoice->refresh();
            if ($invoice->status === 'PAID') return;

            $student = $invoice->student;
            $this->send($this->parentsOf($student), new PortalNotification(
                'invoice_issued', 'Tagihan baru',
                "Tagihan {$student?->full_name} sebesar " . Pdf::rupiah($invoice->remaining_amount) . ' sudah terbit.',
                ['No. tagihan' => $invoice->invoice_no, 'Jatuh tempo' => $invoice->due_date->format('d-m-Y')],
                self::PARENT_LINK,
            ));
        });
    }

    public function invoiceCancelled(Invoice $invoice): void {
        $this->later('invoice_cancelled', fn() => $this->send($this->parentsOf($invoice->student), new PortalNotification(
            'invoice_cancelled', 'Tagihan dibatalkan',
            "Tagihan {$invoice->student?->full_name} sebesar " . Pdf::rupiah($invoice->total_amount) . ' dibatalkan dan tidak perlu dibayar.',
            ['No. tagihan' => $invoice->invoice_no, 'Alasan' => $invoice->cancel_reason],
            self::PARENT_LINK,
        )));
    }

    public function reminder(Invoice $invoice, bool $overdue): void {
        $date = $invoice->due_date->locale('id')->translatedFormat('d F Y');
        $kind = $overdue ? 'invoice_overdue' : 'invoice_due_soon';

        $this->later($kind, fn() => $this->send($this->parentsOf($invoice->student), new PortalNotification(
            $kind, $overdue ? 'Tagihan lewat jatuh tempo' : 'Tagihan segera jatuh tempo',
            "Tagihan {$invoice->student?->full_name} sebesar " . Pdf::rupiah($invoice->remaining_amount)
                . ($overdue ? " sudah lewat jatuh tempo ({$date})." : " jatuh tempo {$date}."),
            ['No. tagihan' => $invoice->invoice_no],
            self::PARENT_LINK,
            $invoice->id,
        )));
    }

    /** Pembayaran yang dicatat Admin: orang tua bisa memastikan uangnya benar tercatat. */
    public function recorded(Payment $payment): void {
        $method = $payment->payment_method === 'CASH' ? 'tunai' : 'transfer';

        $this->later('payment_recorded', fn() => $this->send($this->parentsOf($payment->student), new PortalNotification(
            'payment_recorded', 'Pembayaran dicatat',
            "Pembayaran {$method} {$payment->student?->full_name} sebesar " . Pdf::rupiah($payment->total_amount) . ' sudah dicatat bimbel.',
            ['No. pembayaran' => $payment->payment_no],
            self::PARENT_LINK,
        )));
    }

    public function proofSubmitted(Payment $payment): void {
        $this->later('payment_submitted', function () use ($payment) {
            $admins = User::where('is_active', true)
                ->whereHas('role', fn($q) => $q->whereIn('role_name', ['admin', 'super_admin']))
                ->get();

            $this->send($admins, new PortalNotification(
                'payment_submitted', 'Bukti bayar menunggu verifikasi',
                "Bukti transfer {$payment->student?->full_name} sebesar " . Pdf::rupiah($payment->total_amount) . ' perlu diperiksa.',
                ['No. pembayaran' => $payment->payment_no],
                '/admin/finance?tab=payment',
            ));
        });
    }

    public function approved(Payment $payment): void {
        $this->later('payment_approved', fn() => $this->send($this->parentsOf($payment->student), new PortalNotification(
            'payment_approved', 'Pembayaran diterima',
            "Pembayaran {$payment->student?->full_name} sebesar " . Pdf::rupiah($payment->total_amount) . ' sudah diverifikasi.',
            ['No. pembayaran' => $payment->payment_no],
            self::PARENT_LINK,
        )));
    }

    public function rejected(Payment $payment): void {
        $this->later('payment_rejected', fn() => $this->send($this->parentsOf($payment->student), new PortalNotification(
            'payment_rejected', 'Bukti pembayaran ditolak',
            "Bukti transfer {$payment->student?->full_name} sebesar " . Pdf::rupiah($payment->total_amount) . ' ditolak. Silakan unggah ulang.',
            ['No. pembayaran' => $payment->payment_no, 'Alasan' => $payment->reject_reason],
            self::PARENT_LINK,
        )));
    }

    private function parentsOf($student) {
        return $student?->parents()->with('user')->get()->pluck('user')->filter(fn($u) => $u?->is_active) ?? collect();
    }

    private function send(iterable $users, PortalNotification $notification): void {
        foreach ($users as $user) $user->notify($notification);
    }

    private function later(string $kind, callable $callback): void {
        DB::afterCommit(function () use ($kind, $callback) {
            try {
                $callback();
            } catch (Throwable $e) {
                Log::warning('Notifikasi pembayaran gagal', ['kind' => $kind, 'error' => $e->getMessage()]);
            }
        });
    }
}
