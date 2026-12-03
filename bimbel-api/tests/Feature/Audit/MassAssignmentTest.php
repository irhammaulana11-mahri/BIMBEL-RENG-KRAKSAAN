<?php

namespace Tests\Feature\Audit;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/**
 * Audit backend BE-A05: bidang yang tidak boleh diatur pengguna portal (peran, email, status, kepemilikan) diselipkan
 * ke permintaan yang sah, lalu diperiksa di database bahwa nilainya diabaikan.
 */
class MassAssignmentTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
        Storage::fake('local');
    }

    private function userRow(string $id): object {
        return DB::table('master.users')->where('id', $id)->first(['role_id', 'email', 'name', 'is_active']);
    }

    private function injected(): array {
        return [
            'role_id' => DB::table('master.roles')->where('role_name', 'super_admin')->value('id'),
            'role' => 'super_admin', 'email' => 'penyusup@uji.test', 'name' => 'Diubah Penyusup', 'is_active' => false,
            'user_id' => $this->f['admin'], 'id' => $this->f['admin'],
        ];
    }

    public function test_profil_orang_tua_mengabaikan_bidang_akun(): void {
        $before = $this->userRow($this->f['puA']);
        $this->api('PUT', '/parent/profile', $this->tokenFor($this->f['puA']), ['address' => 'Alamat Baru Uji'] + $this->injected())->assertOk();

        $this->assertEquals($before, $this->userRow($this->f['puA']), 'Bidang akun orang tua berubah');
        $this->assertSame($this->f['puA'], DB::table('master.parents')->where('id', $this->f['pA'])->value('user_id'));
    }

    public function test_profil_tentor_mengabaikan_bidang_akun_dan_tarif(): void {
        $before = $this->userRow($this->f['tuA']);
        $this->api('PUT', '/tentor/profile', $this->tokenFor($this->f['tuA']),
            ['address' => 'Alamat Baru Uji', 'rate_per_session' => 999999] + $this->injected())->assertOk();

        $this->assertEquals($before, $this->userRow($this->f['tuA']), 'Bidang akun tentor berubah');
        $row = DB::table('master.tentors')->where('id', $this->f['tA'])->first();
        $this->assertSame($this->f['tuA'], $row->user_id);
        $this->assertNotEquals(999999, (float) ($row->rate_per_session ?? 0), 'Tentor bisa menaikkan tarifnya sendiri');
    }

    public function test_pembayaran_orang_tua_selalu_pending_walau_mengirim_status_confirmed(): void {
        $res = $this->api('POST', "/parent/invoices/{$this->f['invA']}/payments", $this->tokenFor($this->f['puA']), [
            'amount' => 1000, 'payment_date' => '2026-10-10', 'payment_channel' => 'BCA',
            'proof' => UploadedFile::fake()->create('bukti.pdf', 10, 'application/pdf'),
            'status' => 'CONFIRMED', 'verified_by' => $this->f['admin'], 'student_id' => $this->f['sB'], 'total_amount' => 999999999,
        ]);
        $res->assertSuccessful();

        $p = DB::table('finance.payments')->orderByDesc('created_at')->first();
        $this->assertSame('PENDING', $p->status);
        $this->assertSame($this->f['sA'], $p->student_id, 'Pembayaran dialihkan ke siswa lain');
        $this->assertEquals(1000, (float) $p->total_amount);
        $this->assertSame('UNPAID', DB::table('finance.invoices')->where('id', $this->f['invA'])->value('status'));
    }

    public function test_pengajuan_pindah_jadwal_selalu_pending(): void {
        // Sesi harus masih terjadwal dan di masa depan agar boleh diajukan
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssA'])->update(['status' => 'SCHEDULED', 'session_date' => '2026-11-05']);
        $this->api('POST', "/parent/sessions/{$this->f['ssA']}/reschedule-requests", $this->tokenFor($this->f['puA']), [
            'proposed_date' => '2026-11-20', 'proposed_start_time' => '15:00', 'reason' => 'alasan uji',
            'status' => 'APPROVED', 'reviewed_by' => $this->f['admin'], 'requested_by' => $this->f['puB'], 'requester_type' => 'TENTOR',
        ])->assertSuccessful();

        $r = DB::table('academic.reschedule_requests')->where('session_id', $this->f['ssA'])->first();
        $this->assertSame('PENDING', $r->status);
        $this->assertSame($this->f['puA'], $r->requested_by);
        $this->assertSame('PARENT', $r->requester_type);
        $this->assertNull($r->reviewed_by);
    }

    public function test_pendaftaran_anak_selalu_pending_dan_milik_pengaju(): void {
        $level = $this->insert('master.education_levels', ['level_code' => 'UJI', 'education_level' => 'SD', 'grade_level' => '1', 'display_name' => 'SD Kelas 1', 'is_active' => true]);
        $this->api('POST', '/parent/student-registrations', $this->tokenFor($this->f['puA']), [
            'full_name' => 'Anak Uji Baru', 'gender' => 'L', 'education_level_id' => $level,
            'status' => 'APPROVED', 'parent_id' => $this->f['pB'], 'student_id' => $this->f['sB'], 'reviewed_by' => $this->f['admin'],
        ])->assertSuccessful();

        $r = DB::table('master.student_registration_requests')->where('full_name', 'Anak Uji Baru')->first();
        $this->assertSame('PENDING', $r->status);
        $this->assertSame($this->f['pA'], $r->parent_id);
        $this->assertNull($r->student_id);
        $this->assertNull($r->reviewed_by);
    }
}
