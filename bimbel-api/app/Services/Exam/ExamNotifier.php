<?php

namespace App\Services\Exam;

use App\Models\Admin\Tentor;
use App\Models\Admin\User;
use App\Models\Exam\ExamResult;
use App\Notifications\PortalNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Notifikasi ujian: essay menunggu dinilai, dan nilai essay sudah keluar. */
class ExamNotifier
{
    /**
     * Beri tahu tentor penanggung jawab (tentor sesi atau pembuat ujian), atau Admin bila tidak ada.
     * Satu notifikasi per ujian sampai dibaca, agar satu kelas tidak membanjiri lonceng.
     */
    public function essayPending(ExamResult $result): void
    {
        $this->later('exam_essay_pending', function () use ($result) {
            $result->loadMissing(['exam', 'sessionActivity.session']);
            $tentorId = $result->sessionActivity?->session?->tentor_id ?? $result->exam->tutor_id;
            $tentor = $tentorId ? Tentor::with('user')->find($tentorId)?->user : null;

            $users = $tentor?->is_active
                ? [$tentor]
                : User::where('is_active', true)->whereHas('role', fn ($q) => $q->whereIn('role_name', ['admin', 'super_admin']))->get();
            $message = "Ada jawaban essay \"{$result->exam->title}\" yang menunggu dinilai.";
            $link = $tentor?->is_active ? '/tentor/evaluations' : '/admin/exam?perlu=nilai';

            foreach ($users as $user) {
                $alreadyTold = $user->unreadNotifications()->get()
                    ->contains(fn ($n) => ($n->data['kind'] ?? null) === 'exam_essay_pending' && ($n->data['ref'] ?? null) === $result->exam_id);
                if (! $alreadyTold) {
                    $user->notify(new PortalNotification('exam_essay_pending', 'Essay menunggu dinilai', $message, [], $link, $result->exam_id));
                }
            }
        });
    }

    /** Nilai essay selesai: siswa dan orang tuanya diberi tahu. */
    public function graded(ExamResult $result): void
    {
        $this->later('exam_graded', function () use ($result) {
            $result->loadMissing(['exam', 'student.user', 'student.parents.user']);
            $student = $result->student;
            $message = "Nilai ujian \"{$result->exam->title}\" {$student?->full_name} sudah keluar.";
            $groups = [
                '/student/exams' => collect([$student?->user]),
                '/parent/exam' => $student?->parents->pluck('user') ?? collect(),
            ];

            foreach ($groups as $link => $users) {
                foreach ($users->filter(fn ($u) => $u?->is_active) as $user) {
                    $user->notify(new PortalNotification('exam_graded', 'Nilai ujian keluar', $message, [], $link));
                }
            }
        });
    }

    // Dikirim setelah transaksi selesai; kegagalan notifikasi tidak boleh membatalkan penilaian
    private function later(string $kind, callable $callback): void
    {
        DB::afterCommit(function () use ($kind, $callback) {
            try {
                $callback();
            } catch (Throwable $e) {
                Log::warning('Notifikasi ujian gagal', ['kind' => $kind, 'error' => $e->getMessage()]);
            }
        });
    }
}
