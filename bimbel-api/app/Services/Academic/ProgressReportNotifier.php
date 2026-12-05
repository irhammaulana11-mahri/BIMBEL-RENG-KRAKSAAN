<?php

namespace App\Services\Academic;

use App\Models\Admin\Student;
use App\Notifications\PortalNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Notifikasi rapor terbit untuk siswa dan orang tuanya. */
class ProgressReportNotifier
{
    /** @param array<string, string> $reports student_id => report_id */
    public function published(array $reports, string $periodLabel, string $className): void
    {
        // Dikirim setelah transaksi selesai; kegagalan notifikasi tidak boleh membatalkan penerbitan
        DB::afterCommit(function () use ($reports, $periodLabel, $className) {
            try {
                $students = Student::with(['user', 'parents.user'])->whereIn('id', array_keys($reports))->get();

                foreach ($students as $student) {
                    $message = "Rapor {$periodLabel} {$student->full_name} ({$className}) sudah bisa dilihat.";
                    $this->send(collect([$student->user]), '/student/reports', $message, $reports[$student->id]);
                    $this->send($student->parents->pluck('user'), '/parent/grades', $message, $reports[$student->id]);
                }
            } catch (Throwable $e) {
                Log::warning('Notifikasi rapor gagal', ['error' => $e->getMessage()]);
            }
        });
    }

    // Satu notifikasi per rapor sampai dibaca, agar tarik lalu terbit ulang tidak menumpuk
    private function send($users, string $link, string $message, string $reportId): void
    {
        foreach ($users->filter(fn ($u) => $u?->is_active) as $user) {
            $alreadyTold = $user->unreadNotifications()->get()
                ->contains(fn ($n) => ($n->data['kind'] ?? null) === 'report_published' && ($n->data['ref'] ?? null) === $reportId);
            if (! $alreadyTold) {
                $user->notify(new PortalNotification('report_published', 'Rapor sudah terbit', $message, [], $link, $reportId));
            }
        }
    }
}
