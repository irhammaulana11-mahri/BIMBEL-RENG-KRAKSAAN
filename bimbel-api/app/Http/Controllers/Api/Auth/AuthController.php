<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Account\UpdatePasswordRequest;
use App\Models\Admin\User;
use App\Services\Account\IssuedCredentialService;
use App\Services\Account\PasswordService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    /** Percobaan gagal per kombinasi email + IP sebelum dikunci sementara */
    private const MAX_FAILED_ATTEMPTS = 5;
    /** Percobaan gagal per IP lintas email (password spraying). Longgar karena satu Wi-Fi bisa dipakai banyak orang. */
    private const MAX_FAILED_PER_IP = 50;
    private const LOCK_SECONDS = 60;

    public function login(Request $request)
    {
        $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required']
        ]);

        // Dicek sebelum password, sehingga password benar pun ditolak selama masih terkunci
        $throttleKey = 'login:' . sha1(Str::lower(trim($request->email)) . '|' . $request->ip());
        $ipKey = 'login-ip:' . sha1((string) $request->ip());
        $locked = array_filter([
            $throttleKey => self::MAX_FAILED_ATTEMPTS,
            $ipKey       => self::MAX_FAILED_PER_IP,
        ], fn(int $max, string $key) => RateLimiter::tooManyAttempts($key, $max), ARRAY_FILTER_USE_BOTH);

        if ($locked) {
            $seconds = max(array_map(fn(string $key) => RateLimiter::availableIn($key), array_keys($locked)));
            return response()->json([
                'success' => false,
                'message' => "Terlalu banyak percobaan masuk. Coba lagi dalam {$seconds} detik.",
                'retry_after' => $seconds,
            ], 429, ['Retry-After' => $seconds]);
        }

        // validate() tidak membuat sesi login; API hanya memakai token
        $valid = Auth::guard('web')->validate([
            'email' => $request->email,
            'password' => $request->password,
            'is_active' => true
        ]);
        $user = $valid ? User::with('role')->where('email', $request->email)->first() : null;

        // Profil siswa/tentor yang dinonaktifkan dijawab persis seperti password salah, agar tidak
        // menjadi konfirmasi bahwa password tebakan benar
        if (!$user?->canAccessApp()) {
            RateLimiter::hit($throttleKey, self::LOCK_SECONDS);
            RateLimiter::hit($ipKey, self::LOCK_SECONDS);

            return response()->json([
                'success' => false,
                'message' => 'Email atau Password salah'
            ],401);
        }

        // Hitungan per IP sengaja tidak dihapus: satu akun sah tidak boleh mengosongkannya
        RateLimiter::clear($throttleKey);

        // Gagal menghapus tidak boleh menghalangi login
        if ($user->role?->role_name === 'siswa') {
            rescue(fn() => app(IssuedCredentialService::class)->forget($user));
        }

        $minutes = (int) config('sanctum.expiration');
        $expiresAt = $minutes > 0 ? now()->addMinutes($minutes) : null;
        // Token kedaluwarsa dibuang di sini juga, tidak hanya menunggu penjadwal. Token perangkat lain
        // yang masih berlaku tetap ada (login multi-perangkat).
        $user->tokens()->where('expires_at', '<', now())->delete();

        $token = $user
            ->createToken('bimbel-token', ['*'], $expiresAt)
            ->plainTextToken;

        return response()->json([
            'success' => true,
            'token' => $token,
            'expires_at' => $expiresAt?->toIso8601String(),
            'user' => $user
        ]);
    }

    public function profile(Request $request)
    {
        return response()->json(
            $request->user()->load('role')
        );
    }

    // Admin & super admin mengganti password sendiri (peran lain lewat portal masing-masing)
    public function updatePassword(UpdatePasswordRequest $request, PasswordService $passwords)
    {
        $passwords->change($request->user(), $request->password);

        return response()->json(['success' => true, 'message' => 'Password diperbarui. Sesi di perangkat lain telah dikeluarkan.']);
    }

    public function logout(Request $request)
    {
        $request->user()
            ->currentAccessToken()
            ->delete();

        return response()->json([
            'success' => true,
            'message' => 'Logout berhasil'
        ]);
    }
}
