<?php
namespace App\Services\Account;

use App\Models\Admin\Student;
use App\Models\Admin\User;
use Illuminate\Notifications\DatabaseNotification;

/**
 * Password sementara akun anak dikirim ke notifikasi orang tua saat pendaftaran disetujui.
 * Setelah anak berhasil login, orang tua tidak membutuhkannya lagi, jadi dihapus dari database.
 */
class IssuedCredentialService {

    private const KEY = 'Password sementara';

    public function forget(User $user): void {
        $nis = Student::where('user_id', $user->id)->value('nis');
        if ($nis === null) return;

        // NIS menjadi patokan utama; email dipakai bila NIS sudah diubah
        $notifications = DatabaseNotification::query()
            ->where('data->kind', 'registration_approved')
            ->where(fn($q) => $q->where('data->details->NIS', $nis)->orWhere('data->details->Email login', $user->email))
            ->get();

        foreach ($notifications as $notification) {
            $data = $notification->data;
            if (!isset($data['details'][self::KEY])) continue;

            unset($data['details'][self::KEY]);
            $data['message'] .= ' Password sementara sudah dihapus karena anak sudah login.';
            $notification->forceFill(['data' => $data])->save();
        }
    }
}
