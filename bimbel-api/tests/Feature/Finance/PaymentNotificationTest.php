<?php

namespace Tests\Feature\Finance;

use App\Models\Admin\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/**
 * Notifikasi alur pembayaran: tagihan terbit, bukti diunggah, diterima, ditolak.
 */
class PaymentNotificationTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
        Storage::fake('local');
    }

    /** @return list<array> isi notifikasi milik satu pengguna */
    private function notificationsOf(string $key, ?string $kind = null): array {
        return User::findOrFail($this->f[$key])->notifications()->get()
            ->map(fn($n) => $n->data)
            ->filter(fn($d) => $kind === null || $d['kind'] === $kind)
            ->values()->all();
    }

    private function uploadProof(): \Illuminate\Testing\TestResponse {
        return $this->api('POST', "/parent/invoices/{$this->f['invA']}/payments", $this->tokenFor($this->f['puA']), [
            'amount' => 300000, 'payment_date' => '2026-10-29', 'payment_channel' => 'BRI',
            'proof' => UploadedFile::fake()->create('bukti.pdf', 20, 'application/pdf'),
        ]);
    }

    public function test_bukti_diunggah_memberi_tahu_admin_aktif_saja(): void {
        $nonaktif = $this->makeUser('Admin Lama', 'lama@uji.test', 'admin');
        DB::table('master.users')->where('id', $nonaktif)->update(['is_active' => false]);

        $this->uploadProof()->assertOk();

        foreach (['admin', 'super'] as $key) {
            $n = $this->notificationsOf($key, 'payment_submitted');
            $this->assertCount(1, $n, $key);
            $this->assertSame('/admin/finance?tab=payment', $n[0]['link']);
            $this->assertStringContainsString('Siswa A', $n[0]['message']);
            $this->assertStringContainsString('300.000', $n[0]['message']);
        }
        $this->assertSame(0, User::findOrFail($nonaktif)->notifications()->count());
        $this->assertSame([], $this->notificationsOf('puA'));
    }

    public function test_unggahan_yang_ditolak_sistem_tidak_menambah_notifikasi(): void {
        $this->uploadProof()->assertOk();
        $this->uploadProof()->assertUnprocessable(); // masih ada yang menunggu verifikasi

        $this->assertCount(1, $this->notificationsOf('admin', 'payment_submitted'));
    }

    public function test_pembayaran_diterima_memberi_tahu_orang_tua_siswa_itu(): void {
        $id = $this->uploadProof()->json('data.id');

        $this->api('PATCH', "/admin/finance/payments/$id/approve", $this->tokenFor($this->f['admin']))->assertOk();

        $n = $this->notificationsOf('puA', 'payment_approved');
        $this->assertCount(1, $n);
        $this->assertSame('/parent/billing', $n[0]['link']);
        $this->assertStringContainsString('300.000', $n[0]['message']);
        $this->assertSame([], $this->notificationsOf('puB'));
    }

    public function test_pembayaran_ditolak_memberi_tahu_orang_tua_beserta_alasan(): void {
        $id = $this->uploadProof()->json('data.id');

        $this->api('PATCH', "/admin/finance/payments/$id/reject", $this->tokenFor($this->f['admin']), ['reason' => 'Bukti buram'])->assertOk();

        $n = $this->notificationsOf('puA', 'payment_rejected');
        $this->assertCount(1, $n);
        $this->assertSame('/parent/billing', $n[0]['link']);
        $this->assertSame('Bukti buram', $n[0]['details']['Alasan']);
        $this->assertSame([], $this->notificationsOf('puB'));
    }

    public function test_tagihan_bulanan_terbit_memberi_tahu_tiap_orang_tua_sekali(): void {
        $this->insert('finance.fee_rules', ['rule_type' => 'BILLING', 'method' => 'PER_MEETING', 'name' => 'Les reguler',
            'amount' => 100000, 'counted_statuses' => '["HADIR"]', 'is_active' => true, 'effective_from' => '2026-01-01']);
        DB::table('finance.invoices')->delete();
        $admin = $this->tokenFor($this->f['admin']);
        $body = ['period' => '2026-10', 'due_date' => '2026-10-30'];

        $this->api('POST', '/admin/finance/invoices/generate', $admin, $body)->assertOk();
        // Dijalankan ulang: tagihan sudah ada, tidak ada pemberitahuan baru
        $this->api('POST', '/admin/finance/invoices/generate', $admin, $body)->assertOk();

        foreach (['puA', 'puB'] as $key) {
            $n = $this->notificationsOf($key, 'invoice_issued');
            $this->assertCount(1, $n, $key);
            $this->assertSame('/parent/billing', $n[0]['link']);
            $this->assertStringContainsString('100.000', $n[0]['message']);
        }
    }

    public function test_tagihan_manual_memberi_tahu_orang_tua(): void {
        $package = $this->insert('website.packages', ['package_code' => 'UJI', 'package_name' => 'Paket Uji', 'default_price' => 200000]);
        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['package_id' => $package]);

        $this->api('POST', '/admin/finance/invoices', $this->tokenFor($this->f['admin']), [
            'student_id' => $this->f['sA'], 'class_id' => $this->f['cA'], 'due_date' => '2026-11-05',
            'items' => [['item_type' => 'OTHER', 'item_name' => 'Modul', 'quantity' => 1, 'unit_price' => 50000]],
        ])->assertCreated();

        $this->assertCount(1, $this->notificationsOf('puA', 'invoice_issued'));
        $this->assertSame([], $this->notificationsOf('puB'));
    }

    public function test_pembayaran_yang_dicatat_admin_memberi_tahu_orang_tua(): void {
        $this->api('POST', '/admin/finance/payments', $this->tokenFor($this->f['admin']), [
            'student_id' => $this->f['sA'], 'payment_date' => '2026-10-20', 'payment_method' => 'CASH',
            'allocations' => [['invoice_id' => $this->f['invA'], 'amount' => 100000]],
        ])->assertSuccessful();

        $n = $this->notificationsOf('puA', 'payment_recorded');
        $this->assertCount(1, $n);
        $this->assertSame('/parent/billing', $n[0]['link']);
        $this->assertStringContainsString('tunai', $n[0]['message']);
        $this->assertStringContainsString('100.000', $n[0]['message']);
        $this->assertSame([], $this->notificationsOf('puB'));
    }

    public function test_tagihan_dibatalkan_memberi_tahu_orang_tua_beserta_alasan(): void {
        $this->api('PATCH', "/admin/finance/invoices/{$this->f['invA']}/cancel", $this->tokenFor($this->f['admin']), ['reason' => 'Dobel dibuat'])->assertOk();

        $n = $this->notificationsOf('puA', 'invoice_cancelled');
        $this->assertCount(1, $n);
        $this->assertSame('Dobel dibuat', $n[0]['details']['Alasan']);
        $this->assertSame([], $this->notificationsOf('puB'));
    }

    public function test_pengingat_menjelang_dan_lewat_jatuh_tempo_dikirim_sekali(): void {
        // Fixture: tagihan A & B terbit 1 Okt, jatuh tempo 30 Okt; tagihan B sudah ada bukti menunggu
        $this->api('POST', "/parent/invoices/{$this->f['invB']}/payments", $this->tokenFor($this->f['puB']), [
            'amount' => 300000, 'payment_date' => '2026-10-20', 'payment_channel' => 'BRI',
            'proof' => UploadedFile::fake()->create('bukti.pdf', 20, 'application/pdf'),
        ])->assertOk();

        $this->travelTo('2026-10-26 01:00:00');   // H-4: belum waktunya
        $this->artisan('finance:remind-invoices')->assertSuccessful();
        $this->assertSame([], $this->notificationsOf('puA'));

        $this->travelTo('2026-10-27 01:00:00');   // H-3
        $this->artisan('finance:remind-invoices')->assertSuccessful();
        $this->travelTo('2026-10-28 01:00:00');
        $this->artisan('finance:remind-invoices')->assertSuccessful();
        $soon = $this->notificationsOf('puA', 'invoice_due_soon');
        $this->assertCount(1, $soon);
        $this->assertStringContainsString('30 Oktober 2026', $soon[0]['message']);
        $this->assertSame('/parent/billing', $soon[0]['link']);

        $this->travelTo('2026-10-31 01:00:00');   // lewat
        $this->artisan('finance:remind-invoices')->assertSuccessful();
        $this->artisan('finance:remind-invoices')->assertSuccessful();
        $this->assertCount(1, $this->notificationsOf('puA', 'invoice_overdue'));
        $this->assertSame([], $this->notificationsOf('puB', 'invoice_overdue'));
    }

    public function test_tagihan_lunas_tidak_diingatkan(): void {
        DB::table('finance.invoices')->update(['status' => 'PAID', 'paid_amount' => 300000, 'remaining_amount' => 0]);

        $this->travelTo('2026-11-05 01:00:00');
        $this->artisan('finance:remind-invoices')->assertSuccessful();

        $this->assertSame([], $this->notificationsOf('puA'));
    }

    public function test_pengingat_tidak_dikirim_selama_pemulihan_data(): void {
        $this->mock(\App\Services\System\BackupService::class)->shouldReceive('restoreInProgress')->andReturn([]);

        $this->travelTo('2026-11-05 01:00:00');
        $this->artisan('finance:remind-invoices')->assertSuccessful();

        $this->assertSame([], $this->notificationsOf('puA'));
    }

    public function test_pintasan_dashboard_membuka_tab_yang_sesuai(): void {
        $links = collect($this->api('GET', '/admin/dashboard', $this->tokenFor($this->f['admin']))->assertOk()->json('data.inbox'))
            ->pluck('link', 'key');

        $this->assertSame('/admin/finance?tab=payment', $links['payments']);
        $this->assertSame('/admin/finance?tab=invoice&overdue=1', $links['overdue']);
    }
}
