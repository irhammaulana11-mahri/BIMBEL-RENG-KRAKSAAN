<?php

namespace App\Services\Finance;

/** Rekening bimbel tujuan transfer orang tua, diatur lewat FINANCE_BANK_* di .env. */
class TransferAccount
{
    /** Null bila nomor rekening belum diisi: tidak ada yang ditampilkan. */
    public static function current(): ?array
    {
        $account = config('finance.transfer_account', []);
        $number = trim((string) ($account['number'] ?? ''));

        return $number === '' ? null : [
            'bank' => trim((string) ($account['bank'] ?? '')),
            'number' => $number,
            'holder' => trim((string) ($account['holder'] ?? '')),
        ];
    }
}
