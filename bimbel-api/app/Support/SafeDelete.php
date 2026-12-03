<?php
namespace App\Support;

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Hapus data master dalam transaksi. Bila data masih dipakai tabel lain (FK RESTRICT),
 * seluruh penghapusan dibatalkan dan dikembalikan sebagai pesan 422, bukan error 500.
 */
class SafeDelete {

    public static function run(callable $delete, string $inUseMessage): void {
        try {
            DB::transaction($delete);
        } catch (QueryException $e) {
            // 23503 = foreign_key_violation, 23001 = restrict_violation. Versi PostgreSQL berbeda
            // melaporkan pelanggaran FK RESTRICT dengan salah satu kode ini; keduanya berarti "masih dipakai".
            if (in_array($e->errorInfo[0] ?? null, ['23503', '23001'], true)) {
                throw ValidationException::withMessages(['delete' => $inUseMessage]);
            }
            throw $e;
        }
    }
}
