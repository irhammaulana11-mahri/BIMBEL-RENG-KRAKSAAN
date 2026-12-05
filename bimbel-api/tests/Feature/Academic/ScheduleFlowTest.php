<?php

namespace Tests\Feature\Academic;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Menu Jadwal: satu aturan bentrok, nonaktifkan pola, tambah pertemuan, pengajuan menggantung. */
class ScheduleFlowTest extends TestCase
{
    use BuildsAuditFixtures;

    private string $token;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        Carbon::setTestNow(Carbon::parse('2027-02-01 08:00', 'Asia/Jakarta'));
        $this->token = $this->tokenFor($this->f['admin']);
        DB::table('academic.schedules')->whereIn('id', [$this->f['schA'], $this->f['schB']])->update(['is_active' => true, 'day_of_week' => 1, 'start_time' => '08:00', 'end_time' => '09:00']);
        // Senin 1 Mar 2027: sesi kelas A (tentor A); sesi kelas B (tentor B) di jam lain
        $this->update_('A', ['status' => 'SCHEDULED', 'session_date' => '2027-03-01', 'start_time' => '08:00', 'end_time' => '09:00']);
        $this->update_('B', ['status' => 'SCHEDULED', 'session_date' => '2027-03-02', 'start_time' => '13:00', 'end_time' => '14:00']);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function update_(string $k, array $values): void
    {
        DB::table('academic.schedule_sessions')->where('id', $this->f["ss$k"])->update($values);
    }

    private function row(string $id): object
    {
        return DB::table('academic.schedule_sessions')->where('id', $id)->first();
    }

    private function send(string $method, string $uri, array $data = [])
    {
        return $this->api($method, $uri, $this->token, $data);
    }

    private function extraSession(string $k, int $meeting, string $date, array $values = []): string
    {
        return $this->insert('academic.schedule_sessions', $values + [
            'schedule_id' => $this->f["sch$k"], 'subject_id' => $this->f['subject'], 'tentor_id' => $this->f["t$k"], 'meeting_no' => $meeting,
            'session_date' => $date, 'day_of_week' => Carbon::parse($date)->dayOfWeek, 'start_time' => '08:00', 'end_time' => '09:00', 'status' => 'SCHEDULED',
        ]);
    }

    private function wizard(array $sessions, array $patterns = null)
    {
        $pattern = ['subject_id' => $this->f['subject'], 'tentor_id' => $this->f['tB'], 'day_of_week' => 1, 'start_time' => '08:00', 'end_time' => '09:00'];
        $sessions = array_map(fn($s, $i) => $s + ['subject_id' => $this->f['subject'], 'tentor_id' => $this->f['tB'], 'meeting_no' => $i + 1, 'start_time' => '08:00', 'end_time' => '09:00'], $sessions, array_keys($sessions));

        // Kelas baru tanpa pola: satu mapel hanya boleh punya satu pola per kelas
        $class = $this->insert('academic.classes', ['name' => 'Kelas Baru', 'class_type' => 'REGULER', 'is_active' => true]);
        $location = $this->insert('academic.learning_locations', ['code' => 'W' . substr($class, 0, 8), 'location_name' => 'Gedung', 'address' => 'x', 'latitude' => -7.7, 'longitude' => 113.4, 'radius_meter' => 100, 'is_active' => true]);

        return $this->send('POST', '/admin/schedules/wizard', ['class_id' => $class, 'location_id' => $location, 'patterns' => $patterns ?? [$pattern], 'sessions' => $sessions]);
    }

    public function test_wizard_menolak_sesi_bentrok_dengan_sesi_yang_sudah_ada(): void
    {
        $before = DB::table('academic.schedules')->count();

        $response = $this->wizard([['session_date' => '2027-03-01', 'tentor_id' => $this->f['tA']]])->assertStatus(422);

        $this->assertStringContainsString('sudah mengajar', $response->json('message'));
        $this->assertSame($before, DB::table('academic.schedules')->count());
    }

    public function test_wizard_menolak_sesi_bertumpuk_dan_isian_tidak_masuk_akal(): void
    {
        $response = $this->wizard([['session_date' => '2027-04-05'], ['session_date' => '2027-04-05', 'tentor_id' => $this->f['tA']]])->assertStatus(422);
        $this->assertStringContainsString('bertumpuk', $response->json('message'));

        $pattern = ['subject_id' => $this->f['subject'], 'tentor_id' => $this->f['tB'], 'day_of_week' => 1, 'start_time' => '08:00', 'end_time' => '09:00'];
        $this->wizard([['session_date' => '2027-04-05']], [$pattern, ['day_of_week' => 2] + $pattern])->assertStatus(422);
        $this->wizard([['session_date' => '2027-04-05', 'end_time' => '07:00']])->assertStatus(422);
    }

    public function test_langkah_pola_menolak_dua_mapel_satu_kelas_di_jam_sama(): void
    {
        $pattern = ['subject_id' => $this->f['subject'], 'day_of_week' => 5, 'start_time' => '10:00', 'end_time' => '11:00'];

        $response = $this->send('POST', '/admin/schedules/wizard/validate', ['class_id' => $this->f['cB'], 'patterns' => [
            $pattern + ['tentor_id' => $this->f['tA']], $pattern + ['tentor_id' => $this->f['tB']],
        ]])->assertStatus(422);

        $this->assertStringContainsString('kelas', strtolower($response->json('message')));
    }

    private function applyPattern(array $values = [])
    {
        return $this->send('PUT', "/admin/schedules/{$this->f['schA']}/pattern", $values + ['day_of_week' => 2, 'start_time' => '13:00', 'end_time' => '14:00', 'tentor_id' => $this->f['tA'], 'apply_method' => 'uncompleted']);
    }

    public function test_ubah_pola_menolak_bila_sesi_hasil_pindahan_bentrok(): void
    {
        // Selasa 2 Mar 13:00 sudah dipakai tentor B
        $response = $this->applyPattern(['tentor_id' => $this->f['tB']]);

        $response->assertStatus(422);
        $this->assertSame('2027-03-01', $this->row($this->f['ssA'])->session_date);
    }

    public function test_ubah_pola_tidak_menumpuk_dua_sesi_di_tanggal_sama(): void
    {
        Carbon::setTestNow(Carbon::parse('2027-03-03 08:00', 'Asia/Jakarta'));
        $this->token = $this->tokenFor($this->f['admin']); // token lama sudah kedaluwarsa di jam ini
        // Kamis minggu ini dan Senin minggu depan sama-sama jatuh ke Selasa depan bila dihitung sendiri-sendiri
        $this->update_('A', ['session_date' => '2027-03-04']);
        $next = $this->extraSession('A', 2, '2027-03-08');

        $this->applyPattern()->assertOk();

        $this->assertSame('2027-03-09', $this->row($this->f['ssA'])->session_date);
        $this->assertSame('2027-03-16', $this->row($next)->session_date);
    }

    private function pendingRequests(string $session): void
    {
        $this->insert('academic.reschedule_requests', ['session_id' => $session, 'requested_by' => $this->f['tuA'], 'requester_type' => 'PARENT',
            'original_date' => '2027-03-01', 'original_start_time' => '08:00', 'proposed_date' => '2027-03-10', 'proposed_start_time' => '08:00', 'proposed_end_time' => '09:00', 'reason' => 'x', 'status' => 'PENDING']);
        $this->insert('academic.location_change_requests', ['session_id' => $session, 'requested_by' => $this->f['tuA'], 'requester_type' => 'PARENT',
            'location_name' => 'Rumah', 'address' => 'x', 'latitude' => -7.7, 'longitude' => 113.4, 'reason' => 'x', 'status' => 'PENDING']);
    }

    private function statuses(string $session): array
    {
        return [
            DB::table('academic.reschedule_requests')->where('session_id', $session)->value('status'),
            DB::table('academic.location_change_requests')->where('session_id', $session)->value('status'),
        ];
    }

    public function test_nonaktifkan_pola_membatalkan_sesi_mendatang_saja(): void
    {
        $past = $this->extraSession('A', 2, '2027-01-04');
        $done = $this->extraSession('A', 3, '2027-03-08', ['status' => 'COMPLETED']);
        $this->pendingRequests($this->f['ssA']);

        $this->send('GET', "/admin/schedules/{$this->f['schA']}/overview")->assertOk()->assertJsonPath('data.upcoming', 1);
        $this->send('PUT', "/admin/schedules/{$this->f['schA']}/toggle-status", ['is_active' => false])
            ->assertOk()->assertJsonPath('message', 'Pola jadwal dinonaktifkan. 1 sesi mendatang dibatalkan.');

        $this->assertSame('CANCELLED', $this->row($this->f['ssA'])->status);
        $this->assertSame('Pola dinonaktifkan', $this->row($this->f['ssA'])->reason);
        $this->assertSame('SCHEDULED', $this->row($past)->status);
        $this->assertSame('COMPLETED', $this->row($done)->status);
        $this->assertSame(['REJECTED', 'REJECTED'], $this->statuses($this->f['ssA']));
        $this->assertSame('SCHEDULED', $this->row($this->f['ssB'])->status);
    }

    private function addMeetings(array $values = [])
    {
        return $this->send('POST', "/admin/schedules/{$this->f['schA']}/sessions", $values + ['count' => 2]);
    }

    public function test_tambah_pertemuan_melanjutkan_nomor_dan_tanggal(): void
    {
        $location = $this->insert('academic.learning_locations', ['code' => 'JDW', 'location_name' => 'Gedung', 'address' => 'x', 'latitude' => -7.7, 'longitude' => 113.4, 'radius_meter' => 100, 'is_active' => true]);
        DB::table('academic.schedules')->where('id', $this->f['schA'])->update(['learning_location_id' => $location, 'room_name' => 'A1']);
        $last = (int) $this->row($this->f['ssA'])->meeting_no;

        $this->addMeetings()->assertCreated()->assertJsonPath('message', '2 pertemuan ditambahkan.');

        $new = DB::table('academic.schedule_sessions')->where('schedule_id', $this->f['schA'])->where('id', '!=', $this->f['ssA'])->orderBy('session_date')->get();
        $this->assertSame(['2027-03-08', '2027-03-15'], $new->pluck('session_date')->all());
        $this->assertSame([$last + 1, $last + 2], $new->pluck('meeting_no')->all());
        $this->assertSame([$location, 'A1', 'SCHEDULED'], [$new[0]->location_id, $new[0]->room_name, $new[0]->status]);
    }

    public function test_tambah_pertemuan_bisa_mulai_dari_tanggal_tertentu_dan_menolak_bentrok(): void
    {
        $this->addMeetings(['count' => 1, 'start_date' => '2027-04-01'])->assertCreated();
        $this->assertTrue(DB::table('academic.schedule_sessions')->where('schedule_id', $this->f['schA'])->where('session_date', '2027-04-05')->exists());

        $this->extraSession('B', 2, '2027-04-12', ['tentor_id' => $this->f['tA']]);
        $response = $this->addMeetings(['count' => 1])->assertStatus(422);
        $this->assertStringContainsString('sudah mengajar', $response->json('message'));

        DB::table('academic.schedules')->where('id', $this->f['schA'])->update(['is_active' => false]);
        $this->addMeetings()->assertStatus(422);
    }

    public function test_batal_sesi_menutup_pengajuan_yang_menunggu(): void
    {
        $this->pendingRequests($this->f['ssA']);

        $this->send('PUT', "/admin/schedules/sessions/{$this->f['ssA']}/cancel", ['reason' => 'Libur'])->assertOk();

        $this->assertSame(['REJECTED', 'REJECTED'], $this->statuses($this->f['ssA']));
    }

    public function test_pindah_oleh_admin_menutup_pengajuan_pindah_saja(): void
    {
        $this->pendingRequests($this->f['ssA']);

        $this->send('PUT', "/admin/schedules/sessions/{$this->f['ssA']}/reschedule", ['session_date' => '2027-03-09', 'start_time' => '08:00', 'end_time' => '09:00', 'tentor_id' => $this->f['tA'], 'reason' => 'x'])->assertOk();

        $this->assertSame(['REJECTED', 'PENDING'], $this->statuses($this->f['ssA']));
    }

    public function test_menyetujui_pengajuan_tetap_tercatat_disetujui(): void
    {
        $this->pendingRequests($this->f['ssA']);
        $id = DB::table('academic.reschedule_requests')->value('id');

        $this->send('PATCH', "/admin/reschedule-requests/$id/approve", ['review_note' => 'Silakan'])->assertOk();

        $request = DB::table('academic.reschedule_requests')->where('id', $id)->first();
        $this->assertSame(['APPROVED', 'Silakan'], [$request->status, $request->review_note]);
    }

    public function test_buat_jadwal_tanpa_cek_bentrok_sudah_tidak_ada(): void
    {
        $this->send('POST', '/admin/schedules', [])->assertStatus(405);
    }
}
