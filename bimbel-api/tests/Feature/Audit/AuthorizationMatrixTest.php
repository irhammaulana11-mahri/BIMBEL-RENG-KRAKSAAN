<?php

namespace Tests\Feature\Audit;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/**
 * Audit backend fase 2 (BE-A03/BE-A04): pemeriksaan menyeluruh autentikasi dan otorisasi atas SELURUH route API.
 *
 * - Tanpa token: setiap route non-publik harus 401 (daftar route publik ditulis eksplisit di sini, bukan dibaca dari route).
 * - Lintas peran: setiap route yang diberi `role:` harus 403 untuk peran lain, termasuk untuk ID yang tidak ada
 *   (agar peran salah tidak bisa membedakan "ada" dan "tidak ada").
 * - Penjaga drift: route baru tanpa `role:` harus didaftarkan di sini secara sadar.
 * - IDOR horizontal: pengguna A tidak bisa membaca/mengubah data milik B pada portal orang tua, siswa, dan tentor.
 *
 * Semua permintaan hanya menyentuh database `bimbel_test` dengan data dummy.
 */
class AuthorizationMatrixTest extends TestCase
{
    use BuildsAuditFixtures;

    private const GHOST = '00000000-0000-4000-8000-000000000001';

    /** Route yang memang publik, ditulis eksplisit (bukan dibaca dari middleware agar bukan pemeriksaan melingkar). */
    private const PUBLIC_ROUTES = ['POST login', 'POST website/leads'];
    private const PUBLIC_GET_PATTERN = '#^website/(activities|article-categories|articles|banners|company-profiles|faqs|packages|testimonials)(/[^/]+)?$#';
    private const PUBLIC_GET_EXTRA = ['GET website/articles/slug/{slug}'];

    /** Route yang cukup `auth:sanctum` tanpa `role:`; kepemilikan diperiksa di controller/service. */
    private const AUTH_ONLY = [
        'POST logout', 'GET profile',
        'GET notifications', 'PATCH notifications/read-all', 'PATCH notifications/{id}/read',
        'GET materials/{material}/file',
    ];

    private const ROLES = ['admin', 'super_admin', 'tentor', 'orang_tua', 'siswa'];

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
    }

    // ------------------------------------------------------------------ pemetaan route

    /** @return list<array{method:string, uri:string, key:string, roles:?list<string>, auth:bool}> */
    private function apiRoutes(): array {
        $out = [];
        foreach (Route::getRoutes()->getRoutes() as $route) {
            if (!str_starts_with($route->uri(), 'api/')) continue;
            $method = collect($route->methods())->first(fn($m) => $m !== 'HEAD');
            $uri = substr($route->uri(), 4);
            $auth = false;
            $roleSets = [];
            foreach ($route->gatherMiddleware() as $mw) {
                if (!is_string($mw)) continue;
                if (str_starts_with($mw, 'auth') || str_contains($mw, 'Authenticate')) $auth = true;
                if (str_starts_with($mw, 'role:')) $roleSets[] = explode(',', Str::after($mw, 'role:'));
                elseif (str_contains($mw, 'RoleMiddleware:')) $roleSets[] = explode(',', Str::after($mw, 'RoleMiddleware:'));
            }
            // Beberapa grup `role:` bertumpuk (mis. backup): peran harus lolos SEMUA set → irisan
            $roles = $roleSets ? array_values(array_intersect(...$roleSets)) : null;
            $out[] = ['method' => $method, 'uri' => $uri, 'key' => "$method $uri", 'roles' => $roles, 'auth' => $auth];
        }
        return $out;
    }

    private function isPublic(array $r): bool {
        return in_array($r['key'], self::PUBLIC_ROUTES, true)
            || in_array($r['key'], self::PUBLIC_GET_EXTRA, true)
            || ($r['method'] === 'GET' && preg_match(self::PUBLIC_GET_PATTERN, $r['uri']) === 1);
    }

    private function concrete(string $uri): string {
        return '/' . preg_replace('/\{[^}]+\}/', self::GHOST, $uri);
    }

    private function userForRole(string $role): string {
        return match ($role) {
            'admin' => $this->f['admin'], 'super_admin' => $this->f['super'],
            'tentor' => $this->f['tuA'], 'orang_tua' => $this->f['puA'], 'siswa' => $this->f['suA'],
        };
    }

    // ------------------------------------------------------------------ A. struktur & peran

    public function test_jumlah_route_dan_peran_yang_dipakai_ada_di_database(): void {
        $routes = $this->apiRoutes();
        $this->assertGreaterThanOrEqual(300, count($routes), 'Jumlah route API tidak wajar');

        $used = collect($routes)->pluck('roles')->filter()->flatten()->unique()->sort()->values()->all();
        $inDb = DB::table('master.roles')->pluck('role_name')->sort()->values()->all();
        $this->assertSame([], array_values(array_diff($used, $inDb)), 'Ada nama peran di route yang tidak ada di master.roles (salah eja?)');
        $this->assertEqualsCanonicalizing(self::ROLES, $inDb);
    }

    public function test_route_tanpa_auth_persis_sama_dengan_daftar_publik(): void {
        $withoutAuth = collect($this->apiRoutes())->filter(fn($r) => !$r['auth'])->pluck('key')->sort()->values()->all();
        $explicit = collect($this->apiRoutes())->filter(fn($r) => $this->isPublic($r))->pluck('key')->sort()->values()->all();
        $this->assertSame($explicit, $withoutAuth, 'Ada route tanpa auth:sanctum di luar daftar publik, atau route publik yang diberi auth');
        $this->assertCount(19, $explicit);
    }

    public function test_route_tanpa_role_hanya_yang_didaftarkan_sadar(): void {
        $unguarded = collect($this->apiRoutes())
            ->filter(fn($r) => !$this->isPublic($r) && $r['roles'] === null)
            ->pluck('key')->sort()->values()->all();

        $expected = collect(self::AUTH_ONLY)->sort()->values()->all();
        $this->assertSame($expected, $unguarded, 'Route non-publik tanpa role: harus didaftarkan di AUTH_ONLY setelah ditinjau');
    }

    // ------------------------------------------------------------------ B. tanpa token

    public function test_semua_route_non_publik_menolak_tanpa_token(): void {
        $bad = [];
        $n = 0;
        foreach ($this->apiRoutes() as $r) {
            if ($this->isPublic($r)) continue;
            $n++;
            $status = $this->api($r['method'], $this->concrete($r['uri']))->getStatusCode();
            if ($status !== 401) $bad[] = "{$r['key']} → $status";
        }
        $this->assertGreaterThan(300, $n);
        $this->assertSame([], $bad, 'Route non-publik yang tidak mengembalikan 401 tanpa token');
    }

    public function test_route_publik_tidak_menuntut_token(): void {
        $bad = [];
        foreach ($this->apiRoutes() as $r) {
            if (!$this->isPublic($r) || $r['method'] !== 'GET') continue;
            $status = $this->api('GET', $this->concrete($r['uri']))->getStatusCode();
            if (in_array($status, [401, 403], true)) $bad[] = "{$r['key']} → $status";
        }
        $this->assertSame([], $bad);
    }

    // ------------------------------------------------------------------ C. lintas peran (vertikal)

    public function test_setiap_peran_ditolak_403_pada_route_peran_lain(): void {
        $tokens = [];
        foreach (self::ROLES as $role) $tokens[$role] = $this->tokenFor($this->userForRole($role));

        $bad = [];
        $checked = 0;
        foreach ($this->apiRoutes() as $r) {
            if ($r['roles'] === null) continue;
            foreach (self::ROLES as $role) {
                if (in_array($role, $r['roles'], true)) continue;
                $checked++;
                $status = $this->api($r['method'], $this->concrete($r['uri']), $tokens[$role])->getStatusCode();
                if ($status !== 403) $bad[] = "$role → {$r['key']} = $status";
            }
        }
        $this->assertGreaterThan(1000, $checked);
        $this->assertSame([], $bad, 'Permintaan lintas peran yang tidak 403 (404 berarti binding model berjalan sebelum cek peran)');
    }

    public function test_admin_biasa_ditolak_pada_backup_tetapi_super_admin_lolos_cek_peran(): void {
        $admin = $this->tokenFor($this->f['admin']);
        $super = $this->tokenFor($this->f['super']);
        $this->api('GET', '/admin/backups', $admin)->assertStatus(403);
        $this->api('GET', '/admin/backups/status', $admin)->assertStatus(403);
        $this->assertNotContains($this->api('GET', '/admin/backups/status', $super)->getStatusCode(), [401, 403]);
    }

    // ------------------------------------------------------------------ D. data respons sensitif

    public function test_login_dan_profil_tidak_membocorkan_password_atau_token_lama(): void {
        $res = $this->api('POST', '/login', null, ['email' => 'ortuA@uji.test', 'password' => self::PASSWORD])->assertOk();
        $json = json_encode($res->json());
        $this->assertStringNotContainsString('"password"', $json);
        $this->assertStringNotContainsString('remember_token', $json);
        $this->assertStringNotContainsString('Rahasia-Uji-1', $json);

        $profile = json_encode($this->api('GET', '/profile', $res->json('token'))->assertOk()->json());
        $this->assertStringNotContainsString('"password"', $profile);
        $this->assertStringNotContainsString('remember_token', $profile);
    }

    public function test_logout_mencabut_token_yang_dipakai(): void {
        $token = $this->api('POST', '/login', null, ['email' => 'siswaA@uji.test', 'password' => self::PASSWORD])->json('token');
        $this->api('GET', '/profile', $token)->assertOk();
        $this->api('POST', '/logout', $token)->assertOk();
        $this->api('GET', '/profile', $token)->assertStatus(401);
    }

    // ------------------------------------------------------------------ E. IDOR horizontal

    /** Data milik keluarga B yang tidak boleh disentuh pengguna A. */
    private function victimData(): array {
        $v = [];
        $v['reschedule'] = $this->insert('academic.reschedule_requests', [
            'session_id' => $this->f['ssB'], 'requested_by' => $this->f['puB'], 'requester_type' => 'PARENT', 'student_id' => $this->f['sB'],
            'original_date' => '2026-10-05', 'original_start_time' => '15:00', 'proposed_date' => '2026-11-20',
            'proposed_start_time' => '15:00', 'proposed_end_time' => '16:30', 'reason' => 'uji', 'status' => 'PENDING',
        ]);
        $v['reschedule_tentor'] = $this->insert('academic.reschedule_requests', [
            'session_id' => $this->f['ssB'], 'requested_by' => $this->f['tuB'], 'requester_type' => 'TENTOR',
            'original_date' => '2026-10-05', 'original_start_time' => '15:00', 'proposed_date' => '2026-11-21',
            'proposed_start_time' => '15:00', 'proposed_end_time' => '16:30', 'reason' => 'uji', 'status' => 'PENDING',
        ]);
        $v['location'] = $this->insert('academic.location_change_requests', [
            'session_id' => $this->f['ssB'], 'requested_by' => $this->f['puB'], 'requester_type' => 'PARENT', 'student_id' => $this->f['sB'],
            'location_name' => 'Lokasi Uji', 'address' => 'Alamat dummy', 'latitude' => -7.7, 'longitude' => 113.4, 'reason' => 'uji', 'status' => 'PENDING',
        ]);
        $v['registration'] = $this->insert('master.student_registration_requests', [
            'parent_id' => $this->f['pB'], 'full_name' => 'Calon Siswa Uji', 'status' => 'PENDING',
        ]);

        $exam = $this->insert('exam.exams', ['subject_id' => $this->f['subject'], 'title' => 'Ujian Uji', 'status' => 'PUBLISHED']);
        $v['exam'] = $exam;
        $v['result'] = $this->insert('exam.exam_results', ['exam_id' => $exam, 'student_id' => $this->f['sB'], 'status' => 'IN_PROGRESS', 'started_at' => now()]);

        $payroll = $this->insert('finance.payrolls', ['payroll_no' => 'PRL-UJI-B', 'period_month' => 10, 'period_year' => 2026, 'payroll_date' => '2026-10-31', 'status' => 'PAID', 'total_amount' => 100000]);
        $this->insert('finance.payroll_details', ['payroll_id' => $payroll, 'tentor_id' => $this->f['tB'], 'subtotal' => 100000]);
        $this->insert('finance.payroll_transfers', ['payroll_id' => $payroll, 'tentor_id' => $this->f['tB'], 'transfer_date' => '2026-10-31']);
        $v['payroll'] = $payroll;

        $v['notification'] = (string) Str::uuid();
        DB::table('public.notifications')->insert(['id' => $v['notification'], 'type' => 'uji', 'notifiable_type' => 'App\\Models\\Admin\\User',
            'notifiable_id' => $this->f['puB'], 'data' => json_encode(['title' => 'Uji']), 'created_at' => now(), 'updated_at' => now()]);

        $edu = $this->insert('master.education_levels', ['level_code' => 'UJI', 'education_level' => 'UJI', 'grade_level' => '1', 'display_name' => 'Uji']);
        $curriculum = $this->insert('academic.curriculums', ['subject_id' => $this->f['subject'], 'title' => 'Kurikulum Uji', 'education_level_id' => $edu]);
        $v['material'] = $this->insert('academic.materials', ['curriculum_id' => $curriculum, 'tentor_id' => $this->f['tB'], 'title' => 'Materi Uji', 'is_active' => true]);

        return $v;
    }

    public function test_idor_orang_tua_a_tidak_bisa_menyentuh_data_keluarga_b(): void {
        $v = $this->victimData();
        $t = $this->tokenFor($this->f['puA']);

        foreach ([
            ['PATCH', "/parent/reschedule-requests/{$v['reschedule']}/cancel"],
            ['PATCH', "/parent/location-requests/{$v['location']}/cancel"],
            ['PATCH', "/parent/student-registrations/{$v['registration']}/cancel"],
            ['GET', "/parent/payments/{$this->f['invB']}/proof"],
        ] as [$m, $uri]) {
            $status = $this->api($m, $uri, $t)->getStatusCode();
            $this->assertContains($status, [403, 404], "$m $uri → $status");
        }

        // Tidak ada perubahan pada data korban
        $this->assertSame('PENDING', DB::table('academic.reschedule_requests')->where('id', $v['reschedule'])->value('status'));
        $this->assertSame('PENDING', DB::table('academic.location_change_requests')->where('id', $v['location'])->value('status'));
        $this->assertSame('PENDING', DB::table('master.student_registration_requests')->where('id', $v['registration'])->value('status'));
    }

    public function test_idor_siswa_a_tidak_bisa_menyentuh_hasil_ujian_dan_sesi_siswa_b(): void {
        $v = $this->victimData();
        $t = $this->tokenFor($this->f['suA']);

        foreach ([
            ['GET', "/student/exam-results/{$v['result']}"],
            ['PUT', "/student/exam-results/{$v['result']}/answers"],
            ['POST', "/student/exam-results/{$v['result']}/submit"],
            ['GET', "/student/sessions/{$this->f['ssB']}"],
        ] as [$m, $uri]) {
            $status = $this->api($m, $uri, $t, $m === 'PUT' ? ['question_id' => self::GHOST, 'answer' => 'x'] : [])->getStatusCode();
            $this->assertContains($status, [403, 404], "$m $uri → $status");
        }
        $this->assertSame('IN_PROGRESS', DB::table('exam.exam_results')->where('id', $v['result'])->value('status'), 'Hasil ujian B berubah oleh siswa A');
    }

    public function test_idor_tentor_a_tidak_bisa_menyentuh_honor_dan_pengajuan_tentor_b(): void {
        $v = $this->victimData();
        $t = $this->tokenFor($this->f['tuA']);

        foreach ([
            ['GET', "/tentor/honor/{$v['payroll']}/slip"],
            ['GET', "/tentor/honor/{$v['payroll']}/transfer-proof"],
            ['POST', "/tentor/honor/{$v['payroll']}/receipt"],
            ['PATCH', "/tentor/reschedule-requests/{$v['reschedule_tentor']}/cancel"],
            ['GET', "/tentor/exam-results/{$v['result']}"],
            ['PUT', "/tentor/exam-results/{$v['result']}/grade"],
            ['GET', "/tentor/sessions/{$this->f['ssB']}/workspace"],
        ] as [$m, $uri]) {
            $status = $this->api($m, $uri, $t, $m === 'POST' ? ['status' => 'RECEIVED'] : [])->getStatusCode();
            $this->assertContains($status, [403, 404, 422], "$m $uri → $status");
            $this->assertNotContains($status, [200, 201, 204], "$m $uri berhasil untuk tentor lain");
        }
        $this->assertSame('PENDING', DB::table('academic.reschedule_requests')->where('id', $v['reschedule_tentor'])->value('status'));
        $this->assertNull(DB::table('finance.payroll_transfers')->where('payroll_id', $v['payroll'])->value('receipt_status') ?? null,
            'Konfirmasi honor tentor B berubah oleh tentor A');
    }

    public function test_materi_hanya_bisa_dibuka_pihak_yang_berhak(): void {
        $v = $this->victimData();
        $uri = "/materials/{$v['material']}/file";

        // Orang tua tidak pernah berhak; tentor lain (bukan pengampu mapel ini) dan siswa di luar kelasnya tidak berhak
        foreach (['puA', 'puB'] as $u) {
            $this->assertSame(403, $this->api('GET', $uri, $this->tokenFor($this->f[$u]))->getStatusCode(), "orang tua $u");
        }
        foreach (['suA', 'suB'] as $u) {
            $this->assertContains($this->api('GET', $uri, $this->tokenFor($this->f[$u]))->getStatusCode(), [403, 404], "siswa $u");
        }
        $this->assertContains($this->api('GET', $uri, $this->tokenFor($this->f['tuA']))->getStatusCode(), [403, 404], 'tentor A (bukan pembuat)');
    }

    public function test_notifikasi_orang_tua_b_tidak_bisa_ditandai_dibaca_oleh_a(): void {
        $v = $this->victimData();
        $this->api('PATCH', "/notifications/{$v['notification']}/read", $this->tokenFor($this->f['puA']));
        $this->assertNull(DB::table('public.notifications')->where('id', $v['notification'])->value('read_at'), 'Notifikasi B ditandai dibaca oleh A');

        $list = $this->api('GET', '/notifications', $this->tokenFor($this->f['puA']))->assertOk()->json();
        $this->assertStringNotContainsString($v['notification'], json_encode($list), 'Daftar notifikasi A memuat notifikasi B');
    }
}
