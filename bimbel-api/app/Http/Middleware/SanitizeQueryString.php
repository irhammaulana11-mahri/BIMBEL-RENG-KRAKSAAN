<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Rapikan query string sebelum sampai ke controller (BE-010, BE-013):
 * - parameter yang harus berupa teks tidak boleh dikirim sebagai array (`?keyword[]=x` dulu menjadi HTTP 500);
 * - `per_page`/`perPage` dibatasi 1-200 (200 adalah nilai terbesar yang diminta aplikasi web).
 * Format isi (tanggal, UUID) tidak diperiksa di sini; nilai yang ditolak database dipetakan ke 422 di bootstrap/app.php.
 */
class SanitizeQueryString {

    private const SCALAR = [
        'keyword', 'search', 'status', 'month', 'date', 'period', 'from', 'to', 'date_from', 'date_to', 'mode', 'filter_mode',
        'type', 'sort', 'category', 'class_type', 'academic_year', 'page', 'per_page', 'perPage',
    ];

    private const MAX_PER_PAGE = 200;

    public function handle(Request $request, Closure $next) {
        foreach ($request->query->all() as $key => $value) {
            if (is_array($value) && (in_array($key, self::SCALAR, true) || str_ends_with((string) $key, '_id'))) {
                throw ValidationException::withMessages([$key => "Parameter {$key} harus berupa teks, bukan daftar."]);
            }
        }

        foreach (['per_page', 'perPage'] as $key) {
            if (!$request->query->has($key)) continue;
            $size = (int) $request->query($key);
            // Nol, negatif, atau bukan angka: buang agar controller memakai ukuran bawaannya
            if ($size < 1) $request->query->remove($key);
            else $request->query->set($key, (string) min($size, self::MAX_PER_PAGE));
        }

        return $next($request);
    }
}
