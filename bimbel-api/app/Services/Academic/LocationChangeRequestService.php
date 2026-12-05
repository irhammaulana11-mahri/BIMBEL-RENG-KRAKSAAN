<?php
namespace App\Services\Academic;

use App\Models\Academic\LocationChangeRequest;
use App\Models\Academic\ScheduleSession;
use App\Support\LocalTime;
use Carbon\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Pengajuan pindah lokasi les sementara per sesi oleh tentor / orang tua, diputuskan Admin.
 * Disetujui -> lokasi itu menjadi titik absen GPS tentor untuk sesi tersebut.
 */
class LocationChangeRequestService {

    // Sesi yang lokasinya masih bisa diubah (belum dimulai)
    public const OPEN_STATUSES = ['SCHEDULED', 'PREPARING', 'RESCHEDULED'];

    public static function canRequest(ScheduleSession $session): bool {
        if (!in_array($session->status, self::OPEN_STATUSES, true)) return false;

        $session->loadMissing('schedule.classroom');
        if (strtoupper($session->schedule?->classroom?->class_type ?? '') === 'ONLINE') return false;

        $end = Carbon::parse($session->session_date . ' ' . $session->end_time, LocalTime::TIMEZONE);
        return $end->isFuture();
    }

    /**
     * $data: location_name, address, latitude, longitude, reason, student_id (orang tua).
     */
    public function submit(ScheduleSession $session, string $requesterType, array $data): LocationChangeRequest {
        if (!self::canRequest($session)) {
            throw ValidationException::withMessages(['session' => 'Lokasi sesi ini tidak bisa diubah (kelas online, sudah dimulai, selesai, atau dibatalkan).']);
        }

        $pending = LocationChangeRequest::where('session_id', $session->id)
            ->where('requested_by', Auth::id())
            ->where('status', 'PENDING')
            ->exists();
        if ($pending) {
            throw ValidationException::withMessages(['session' => 'Anda sudah memiliki pengajuan lokasi yang menunggu keputusan untuk sesi ini.']);
        }

        $created = LocationChangeRequest::create([
            'session_id'     => $session->id,
            'requested_by'   => Auth::id(),
            'requester_type' => $requesterType,
            'student_id'     => $data['student_id'] ?? null,
            'location_name'  => trim($data['location_name']),
            'address'        => trim($data['address']),
            'latitude'       => $data['latitude'],
            'longitude'      => $data['longitude'],
            'reason'         => trim($data['reason']),
            'status'         => 'PENDING',
        ]);
        app(ScheduleNotifier::class)->requested($created, 'location');

        return $created;
    }

    public function cancel(LocationChangeRequest $request): LocationChangeRequest {
        return DB::transaction(function () use ($request) {
            $request = LocationChangeRequest::lockForUpdate()->findOrFail($request->id);
            $this->ensurePending($request);
            $request->update(['status' => 'CANCELLED']);
            return $request;
        });
    }

    public function approve(LocationChangeRequest $request, ?string $note = null): LocationChangeRequest {
        return DB::transaction(function () use ($request, $note) {
            $request = LocationChangeRequest::lockForUpdate()->findOrFail($request->id);
            $this->ensurePending($request);

            $session = ScheduleSession::lockForUpdate()->findOrFail($request->session_id);
            if (!self::canRequest($session)) {
                throw ValidationException::withMessages(['session' => 'Sesi sudah dimulai, selesai, atau dibatalkan. Tolak pengajuan ini.']);
            }

            $request->update([
                'status'      => 'APPROVED',
                'review_note' => $note ? trim($note) : null,
                'reviewed_by' => Auth::id(),
                'reviewed_at' => now(),
            ]);

            // Pengajuan lain untuk sesi yang sama tidak relevan lagi
            app(PendingRequestCloser::class)->locations([$session->id], 'Lokasi sesi sudah ditetapkan berdasarkan pengajuan lain.', Auth::id(), except: $request->id);
            app(ScheduleNotifier::class)->decided($request, 'location');
            app(ScheduleNotifier::class)->locationMoved($request);

            return $request;
        });
    }

    public function reject(LocationChangeRequest $request, string $note): LocationChangeRequest {
        return DB::transaction(function () use ($request, $note) {
            $request = LocationChangeRequest::lockForUpdate()->findOrFail($request->id);
            $this->ensurePending($request);
            $request->update([
                'status'      => 'REJECTED',
                'review_note' => trim($note),
                'reviewed_by' => Auth::id(),
                'reviewed_at' => now(),
            ]);
            app(ScheduleNotifier::class)->decided($request, 'location');
            return $request;
        });
    }

    /** Persetujuan masih bisa dicabut selama sesinya belum selesai/dimulai. */
    public static function canRevoke(LocationChangeRequest $request): bool {
        return $request->status === 'APPROVED' && $request->session && self::canRequest($request->session);
    }

    /** Admin mencabut lokasi yang sudah disetujui; sesi kembali ke lokasi semula. */
    public function revoke(LocationChangeRequest $request, string $note): void {
        DB::transaction(function () use ($request, $note) {
            $request = LocationChangeRequest::with('session')->lockForUpdate()->findOrFail($request->id);
            if (!self::canRevoke($request)) {
                throw ValidationException::withMessages(['status' => 'Hanya lokasi yang disetujui pada sesi yang belum dimulai yang bisa dicabut.']);
            }

            $this->revokeForSession($request->session, trim($note), Auth::id(), wholeClass: true);
        });
    }

    /**
     * Cabut semua persetujuan pada satu sesi, agar persetujuan yang lebih lama tidak berlaku kembali.
     * $wholeClass false: siswa & orang tua sudah mendapat pemberitahuan lain (sesi dipindah), cukup tentornya.
     */
    public function revokeForSession(ScheduleSession $session, string $note, ?string $reviewer, bool $wholeClass = false): void {
        $approved = LocationChangeRequest::with('requester')->where('session_id', $session->id)->where('status', 'APPROVED')->get();
        if ($approved->isEmpty()) return;

        LocationChangeRequest::whereKey($approved->modelKeys())->update([
            'status' => 'REJECTED', 'review_note' => $note, 'reviewed_by' => $reviewer, 'reviewed_at' => now(), 'revoked_at' => now(),
        ]);
        app(ScheduleNotifier::class)->locationRevoked($session, $approved->pluck('requester')->filter()->unique('id'), $note, $wholeClass);
    }

    private function ensurePending(LocationChangeRequest $request): void {
        if ($request->status !== 'PENDING') {
            throw ValidationException::withMessages(['status' => 'Pengajuan ini sudah diproses.']);
        }
    }

    // Bentuk data untuk Admin / pengaju
    public static function present(LocationChangeRequest $r): array {
        $session = $r->session;
        $locations = app(AttendanceLocationService::class);
        $target = $session ? $locations->resolveTarget($session) : null;
        // Pembanding hanya bermakna selama belum diputuskan: sesudahnya titik sesi sudah berganti
        $current = $r->status === 'PENDING' && $target ? $target : null;
        $distance = $current && $current['latitude'] !== null
            ? (int) round($locations->distanceMeter($current['latitude'], $current['longitude'], $r->latitude, $r->longitude))
            : null;

        return [
            'id'             => $r->id,
            'status'         => $r->status,
            'requester_type' => $r->requester_type,
            'requester_name' => $r->requester?->name,
            'student_name'   => $r->student?->full_name,
            'session'        => $session ? [
                'id'           => $session->id,
                'class_name'   => $session->schedule?->classroom?->name,
                'class_type'   => $session->schedule?->classroom?->class_type,
                'subject_name' => $session->subject?->name,
                'tentor_name'  => $session->tentor?->user?->name,
                'session_date' => $session->session_date,
                'start_time'   => substr($session->start_time, 0, 5),
                'end_time'     => substr($session->end_time, 0, 5),
                'status'       => $session->status,
                // Lokasi yang berlaku sekarang (sebelum pengajuan ini disetujui)
                'current_location'  => $current['label'] ?? null,
                'current_latitude'  => $current['latitude'] ?? null,
                'current_longitude' => $current['longitude'] ?? null,
                // Lokasi berlaku untuk seluruh siswa kelas, bukan hanya anak pengaju
                'students_count'    => $session->schedule?->classroom?->students->count() ?? 0,
            ] : null,
            'location_name'  => $r->location_name,
            'address'        => $r->address,
            'latitude'       => $r->latitude,
            'longitude'      => $r->longitude,
            'reason'         => $r->reason,
            'review_note'    => $r->review_note,
            'reviewer_name'  => $r->reviewer?->name,
            'reviewed_at'    => LocalTime::format($r->reviewed_at, 'Y-m-d H:i'),
            'created_at'     => LocalTime::format($r->created_at, 'Y-m-d H:i'),
            'can_approve'    => $r->status === 'PENDING' && $session && self::canRequest($session),
            'can_revoke'     => self::canRevoke($r),
            'revoked'        => $r->revoked_at !== null,
            'distance_meter' => $distance,
        ];
    }

    // Relasi yang dibutuhkan present()
    public static function relations(): array {
        return array_merge(
            ['session.subject', 'session.tentor.user', 'requester', 'student', 'reviewer'],
            array_map(fn($rel) => "session.{$rel}", AttendanceLocationService::RELATIONS),
        );
    }
}
