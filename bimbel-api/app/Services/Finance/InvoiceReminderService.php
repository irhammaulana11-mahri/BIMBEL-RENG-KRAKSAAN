<?php

namespace App\Services\Finance;

use App\Models\Finance\Invoice;
use App\Services\System\BackupService;
use App\Support\LocalTime;
use Carbon\Carbon;
use Illuminate\Notifications\DatabaseNotification;

/**
 * Pengingat tagihan ke orang tua: menjelang jatuh tempo dan setelah lewat, masing-masing sekali per tagihan.
 * Memakai rentang tanggal, sehingga hari yang terlewat (server mati) tetap tersusul.
 */
class InvoiceReminderService
{
    private const DAYS_BEFORE = 3;

    public function __construct(protected PaymentNotifier $notifier, protected BackupService $backup) {}

    /** Jumlah tagihan yang diingatkan. */
    public function send(): int
    {
        if ($this->backup->restoreInProgress() !== null) {
            return 0;
        }

        $today = LocalTime::today();
        // Tagihan yang buktinya sedang diperiksa tidak ditagih lagi
        $invoices = Invoice::with('student')
            ->whereIn('status', ['UNPAID', 'PARTIAL'])
            ->whereDate('due_date', '<=', Carbon::parse($today)->addDays(self::DAYS_BEFORE)->toDateString())
            ->whereDoesntHave('paymentDetails', fn ($q) => $q->whereHas('payment', fn ($p) => $p->where('status', 'PENDING')))
            ->get();

        $sent = 0;
        foreach ($invoices as $invoice) {
            $overdue = $invoice->isOverdue();
            // Tagihan yang baru terbit hari ini sudah punya notifikasinya sendiri
            if (! $overdue && $invoice->issue_date->toDateString() >= $today) {
                continue;
            }
            if ($this->alreadyReminded($invoice, $overdue ? 'invoice_overdue' : 'invoice_due_soon')) {
                continue;
            }
            $this->notifier->reminder($invoice, $overdue);
            $sent++;
        }

        return $sent;
    }

    private function alreadyReminded(Invoice $invoice, string $kind): bool
    {
        return DatabaseNotification::query()
            ->whereRaw("data::jsonb ->> 'kind' = ? AND data::jsonb ->> 'ref' = ?", [$kind, $invoice->id])
            ->exists();
    }
}
