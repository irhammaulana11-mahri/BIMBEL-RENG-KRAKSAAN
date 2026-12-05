<?php
namespace App\Services\Academic;

use App\Models\Academic\LocationChangeRequest;
use App\Models\Academic\RescheduleRequest;
use App\Models\Academic\Schedule;
use App\Models\Academic\ScheduleSession;
use App\Models\Admin\Tentor;
use App\Models\Admin\User;
use App\Notifications\PortalNotification;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Notifikasi jadwal. Batal/pindah ke siswa, orang tua, dan tentor kelasnya; pengajuan masuk ke admin;
 * keputusan ke pengaju. Seperti PaymentNotifier: dikirim setelah commit, kegagalan hanya dicatat.
 */
class ScheduleNotifier {

    private const LINKS = ['parent' => '/parent/schedule', 'student' => '/student/learning', 'tentor' => '/tentor/schedules'];

    private const ADMIN_LINKS = ['reschedule' => '/admin/reschedule-requests', 'location' => '/admin/location-requests'];

    public function cancelled(Schedule $schedule, Collection $sessions, ?string $reason): void {
        if ($sessions->isEmpty()) return;

        $first = $sessions->sortBy('session_date')->first();
        $this->later('session_cancelled', function () use ($schedule, $sessions, $first, $reason) {
            $what = $this->label($schedule);
            $this->toAudience($schedule, $sessions->pluck('tentor_id'), 'session_cancelled', 'Sesi dibatalkan',
                $sessions->count() === 1
                    ? "Sesi {$what} pada {$this->when($first->session_date, $first->start_time)} dibatalkan."
                    : "{$sessions->count()} sesi {$what} mulai {$this->day($first->session_date)} dibatalkan.",
                array_filter(['Alasan' => $reason]));
        });
    }

    /** Satu sesi dipindah. $before: [session_date, start_time, tentor_id] sebelum diubah. */
    public function moved(ScheduleSession $session, array $before, ?string $skipUserId = null): void {
        $this->later('session_moved', function () use ($session, $before, $skipUserId) {
            $schedule = $session->schedule;
            $this->toAudience($schedule, collect([$before['tentor_id'], $session->tentor_id]), 'session_moved', 'Jadwal sesi dipindah',
                "Sesi {$this->label($schedule)} pada {$this->when($before['session_date'], $before['start_time'])}"
                    . " dipindah ke {$this->when($session->session_date, $session->start_time)}.",
                [], $skipUserId);
        });
    }

    /** Pola diubah dan diterapkan ke banyak sesi: satu ringkasan per orang. */
    public function patternChanged(Schedule $schedule, int $count, string $firstDate, string $start, Collection $tentorIds): void {
        $this->later('session_moved', fn() => $this->toAudience($schedule, $tentorIds, 'session_moved', 'Jadwal kelas berubah',
            "Jadwal {$this->label($schedule)} berubah: {$count} sesi mulai {$this->when($firstDate, $start)}."));
    }

    public function locationMoved(LocationChangeRequest $request): void {
        $this->later('session_moved', function () use ($request) {
            $session = $request->session;
            $schedule = $session->schedule;
            $this->toAudience($schedule, collect([$session->tentor_id]), 'session_moved', 'Lokasi les dipindah',
                "Sesi {$this->label($schedule)} pada {$this->when($session->session_date, $session->start_time)} pindah lokasi ke {$request->location_name}.",
                ['Alamat' => $request->address], $request->requested_by);
        });
    }

    /** Lokasi sementara dicabut: pengaju diberi tahu alasannya, yang akan hadir diberi tahu lokasi yang berlaku. */
    public function locationRevoked(ScheduleSession $session, Collection $requesters, string $note, bool $wholeClass): void {
        $this->later('location_revoked', function () use ($session, $requesters, $note, $wholeClass) {
            $session = $session->fresh();
            $schedule = $session->schedule;
            $what = "sesi {$this->label($schedule)} pada {$this->when($session->session_date, $session->start_time)}";
            $place = app(AttendanceLocationService::class)->resolveTarget($session)['label'];

            foreach ($requesters->where('is_active', true) as $user) {
                $link = self::LINKS[$user->tentor()->exists() ? 'tentor' : 'parent'];
                $user->notify(new PortalNotification('request_rejected', 'Lokasi sementara dicabut',
                    "Lokasi sementara {$what} dicabut.", ['Keterangan' => $note], $link));
            }

            $title = 'Lokasi les kembali';
            $message = "Les {$what} kembali ke {$place}.";
            $skip = $requesters->pluck('id')->all();
            if ($wholeClass) {
                $this->toAudience($schedule, collect([$session->tentor_id]), 'session_moved', $title, $message, [], $skip);
            } else {
                $tentor = Tentor::with('user')->find($session->tentor_id)?->user;
                if ($tentor?->is_active && !in_array($tentor->id, $skip, true)) {
                    $tentor->notify(new PortalNotification('session_moved', $title, $message, [], self::LINKS['tentor']));
                }
            }
        });
    }

    /** $type: reschedule | location. */
    public function requested(RescheduleRequest|LocationChangeRequest $request, string $type): void {
        $this->later("{$type}_requested", function () use ($request, $type) {
            $session = $request->session;
            $admins = User::where('is_active', true)
                ->whereHas('role', fn($q) => $q->whereIn('role_name', ['admin', 'super_admin']))
                ->get();
            $what = $type === 'location' ? 'pindah lokasi les' : 'pindah jadwal';

            $this->send($admins, new PortalNotification(
                "{$type}_requested", "Pengajuan {$what}",
                "{$request->requester?->name} mengajukan {$what} sesi {$this->label($session->schedule)} pada {$this->when($session->session_date, $session->start_time)}.",
                ['Alasan' => $request->reason],
                self::ADMIN_LINKS[$type],
            ));
        });
    }

    /** $closed: ditutup karena tidak bisa diputuskan lagi, bukan ditolak Admin. */
    public function decided(RescheduleRequest|LocationChangeRequest $request, string $type, bool $closed = false): void {
        $approved = $request->status === 'APPROVED';
        $this->later($approved ? 'request_approved' : 'request_rejected', function () use ($request, $type, $approved, $closed) {
            $user = $request->requester;
            if (!$user?->is_active) return;

            $session = $request->session;
            $what = $type === 'location' ? 'pindah lokasi les' : 'pindah jadwal';
            $outcome = match (true) {
                $closed              => 'ditutup.',
                !$approved           => 'ditolak.',
                $type === 'location' => "disetujui. Lokasi: {$request->location_name}.",
                default              => $this->approvedSlot($request),
            };

            $user->notify(new PortalNotification(
                $approved ? 'request_approved' : 'request_rejected',
                $closed ? 'Pengajuan ditutup' : ($approved ? 'Pengajuan disetujui' : 'Pengajuan ditolak'),
                "Pengajuan {$what} sesi {$this->label($session->schedule)} {$outcome}",
                array_filter([$closed ? 'Keterangan' : 'Catatan admin' => $request->review_note]),
                self::LINKS[$request->requester_type === 'PARENT' ? 'parent' : 'tentor'],
            ));
        });
    }

    // Menyebut usulan aslinya bila Admin memindah ke waktu yang berbeda
    private function approvedSlot(RescheduleRequest $request): string {
        $slot = "Jadwal baru: {$this->when($request->proposed_date, $request->proposed_start_time)}";

        return RescheduleRequestService::adjusted($request)
            ? "disetujui dengan penyesuaian. {$slot} (usulan Anda: {$this->when($request->requested_date, $request->requested_start_time)})."
            : "disetujui. {$slot}.";
    }

    private function toAudience(Schedule $schedule, Collection $tentorIds, string $kind, string $title, string $message, array $details = [], string|array|null $skipUserId = null): void {
        $skip = (array) $skipUserId;
        $students = $schedule->classroom?->students()->with(['user', 'parents.user'])->get() ?? collect();
        $groups = [
            'student' => $students->pluck('user'),
            'parent'  => $students->flatMap->parents->pluck('user'),
            'tentor'  => Tentor::with('user')->whereIn('id', $tentorIds->filter()->unique())->get()->pluck('user'),
        ];

        foreach ($groups as $role => $users) {
            $users = $users->filter(fn($u) => $u?->is_active && !in_array($u->id, $skip, true))->unique('id');
            $this->send($users, new PortalNotification($kind, $title, $message, $details, self::LINKS[$role]));
        }
    }

    private function label(Schedule $schedule): string {
        $class = (string) $schedule->classroom?->name;

        // Nama kelas seperti "Kelas 5A" tidak diberi kata "kelas" lagi
        return "{$schedule->subject?->name} " . (preg_match('/^kelas\b/iu', $class) ? $class : "kelas {$class}");
    }

    private function day(string $date): string {
        return Carbon::parse($date)->locale('id')->translatedFormat('D, j M Y');
    }

    private function when(string $date, string $time): string {
        return "{$this->day($date)} jam " . substr($time, 0, 5);
    }

    private function send(iterable $users, PortalNotification $notification): void {
        foreach ($users as $user) $user->notify($notification);
    }

    private function later(string $kind, callable $callback): void {
        DB::afterCommit(function () use ($kind, $callback) {
            try {
                $callback();
            } catch (Throwable $e) {
                Log::warning('Notifikasi jadwal gagal', ['kind' => $kind, 'error' => $e->getMessage()]);
            }
        });
    }
}
