<?php
namespace App\Services\Account;

use Illuminate\Support\Facades\DB;
use App\Models\Admin\User;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * Ganti password oleh pemilik akun (orang tua, tentor).
 */
class PasswordService {

    // Simpan password baru lalu keluarkan sesi login di perangkat lain
    public function change(User $user, string $password): void {
        $current = $user->currentAccessToken();

        DB::transaction(function () use ($user, $password, $current) {
            $user->update(['password' => Hash::make($password)]);
            $user->tokens()
                ->when($current instanceof PersonalAccessToken, fn($q) => $q->where('id', '!=', $current->id))
                ->delete();
        });
    }
}
