<?php

namespace App\Services\Academic;

use App\Models\Academic\Schedule;
use App\Models\Academic\ScheduleSession;
use App\Models\Academic\SessionMove;
use App\Models\Academic\ClassRoom;
use App\Models\Academic\LearningLocation;
use App\Models\Academic\LocationChangeRequest;
use App\Models\Academic\RescheduleRequest;
use App\Support\LocalTime;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Auth;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Carbon\Carbon;
use Throwable;


class ScheduleService {
    public const STATUS_FREE = 'FREE';
    public const STATUS_CONFLICT = 'CONFLICT';

    public const NOT_STARTED = ['SCHEDULED', 'RESCHEDULED', 'PREPARING'];

    /**
     * Eager loading relations default.
     */
    protected array $relations = [
        'classroom',
        'subject',
        'tentor.user',
        'location',
    ];

    /*
    |--------------------------------------------------------------------------
    | PUBLIC METHODS (PUBLIC API)
    |--------------------------------------------------------------------------
    */

    public function getSessions(array $filters, int $perPage = 15): LengthAwarePaginator {
        // Relasi lokasi lengkap agar label lokasi mengikuti jenis kelas (online / rumah siswa / gedung)
        $query = ScheduleSession::with(array_merge(
            ['subject', 'tentor.user', 'schedule.classroom' => fn($q) => $q->withCount('students')],
            AttendanceLocationService::RELATIONS
        ))->withCount(['studentAttendances as present_count' => fn($q) => $q->where('attendance_status', 'HADIR')]);

        if (!empty($filters['keyword'])) {
            $keyword = trim($filters['keyword']);
            $query->where(function ($q) use ($keyword) {
                $q->where('room_name', 'ILIKE', "%{$keyword}%")
                  ->orWhereHas('schedule.classroom', function ($classroom) use ($keyword) {
                      $classroom->where('name', 'ILIKE', "%{$keyword}%");
                  })
                  ->orWhereHas('subject', function ($subject) use ($keyword) {
                      $subject->where('name', 'ILIKE', "%{$keyword}%");
                  })
                  ->orWhereHas('tentor.user', function ($user) use ($keyword) {
                      $user->where('name', 'ILIKE', "%{$keyword}%");
                  })
                  ->orWhereHas('location', function ($location) use ($keyword) {
                      $location->where('location_name', 'ILIKE', "%{$keyword}%");
                  });
            });
        }

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        
        if (!empty($filters['date_from'])) {
            $query->whereDate('session_date', '>=', $filters['date_from']);
        }
        if (!empty($filters['date_to'])) {
            $query->whereDate('session_date', '<=', $filters['date_to']);
        }

        $order = $filters['order'] ?? 'asc';

        return $query->orderBy('session_date', $order)
                     ->orderBy('start_time', $order)
                     ->paginate($perPage);
    }

    /**
     * Memproses data massal dari Wizard (Bulk Create Master & Sessions).
     *
     * @param array $data
     * @return array
     */
    public function generateWizardSchedules(array $data): array {
        // Satu pola per mapel per kelas, termasuk pola nonaktif (bisa diaktifkan lagi)
        $taken = Schedule::with('subject')->where('class_id', $data['class_id'])
            ->whereIn('subject_id', array_column($data['patterns'], 'subject_id'))->first();
        if ($taken) {
            return $this->rejected("{$taken->subject?->name} sudah punya pola di kelas ini. Gunakan Ubah Pola atau Tambah Pertemuan.");
        }

        if ($problems = $this->wizardConflicts($data)) {
            return $this->rejected($this->summarize($problems));
        }

        try {
            DB::beginTransaction();
            
            $class = ClassRoom::with('students')->findOrFail($data['class_id']);
            $studentIds = $class->students->pluck('id')->toArray();
            $scheduleMap = []; 

            // 1. Buat Data Master Schedule untuk setiap pola mata pelajaran
            foreach ($data['patterns'] as $pattern) {
                $schedule = Schedule::create([
                    'class_id'             => $data['class_id'],
                    'subject_id'           => $pattern['subject_id'],
                    'tentor_id'            => $pattern['tentor_id'],
                    'learning_location_id' => $data['location_id'] ?? null,
                    'room_name'            => $data['room_name'] ?? null,
                    'meeting_url'          => $data['meeting_url'] ?? null,
                    'day_of_week'          => $pattern['day_of_week'],
                    'start_time'           => $pattern['start_time'],
                    'end_time'             => $pattern['end_time'],
                    'is_active'            => true,
                ]);

                if (!empty($studentIds)) {
                    $schedule->students()->sync($studentIds);
                }
                $scheduleMap[$pattern['subject_id']] = $schedule->id;
            }

            // 2. Insert Seluruh Sesi KBM
            $sessionsToInsert = [];
            $now = now();
            
            foreach ($data['sessions'] as $session) {
                $dayOfWeek = date('w', strtotime($session['session_date']));
                $sessionsToInsert[] = [
                    'id'           => Str::uuid(),
                    'schedule_id'  => $scheduleMap[$session['subject_id']], 
                    'subject_id'   => $session['subject_id'],
                    'tentor_id'    => $session['tentor_id'],
                    'location_id'  => $data['location_id'] ?? null,
                    'room_name'    => $data['room_name'] ?? null,
                    'meeting_url'  => $data['meeting_url'] ?? null,
                    'meeting_no'   => $session['meeting_no'],
                    'session_date' => $session['session_date'],
                    'day_of_week'  => $dayOfWeek,
                    'start_time'   => $session['start_time'] . ':00',
                    'end_time'     => $session['end_time'] . ':00',
                    'status'       => 'SCHEDULED',
                    'created_at'   => $now,
                    'updated_at'   => $now,
                ];
            }

            ScheduleSession::insert($sessionsToInsert);
            DB::commit();

            return $this->buildSuccessResponse('Berhasil men-generate Pola Jadwal Induk dan ' . count($sessionsToInsert) . ' sesi KBM.');
        } catch (Throwable $e) {
            DB::rollBack();
            return $this->handleException('Gagal men-generate Pola Jadwal dari Wizard.', $e);
        }
    }


    /**
     * Memperbarui Master Pola Jadwal dan menerapkan efeknya ke Sesi
     */
    public function updateSchedulePattern(Schedule $schedule, array $data): array {
        // Isian yang tidak dikirim tetap seperti semula (lokasi kosong tidak menghapus lokasi sesi)
        $locationId = $data['location_id'] ?? null;
        $text = array_intersect_key($data, array_flip(['room_name', 'meeting_url']));

        // 1. Validasi bentrok untuk pola master
        $validation = $this->validateSchedule([
            'day_of_week'         => $data['day_of_week'],
            'start_time'          => $data['start_time'],
            'end_time'            => $data['end_time'],
            'tentor_id'           => $data['tentor_id'],
            'class_id'            => $schedule->class_id,
            'location_id'         => $locationId ?? $schedule->learning_location_id,
            'room_name'           => array_key_exists('room_name', $text) ? $text['room_name'] : $schedule->room_name,
            'exclude_schedule_id' => $schedule->id,
        ]);
        if (!$validation['available']) {
            return $this->rejected($this->describeConflict($validation['conflicts'][0]));
        }

        // 2. Sesi yang ikut berubah, dengan tanggal barunya
        $newDay = (int) $data['day_of_week'];
        $changes = ['day_of_week' => $newDay, 'start_time' => $data['start_time'], 'end_time' => $data['end_time'], 'tentor_id' => $data['tentor_id']]
            + ($locationId ? ['location_id' => $locationId] : []) + $text;
        $moves = $data['apply_method'] === 'none' ? collect() : $this->plannedMoves($schedule, $data, $newDay);

        $schedule->loadMissing('classroom');
        $slots = $moves->map(fn($move) => $this->slot($schedule, $move['session']->replicate()->fill($changes + ['session_date' => $move['date']])->getAttributes(), $move['session']->id));
        if ($problems = $this->conflictsFor($slots, $moves->pluck('session.id')->all())) {
            return $this->rejected($this->summarize($problems));
        }

        try {
            DB::transaction(function () use ($schedule, $data, $newDay, $locationId, $text, $changes, $moves) {
                $schedule->update([
                    'day_of_week'          => $newDay,
                    'start_time'           => $data['start_time'],
                    'end_time'             => $data['end_time'],
                    'tentor_id'            => $data['tentor_id'],
                    'learning_location_id' => $locationId ?? $schedule->learning_location_id,
                ] + $text);

                foreach ($moves as $move) {
                    $before = $move['session']->only(['session_date', 'start_time']);
                    $move['session']->update($changes + ['session_date' => $move['date']]);
                    $this->recordMove($move['session'], $before, 'Pola jadwal diubah');
                }
                $this->closePendingRequests($moves->pluck('session.id')->all(), 'Jadwal sesi diubah oleh admin.');

                if ($moves->isNotEmpty()) {
                    $first = $moves->sortBy('date')->first();
                    app(ScheduleNotifier::class)->patternChanged($schedule, $moves->count(), $first['date'], $data['start_time'],
                        $moves->map(fn($move) => $move['session']->getPrevious()['tentor_id'] ?? null)->push($data['tentor_id']));
                }
            });

            return $this->buildSuccessResponse('Pola Jadwal Master berhasil diperbarui.');
        } catch (\Throwable $e) {
            return $this->handleException('Gagal memperbarui Pola Jadwal.', $e);
        }
    }

    /**
     * Tanggal baru tiap sesi yang belum dimulai: hari baru di minggu yang sama, tidak mundur melewati
     * batas berlaku, dan tidak menumpuk dengan sesi sebelumnya (digeser sepekan).
     */
    private function plannedMoves(Schedule $schedule, array $data, int $newDay): \Illuminate\Support\Collection {
        $from = $data['apply_method'] === 'date' ? Carbon::parse($data['apply_date'])->toDateString() : LocalTime::today();
        $previous = null;

        return $schedule->sessions()->where('status', 'SCHEDULED')->whereDate('session_date', '>=', $from)
            ->reorder()->orderBy('session_date')->orderBy('meeting_no')->get()
            ->map(function (ScheduleSession $session) use ($from, $newDay, &$previous) {
                $date = Carbon::parse($session->session_date)->startOfWeek(Carbon::SUNDAY)->addDays($newDay);
                if ($date->toDateString() < $from) $date->addWeek();
                if ($previous && $date->lte($previous)) $date = $previous->copy()->addWeek();
                $previous = $date->copy();

                return ['session' => $session, 'date' => $date->toDateString()];
            });
    }

    /**
     * Mengaktifkan/Menonaktifkan Master Jadwal
     */
    public function toggleScheduleStatus(Schedule $schedule, bool $isActive): array {
        if ($isActive) {
            $schedule->update(['is_active' => true]);
            return $this->buildSuccessResponse('Pola jadwal diaktifkan.');
        }

        // Sesi mendatang ikut dibatalkan; tidak dikembalikan otomatis saat diaktifkan lagi
        $cancelled = DB::transaction(function () use ($schedule) {
            $sessions = self::upcoming($schedule->id)->get();
            $ids = $sessions->pluck('id')->all();
            ScheduleSession::whereIn('id', $ids)->update(['status' => 'CANCELLED', 'reason' => 'Pola dinonaktifkan', 'updated_at' => now()]);
            $this->closePendingRequests($ids, 'Sesi dibatalkan: pola jadwal dinonaktifkan.', location: true);
            $schedule->update(['is_active' => false]);
            app(ScheduleNotifier::class)->cancelled($schedule, $sessions, 'Pola dinonaktifkan');

            return count($ids);
        });

        return $this->buildSuccessResponse('Pola jadwal dinonaktifkan.' . ($cancelled ? " {$cancelled} sesi mendatang dibatalkan." : ''));
    }

    /** Angka kartu di halaman Jadwal; sesi batal tidak dihitung. */
    public function summary(): array {
        $today = Carbon::parse(LocalTime::today());
        $sessions = fn() => ScheduleSession::where('status', '!=', 'CANCELLED');

        return [
            'today'            => $sessions()->whereDate('session_date', $today->toDateString())->count(),
            'week'             => $sessions()->whereBetween('session_date', [
                $today->copy()->startOfWeek(Carbon::MONDAY)->toDateString(),
                $today->copy()->endOfWeek(Carbon::SUNDAY)->toDateString(),
            ])->count(),
            'active_patterns'  => Schedule::where('is_active', true)->count(),
            'pending_requests' => RescheduleRequest::where('status', 'PENDING')->count()
                + LocationChangeRequest::where('status', 'PENDING')->count(),
        ];
    }

    /** Sesi pola yang belum dimulai, mulai hari ini. */
    public static function upcoming(string $scheduleId): Builder {
        return ScheduleSession::where('schedule_id', $scheduleId)
            ->whereIn('status', self::NOT_STARTED)
            ->whereDate('session_date', '>=', LocalTime::today());
    }

    /** Menambah pertemuan mingguan setelah sesi terakhir pola (atau mulai $startDate). */
    public function addSessions(Schedule $schedule, int $count, ?string $startDate = null): array {
        if (!$schedule->is_active) {
            return $this->rejected('Aktifkan pola jadwal terlebih dahulu.');
        }

        $last = $schedule->sessions()->where('status', '!=', 'CANCELLED')->reorder()->max('session_date');
        $date = Carbon::parse(max($startDate ?? LocalTime::today(), $last ? Carbon::parse($last)->addDay()->toDateString() : ''));
        while ($date->dayOfWeek !== (int) $schedule->day_of_week) $date->addDay();

        $schedule->loadMissing('classroom');
        $number = (int) $schedule->sessions()->reorder()->max('meeting_no');
        $slots = collect(range(1, $count))->map(fn($i) => $this->slot($schedule, [
            'schedule_id'  => $schedule->id,
            'subject_id'   => $schedule->subject_id,
            'tentor_id'    => $schedule->tentor_id,
            'location_id'  => $schedule->learning_location_id,
            'room_name'    => $schedule->room_name,
            'meeting_url'  => $schedule->meeting_url,
            'meeting_no'   => $number + $i,
            'session_date' => $date->copy()->addWeeks($i - 1)->toDateString(),
            'day_of_week'  => (int) $schedule->day_of_week,
            'start_time'   => substr($schedule->start_time, 0, 5),
            'end_time'     => substr($schedule->end_time, 0, 5),
            'status'       => 'SCHEDULED',
        ]));

        if ($problems = $this->conflictsFor($slots)) {
            return $this->rejected($this->summarize($problems));
        }

        DB::transaction(fn() => $slots->each(fn(ScheduleSession $slot) => ScheduleSession::create($slot->getAttributes())));

        return $this->buildSuccessResponse("{$count} pertemuan ditambahkan.");
    }

    /**
     * Menghapus data jadwal.
     *
     * @param Schedule $schedule
     * @return array Response JSON-ready
     */
    public function deleteSchedule(Schedule $schedule): array {
        // Sesi & absensi ikut terhapus (CASCADE), padahal bisa menjadi dasar tagihan/honor:
        // jadwal yang sudah berjalan hanya boleh dinonaktifkan.
        $used = $schedule->sessions()
            ->where(fn ($q) => $q->whereIn('status', ['IN_PROGRESS', 'COMPLETED'])
                ->orWhereHas('studentAttendances')
                ->orWhereHas('tentorAttendance'))
            ->exists();
        if ($used) {
            return $this->buildErrorResponse('Jadwal ini sudah memiliki sesi yang berjalan atau absensi sehingga tidak dapat dihapus. Nonaktifkan jadwal sebagai gantinya.') + ['code' => 422];
        }

        try {
            DB::transaction(function () use ($schedule) {
                // Dicatat sebelum cascade: peserta perlu tahu sesi mendatang yang hilang
                $upcoming = self::upcoming($schedule->id)->get();
                $schedule->loadMissing(['classroom', 'subject']);
                $schedule->delete();
                app(ScheduleNotifier::class)->cancelled($schedule, $upcoming, 'Pola dihapus');
            });

            return $this->buildSuccessResponse(
                message: 'Jadwal berhasil dihapus.'
            );
        } catch (Throwable $e) {
            return $this->handleException('Gagal menghapus jadwal.', $e);
        }
    }

    /**
     * Menguji dan memvalidasi apakah payload jadwal mengalami bentrok.
     *
     * @param array $data
     * @return array
     */
    public function validateSchedule(array $data): array {
        $schedules = $this->scheduleQuery()->get();

        $result = $this->checkConflict(
            schedules: $schedules,
            day: $data['day_of_week'],
            startTime: $data['start_time'],
            endTime: $data['end_time'],
            tentorId: $data['tentor_id'] ?? null,
            classroomId: $data['class_id'] ?? null,
            locationId: $data['location_id'] ?? null,
            roomName: $data['room_name'] ?? null,
            excludeScheduleId: $data['exclude_schedule_id'] ?? null
        );

        return $result;
    }

    /**
     * Memeriksa bentrok jadwal dari koleksi data.
     *
     * @param Collection $schedules
     * @param int $day
     * @param string $startTime
     * @param string $endTime
     * @param string|null $tentorId
     * @param string|null $classroomId
     * @param string|null $locationId
     * @param string|null $roomName
     * @param string|null $excludeScheduleId
     * @return array
     */
    public function checkConflict(
        Collection $schedules,
        int $day,
        string $startTime,
        string $endTime,
        ?string $tentorId = null,
        ?string $classroomId = null,
        ?string $locationId = null,
        ?string $roomName = null,
        ?string $excludeScheduleId = null
    ): array {
        $conflicts = [];

        foreach ($schedules as $schedule) {
            if ($excludeScheduleId && $schedule->id === $excludeScheduleId) {
                continue;
            }

            if ($schedule->day_of_week != $day) {
                continue;
            }

            if (!$this->overlap($startTime, $endTime, $schedule->start_time, $schedule->end_time)) {
                continue;
            }

            $this->checkTentorConflict($conflicts, $schedule, $tentorId);
            $this->checkClassroomConflict($conflicts, $schedule, $classroomId);
            $this->checkRoomConflict($conflicts, $schedule, $locationId, $roomName);
        }

        return [
            'available' => empty($conflicts),
            'status'    => empty($conflicts) ? self::STATUS_FREE : self::STATUS_CONFLICT,
            'conflicts' => array_values($conflicts),
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | PROTECTED CORE & PIPELINE METHODS
    |--------------------------------------------------------------------------
    */

    /**
     * Eloquent Builder Query Dasar.
     *
     * @return Builder
     */
    protected function scheduleQuery(): Builder {
        return Schedule::query()
            ->with($this->relations)
            ->where('is_active', true)
            ->orderBy('day_of_week')
            ->orderBy('start_time');
    }

    /*
    |--------------------------------------------------------------------------
    | HELPER & FORMATTER METHODS
    |--------------------------------------------------------------------------
    */

    protected function checkTentorConflict(array &$conflicts, Schedule $schedule, ?string $tentorId): void {
        if ($tentorId && $schedule->tentor_id === $tentorId) {
            $conflicts[] = $this->buildConflict('tentor', 'Tentor sudah memiliki jadwal pada slot ini.', $schedule);
        }
    }

    protected function checkClassroomConflict(array &$conflicts, Schedule $schedule, ?string $classroomId): void {
        if ($classroomId && $schedule->class_id === $classroomId) {
            $conflicts[] = $this->buildConflict('classroom', 'Kelas sudah memiliki jadwal pada slot ini.', $schedule);
        }
    }

    protected function checkRoomConflict(array &$conflicts, Schedule $schedule, ?string $locationId, ?string $roomName): void {
        if (!empty($locationId) && !empty($roomName)) {
            if ($schedule->learning_location_id === $locationId && $schedule->room_name === $roomName) {
                $conflicts[] = $this->buildConflict('room', 'Ruangan sudah digunakan pada waktu tersebut.', $schedule);
            }
        }
    }

    protected function buildConflict(string $type, string $message, Schedule $schedule): array {
        return [
            'type'     => $type,
            'message'  => $message,
            'schedule' => $this->formatSchedule($schedule),
        ];
    }

    protected function formatSchedule(Schedule $schedule): array {
        return [
            'id'            => $schedule->id,
            'class_id'      => $schedule->class_id,
            'class_name'    => optional($schedule->classroom)->name ?? optional($schedule->classroom)->class_name,
            'class_type'    => optional($schedule->classroom)->class_type,
            'subject_id'    => $schedule->subject_id,
            'subject_name'  => optional($schedule->subject)->name ?? optional($schedule->subject)->subject_name,
            'tentor_id'     => $schedule->tentor_id,
            'tentor_name'   => optional(optional($schedule->tentor)->user)->full_name ?? optional(optional($schedule->tentor)->user)->name,
            'location_id'   => $schedule->learning_location_id,
            'location_name' => optional($schedule->location)->location_name,
            'room_name'     => $schedule->room_name,
            'meeting_url'   => $schedule->meeting_url,
            'day_of_week'   => $schedule->day_of_week,
            'start_time'    => substr($schedule->start_time, 0, 5),
            'end_time'      => substr($schedule->end_time, 0, 5),
            'is_active'     => $schedule->is_active,
        ];
    }

    /** Pengajuan yang menunggu untuk sesi yang sudah diubah/dibatalkan tidak relevan lagi. */
    private function closePendingRequests(array $sessionIds, string $note, bool $location = false): void {
        if (!$sessionIds) return;

        $closer = app(PendingRequestCloser::class);
        $closer->reschedules($sessionIds, $note, Auth::id());
        // Pengajuan lokasi yang masih menunggu tetap bisa diputuskan bila sesi hanya dipindah
        if ($location) $closer->locations($sessionIds, $note, Auth::id());
    }

    /** $before: [session_date, start_time] sebelum diubah; tanpa perubahan tanggal/jam tidak dicatat. */
    private function recordMove(ScheduleSession $session, array $before, ?string $reason): void {
        $slot = fn($date, $time) => substr((string) $date, 0, 10) . ' ' . substr((string) $time, 0, 5);
        if ($slot($before['session_date'], $before['start_time']) === $slot($session->session_date, $session->start_time)) return;

        SessionMove::create([
            'session_id' => $session->id,
            'from_date'  => $before['session_date'], 'from_start_time' => $before['start_time'],
            'to_date'    => $session->session_date,  'to_start_time'   => $session->start_time,
            'reason'     => $reason, 'moved_by' => Auth::id(),
        ]);

        // Lokasi sementara disetujui untuk tanggal itu; ganti jam saja tetap memakainya
        if (substr((string) $before['session_date'], 0, 10) !== substr((string) $session->session_date, 0, 10)) {
            app(LocationChangeRequestService::class)->revokeForSession($session, 'Sesi dipindah ke tanggal lain. Ajukan lagi bila masih diperlukan.', Auth::id());
        }
    }

    /** Sesi rencana (belum tentu tersimpan) untuk dicek bentrok. */
    private function slot(Schedule $schedule, array $values, ?string $id = null): ScheduleSession {
        $slot = new ScheduleSession(Arr::except($values, ['id', 'created_at', 'updated_at']));
        if ($id) $slot->id = $id;

        return $slot->setRelation('schedule', $schedule);
    }

    /**
     * Satu aturan bentrok untuk semua jalur: tiap rencana dicek terhadap sesi tersimpan
     * (tentor, kelas, siswa, ruang) dan terhadap rencana lain.
     *
     * @return list<string>
     */
    private function conflictsFor(\Illuminate\Support\Collection $slots, array $ignore = []): array {
        $checker = app(SessionConflictService::class);
        $problems = [];
        $seen = [];

        foreach ($slots as $slot) {
            $start = substr($slot->start_time, 0, 5);
            $end = substr($slot->end_time, 0, 5);
            $date = Carbon::parse($slot->session_date)->toDateString();
            $label = Carbon::parse($date)->locale('id')->translatedFormat('D, j M Y');

            foreach ($checker->find($slot, $date, $start, $end, null, $ignore) as $message) {
                $problems[] = "{$label}: {$message}";
            }
            foreach ($seen[$date] ?? [] as [$otherStart, $otherEnd]) {
                if ($this->overlap($start, $end, $otherStart, $otherEnd)) {
                    $problems[] = "{$label}: dua sesi kelas ini bertumpuk.";
                }
            }
            $seen[$date][] = [$start, $end];
        }

        return $problems;
    }

    private function summarize(array $problems): string {
        $more = count($problems) - 3;

        return 'BENTROK. ' . implode(' ', array_slice($problems, 0, 3)) . ($more > 0 ? " Dan {$more} bentrok lainnya." : '');
    }

    private function wizardConflicts(array $data): array {
        $class = ClassRoom::findOrFail($data['class_id']);
        $schedule = (new Schedule([
            'class_id'             => $class->id,
            'learning_location_id' => $data['location_id'] ?? null,
            'room_name'            => $data['room_name'] ?? null,
        ]))->setRelation('classroom', $class);

        return $this->conflictsFor(collect($data['sessions'])->map(fn($session) => $this->slot($schedule, [
            'tentor_id'    => $session['tentor_id'],
            'subject_id'   => $session['subject_id'],
            'location_id'  => $data['location_id'] ?? null,
            'room_name'    => $data['room_name'] ?? null,
            'session_date' => $session['session_date'],
            'start_time'   => $session['start_time'],
            'end_time'     => $session['end_time'],
        ])));
    }

    private function notStarted(ScheduleSession $session): bool {
        return in_array($session->status, self::NOT_STARTED, true);
    }

    /** Penolakan karena aturan (422), pesannya aman ditampilkan. */
    private function rejected(string $message): array {
        return $this->buildErrorResponse($message) + ['code' => 422];
    }

    private function describeConflict(array $conflict): string {
        $other = $conflict['schedule'];
        $day = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][$other['day_of_week']] ?? '';

        return "BENTROK JADWAL: {$conflict['message']} ({$other['subject_name']} di {$other['class_name']}, {$day} {$other['start_time']}-{$other['end_time']}).";
    }

    protected function overlap(string $startA, string $endA, string $startB, string $endB): bool {
        $timeStartA = strtotime(substr($startA, 0, 5));
        $timeEndA   = strtotime(substr($endA, 0, 5));
        $timeStartB = strtotime(substr($startB, 0, 5));
        $timeEndB   = strtotime(substr($endB, 0, 5));

        return ($timeStartA < $timeEndB && $timeEndA > $timeStartB);
    }

    /*
    |--------------------------------------------------------------------------
    | STANDARDIZED RESPONSE HELPERS
    |--------------------------------------------------------------------------
    */

    protected function buildSuccessResponse(string $message, ?array $schedule = null): array {
        return [
            'success'      => true,
            'message'      => $message,
            'schedule'     => $schedule,
            'conflicts'    => [],
            'alternatives' => [],
        ];
    }

    protected function buildErrorResponse(string $message, array $conflicts = [], array $alternatives = []): array {
        return [
            'success'      => false,
            'message'      => $message,
            'schedule'     => null,
            'conflicts'    => $conflicts,
            'alternatives' => $alternatives,
        ];
    }

    protected function handleException(string $defaultMessage, Throwable $e): array {
        Log::error($defaultMessage . ' Error: ' . $e->getMessage(), [
            'exception' => $e,
        ]);

        // Detail exception hanya di log; klien menerima pesan umum (LOW-01)
        return $this->buildErrorResponse(
            message: $defaultMessage . ' Coba lagi atau hubungi admin.'
        );
    }

    /**
     * Memvalidasi array pola jadwal (Wizard Step 2) terhadap database & internal patterns.
     *
     * @param array $patterns
     * @return array
     */
    public function validateWizardPatterns(array $patterns, ?string $classId = null): array {
        $existingSchedules = $this->scheduleQuery()->get();

        // Satu kelas tidak bisa mengikuti dua pelajaran sekaligus, siapa pun tentornya
        foreach ($patterns as $i => $a) {
            foreach (array_slice($patterns, $i + 1) as $b) {
                if ((int) $a['day_of_week'] === (int) $b['day_of_week'] && $this->overlap($a['start_time'], $a['end_time'], $b['start_time'], $b['end_time'])) {
                    return ['success' => false, 'message' => 'BENTROK: dua mata pelajaran di kelas ini dijadwalkan pada hari dan jam yang bertumpuk.'];
                }
            }
            $taken = $classId ? $existingSchedules->first(fn($s) => $s->class_id === $classId && $s->day_of_week == $a['day_of_week']
                && $this->overlap($a['start_time'], $a['end_time'], $s->start_time, $s->end_time)) : null;
            if ($taken) {
                return ['success' => false, 'message' => "BENTROK: kelas ini sudah punya jadwal {$taken->subject?->name} pada hari dan jam tersebut."];
            }
        }

        foreach ($patterns as $index => $pattern) {
            $day = (int) $pattern['day_of_week'];
            $startTime = $pattern['start_time'];
            $endTime = $pattern['end_time'];
            $tentorId = $pattern['tentor_id'] ?? null;
            $subjectName = $pattern['subject_name'] ?? 'Mata Pelajaran';
            $tentorName = $pattern['tentor_name'] ?? 'Tentor';

            // 1. Validasi terhadap Database Master Schedule yang sudah ada
            foreach ($existingSchedules as $schedule) {
                if ($schedule->day_of_week == $day && 
                    $schedule->tentor_id === $tentorId && 
                    $this->overlap($startTime, $endTime, $schedule->start_time, $schedule->end_time)) {
                    
                    $conflictDayName = config("schedule.days.{$day}", 'Hari Terkait');
                    $classNm = optional($schedule->classroom)->name ?? optional($schedule->classroom)->class_name ?? 'Kelas Lain';
                    $subName = optional($schedule->subject)->name ?? optional($schedule->subject)->subject_name ?? '';
                    $timeA = substr($schedule->start_time, 0, 5);
                    $timeB = substr($schedule->end_time, 0, 5);

                    return [
                        'success' => false,
                        'message' => "⚠️ BENTROK JADWAL: Tentor {$tentorName} sudah mengajar {$subName} di {$classNm} pada hari {$conflictDayName} jam {$timeA} - {$timeB}."
                    ];
                }
            }
        }

        return [
            'success' => true,
            'message' => 'Semua pola jadwal valid dan tidak ada bentrok.'
        ];
    }

    /**
     * Membatalkan sebuah Schedule Session
     * 
     * @param ScheduleSession $session
     * @param array $data (Berisi 'reason')
     * @return array
     */
    public function cancelSession(ScheduleSession $session, array $data): array {
        // Sesi yang sudah berjalan/selesai tidak boleh dibatalkan (absensi & honor sudah tercatat)
        if (!$this->notStarted($session)) {
            return $this->rejected('Hanya sesi yang belum dimulai yang dapat dibatalkan.');
        }
        try {
            DB::beginTransaction();
            $session->status = 'CANCELLED';
            $session->reason = $data['reason'] ?? 'Dibatalkan tanpa alasan spesifik';
            $session->save();
            $this->closePendingRequests([$session->id], 'Sesi dibatalkan oleh admin.', location: true);
            app(ScheduleNotifier::class)->cancelled($session->schedule, collect([$session]), $session->reason);
            DB::commit();

            return $this->buildSuccessResponse('Sesi berhasil dibatalkan.');
        } catch (Throwable $e) {
            DB::rollBack();
            return $this->handleException('Gagal membatalkan sesi.', $e);
        }
    }

    /**
     * Memperbarui detail operasional (tanpa mengubah waktu/bentrok)
     */
    public function updateSessionDetails(ScheduleSession $session, array $data): array {
        if (!$this->notStarted($session)) {
            return $this->rejected('Hanya sesi yang belum dimulai yang dapat diubah.');
        }

        try {
            // Isian yang dikirim kosong memang dikosongkan
            $session->update(array_intersect_key($data, array_flip(['meeting_url', 'room_name', 'note'])));

            return $this->buildSuccessResponse('Detail sesi berhasil diperbarui.');
        } catch (Throwable $e) {
            return $this->handleException('Gagal memperbarui detail sesi.', $e);
        }
    }

    /**
     * Memvalidasi potensi bentrok saat Reschedule Sesi
     */
    public function validateRescheduleSession(array $data): array {
        // Empat aturan bentrok (tentor, kelas sama, siswa di kelas lain, ruang) - lihat SessionConflictService
        $session = ScheduleSession::findOrFail($data['schedule_session_id']);
        $conflicts = app(SessionConflictService::class)->find(
            $session, $data['session_date'], $data['start_time'], $data['end_time'], $data['tentor_id'] ?? null
        );

        if ($conflicts) {
            return ['success' => false, 'message' => '⚠️ BENTROK: ' . implode(' ', $conflicts), 'conflicts' => $conflicts];
        }

        return ['success' => true, 'message' => 'Jadwal baru tersedia.'];
    }

    /**
     * Mengeksekusi perubahan jadwal (Reschedule)
     */
    public function rescheduleSession(ScheduleSession $session, array $data): array {
        // Sesi berjalan/selesai menjadi dasar absensi, tagihan, dan honor
        if (!$this->notStarted($session)) {
            return $this->rejected('Hanya sesi yang belum dimulai yang dapat dipindah.');
        }

        // Validasi keamanan ekstra sebelum commit
        $validation = $this->validateRescheduleSession(array_merge($data, ['schedule_session_id' => $session->id]));
        if (!$validation['success']) {
            return $this->rejected($validation['message']);
        }

        try {
            DB::beginTransaction();

            // Ubah string date ke day of week index
            $sessionDate = $data['session_date'] ?? $session->session_date;
            $dayOfWeek = date('w', strtotime($data['session_date']));

            $before = $session->only(['session_date', 'start_time', 'tentor_id']);

            $session->update([
                'session_date' => $sessionDate,
                'day_of_week'  => $dayOfWeek,
                'start_time'   => $data['start_time'],
                'end_time'     => $data['end_time'],
                'tentor_id'    => $data['tentor_id'],
                'room_name'    => $data['room_name'] ?? $session->room_name,
                'meeting_url'  => $data['meeting_url'] ?? $session->meeting_url,
                'status'       => 'RESCHEDULED',
                'reason'       => $data['reason'] ?? 'Reschedule operasional',
                'note'         => $data['note'] ?? null,
            ]);

            $this->recordMove($session, $before, $data['reason'] ?? null);

            // Persetujuan pengajuan menutup pengajuan lainnya sendiri
            if (empty($data['from_request'])) {
                $this->closePendingRequests([$session->id], 'Sesi sudah dipindahkan oleh admin.');
            }
            app(ScheduleNotifier::class)->moved($session, $before, $data['skip_user_id'] ?? null);

            DB::commit();
            return $this->buildSuccessResponse('Sesi berhasil di-reschedule.');
        } catch (Throwable $e) {
            DB::rollBack();
            return $this->handleException('Gagal me-reschedule sesi.', $e);
        }
    }
}