<?php

namespace App\Services\Academic;

use App\Models\Academic\LocationChangeRequest;
use App\Models\Academic\RescheduleRequest;
use Illuminate\Support\Collection;

/**
 * Menutup pengajuan yang tidak bisa diputuskan lagi (sesi diubah/dibatalkan, pengajuan lain disetujui,
 * atau waktunya lewat) dan memberi tahu pengajunya. Statusnya REJECTED dengan keterangan.
 */
class PendingRequestCloser
{
    private const STALE_NOTE = 'Sesi sudah berlangsung atau lewat sebelum pengajuan diputuskan.';

    public function __construct(private ScheduleNotifier $notifier) {}

    /** $reviewer: Admin yang tindakannya menutup pengajuan; null bila oleh sistem. */
    public function reschedules(array $sessionIds, string $note, ?string $reviewer, ?string $except = null): void
    {
        $this->close($this->pending(RescheduleRequest::class, $sessionIds, $except), 'reschedule', $note, $reviewer);
    }

    public function locations(array $sessionIds, string $note, ?string $reviewer, ?string $except = null): void
    {
        $this->close($this->pending(LocationChangeRequest::class, $sessionIds, $except), 'location', $note, $reviewer);
    }

    /** Pengajuan yang sesinya sudah melewati batas bisa disetujui. */
    public function closeStale(): void
    {
        $stale = fn (string $model, callable $open) => $model::with('session.schedule.classroom')->where('status', 'PENDING')->get()
            ->filter(fn ($request) => ! $request->session || ! $open($request->session));

        $this->close($stale(RescheduleRequest::class, [RescheduleRequestService::class, 'isMovable']), 'reschedule', self::STALE_NOTE, null);
        $this->close($stale(LocationChangeRequest::class, [LocationChangeRequestService::class, 'canRequest']), 'location', self::STALE_NOTE, null);
    }

    private function pending(string $model, array $sessionIds, ?string $except): Collection
    {
        return $model::whereIn('session_id', $sessionIds)->where('status', 'PENDING')
            ->when($except, fn ($query) => $query->whereKeyNot($except))
            ->get();
    }

    private function close(Collection $requests, string $type, string $note, ?string $reviewer): void
    {
        $values = ['status' => 'REJECTED', 'review_note' => $note, 'reviewed_by' => $reviewer, 'reviewed_at' => now()];

        foreach ($requests as $request) {
            // Bersyarat PENDING agar dua proses bersamaan tidak mengirim dua pemberitahuan
            if (! $request->newQuery()->whereKey($request->getKey())->where('status', 'PENDING')->update($values)) {
                continue;
            }

            $this->notifier->decided($request->forceFill($values), $type, closed: true);
        }
    }
}
