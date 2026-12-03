<?php

namespace Tests\Feature\Audit;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/**
 * Audit backend BE-A05: ketahanan terhadap input rusak pada SELURUH route API, dengan peran yang berhak.
 *
 * Tiap permintaan dibungkus savepoint sendiri: error SQL (mis. 22P02 pada UUID tidak valid) membatalkan transaksi PostgreSQL,
 * sehingga tanpa savepoint satu error akan meracuni permintaan berikutnya dan menghasilkan 500 palsu.
 * Mode debug dimatikan agar respons meniru produksi; kebocoran detail internal diperiksa pada setiap respons.
 *
 * Routes dengan efek di luar database (pg_dump/backup, panggilan AI eksternal) dikecualikan.
 */
class InputRobustnessTest extends TestCase
{
    use BuildsAuditFixtures;

    private const GHOST = '00000000-0000-4000-8000-000000000001';

    /** Route yang tidak ditembak: efek samping di luar database. */
    private const SKIP_PREFIX = ['admin/backups', 'admin/progress-reports/ai-recommendation'];

    /**
     * Temuan yang sudah diketahui dan dicatat (BE-009 s.d. BE-015) disimpan di known_input_errors.json. Test gagal bila
     * hasil berbeda dari daftar itu: 5xx baru tidak bisa lolos diam-diam, dan perbaikan memaksa daftar diperbarui.
     * Perbarui daftar setelah ditinjau: UPDATE_KNOWN=1 php artisan test tests/Feature/Audit/InputRobustnessTest.php
     */
    private const KNOWN_FILE = __DIR__ . '/known_input_errors.json';

    private function assertKnown(string $key, array $observed, string $message): void {
        $known = is_file(self::KNOWN_FILE) ? json_decode(file_get_contents(self::KNOWN_FILE), true) : [];
        sort($observed);
        if (getenv('UPDATE_KNOWN')) {
            $known[$key] = $observed;
            ksort($known);
            file_put_contents(self::KNOWN_FILE, json_encode($known, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n");
        }
        $this->assertSame($known[$key] ?? [], $observed, $message);
    }

    private const LEAK_PATTERNS = ['SQLSTATE', 'Stack trace', '/vendor/', '/app/Http', '/app/Services', 'PDOException', 'Illuminate\\', 'QueryException', 'syntax error', 'relation "'];

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
        config(['app.debug' => false]);
    }

    // ------------------------------------------------------------------ pemetaan

    /** @return list<array{method:string, uri:string, roles:?list<string>, key:string}> */
    private function routes(): array {
        $out = [];
        foreach (Route::getRoutes()->getRoutes() as $route) {
            if (!str_starts_with($route->uri(), 'api/')) continue;
            $uri = substr($route->uri(), 4);
            foreach (self::SKIP_PREFIX as $p) if (str_starts_with($uri, $p)) continue 2;
            $method = collect($route->methods())->first(fn($m) => $m !== 'HEAD');
            $roles = null;
            foreach ($route->gatherMiddleware() as $mw) {
                if (is_string($mw) && str_starts_with($mw, 'role:')) {
                    $set = explode(',', Str::after($mw, 'role:'));
                    $roles = $roles === null ? $set : array_values(array_intersect($roles, $set));
                }
            }
            $out[] = ['method' => $method, 'uri' => $uri, 'roles' => $roles, 'key' => "$method $uri"];
        }
        return $out;
    }

    private function tokenForRoute(array $r): ?string {
        $role = $r['roles'][0] ?? 'admin';
        return $this->tokenFor(match ($role) {
            'admin' => $this->f['admin'], 'super_admin' => $this->f['super'],
            'tentor' => $this->f['tuA'], 'orang_tua' => $this->f['puA'], 'siswa' => $this->f['suA'],
        });
    }

    private function withParams(string $uri, string $value): string {
        return '/' . preg_replace('/\{[^}]+\}/', $value, $uri);
    }

    /** Kirim satu permintaan di dalam savepoint, lalu batalkan. @return array{0:int,1:string} */
    private function shoot(string $method, string $uri, ?string $token, array $data = []): array {
        DB::beginTransaction();
        try {
            $res = $this->api($method, $uri, $token, $data);
            return [$res->getStatusCode(), (string) $res->getContent()];
        } finally {
            DB::rollBack();
        }
    }

    private function junkBody(): array {
        return [
            'name' => ['x'], 'title' => ['x'], 'email' => ['a' => 1], 'password' => str_repeat('A', 10000), 'password_confirmation' => ['x'],
            'amount' => 'abc', 'total_amount' => -5, 'date' => '9999-99-99', 'payment_date' => 'bukan-tanggal', 'due_date' => ['x'],
            'per_page' => -1, 'page' => 'x', 'status' => ['x'], 'id' => 'not-uuid', 'student_id' => 'not-a-uuid', 'class_id' => [1],
            'subject_id' => 'zzz', 'tentor_id' => null, 'month' => 'zzzzzzz', 'period' => 'zzzz', 'year' => 'abcd', 'file' => 'bukan-berkas',
            'items' => 'str', 'answers' => 'x', 'question_id' => 'bad', 'start_time' => '99:99', 'proposed_date' => 'x', 'latitude' => 'abc',
            'longitude' => 1e308, 'reason' => str_repeat('é', 10000), 'note' => ['x'], 'sessions' => 'x', 'students' => 'x', 'days' => 'x',
        ];
    }

    // ------------------------------------------------------------------ uji

    public function test_id_di_path_yang_bukan_uuid_atau_tidak_ada_tidak_pernah_500(): void {
        $bad = [];
        $n = 0;
        foreach ($this->routes() as $r) {
            if (!str_contains($r['uri'], '{')) continue;
            $token = $this->tokenForRoute($r);
            foreach (['bukan-uuid', 'DROP TABLE x;--', self::GHOST] as $value) {
                $n++;
                [$status, $body] = $this->shoot($r['method'], $this->withParams($r['uri'], rawurlencode($value)), $token);
                if ($status >= 500) $bad[] = "{$r['key']} ← " . ($value === self::GHOST ? 'uuid-tak-ada' : (str_starts_with($value, 'DROP') ? 'teks-sql' : $value)) . " = $status";
            }
        }
        $this->assertGreaterThan(300, $n);
        $this->assertKnown('path', $bad, 'Route dengan ID di path yang menghasilkan 5xx');
    }

    public function test_body_kosong_dan_body_bertipe_salah_tidak_pernah_500_pada_route_tulis(): void {
        $bad = [];
        $n = 0;
        foreach ($this->routes() as $r) {
            if (in_array($r['method'], ['GET'], true)) continue;
            $token = $this->tokenForRoute($r);
            $uri = $this->withParams($r['uri'], self::GHOST);
            foreach (['kosong' => [], 'junk' => $this->junkBody()] as $label => $body) {
                $n++;
                [$status] = $this->shoot($r['method'], $uri, $token, $body);
                if ($status >= 500) $bad[] = "{$r['key']} [$label] = $status";
            }
        }
        $this->assertGreaterThan(300, $n);
        $this->assertKnown('body', $bad, 'Route tulis yang menghasilkan 5xx pada input rusak');
    }

    public function test_query_string_aneh_tidak_pernah_500_pada_route_baca(): void {
        $queries = [
            'per_page=0', 'per_page=-1', 'per_page=abc', 'per_page[]=1', 'page=-5', 'page=abc', 'search[]=x', 'search=' . '%25_%25',
            'keyword[]=x', 'month=zzzzzzz', 'mode=bulanan&month=zzzz', 'date=9999-99-99', 'period=zzzz', 'from=x&to=y', 'status[]=A',
            'sort=drop', 'class_id=bukan-uuid', 'student_id[]=1', 'subject_id=zzz',
        ];
        $bad = [];
        $n = 0;
        foreach ($this->routes() as $r) {
            if ($r['method'] !== 'GET' || str_contains($r['uri'], '{')) continue;
            if (str_ends_with($r['uri'], '/pdf') || str_ends_with($r['uri'], '/export')) continue;
            $token = $this->tokenForRoute($r);
            foreach ($queries as $q) {
                $n++;
                [$status] = $this->shoot('GET', '/' . $r['uri'] . '?' . $q, $token);
                if ($status >= 500) $bad[] = "{$r['uri']}?$q = $status";
            }
        }
        $this->assertGreaterThan(500, $n);
        $this->assertKnown('query', $bad, 'Route baca yang menghasilkan 5xx pada query aneh');
    }

    public function test_respons_tidak_membocorkan_detail_internal(): void {
        $leaks = [];
        foreach ($this->routes() as $r) {
            $token = $this->tokenForRoute($r);
            $variants = [[$this->withParams($r['uri'], 'bukan-uuid'), []], [$this->withParams($r['uri'], self::GHOST), $this->junkBody()]];
            foreach ($variants as [$uri, $body]) {
                if ($r['method'] === 'GET') { $body = []; }
                [$status, $content] = $this->shoot($r['method'], $uri, $token, $body);
                foreach (self::LEAK_PATTERNS as $p) {
                    if (str_contains($content, $p)) { $leaks[] = "{$r['key']} = $status memuat '$p'"; break; }
                }
            }
        }
        $this->assertKnown('leak', $leaks, 'Respons yang membocorkan detail internal');
    }

    public function test_login_menolak_input_rusak_dengan_4xx(): void {
        foreach ([
            ['email' => ['a@b.c'], 'password' => 'x'], ['email' => 'a@b.c', 'password' => ['x']], ['email' => str_repeat('a', 10000) . '@x.id', 'password' => 'x'],
            ['email' => "a@b.c\0", 'password' => 'x'], ['email' => 'a@b.c', 'password' => str_repeat('P', 20000)], [], ['email' => null, 'password' => null],
        ] as $body) {
            [$status, $content] = $this->shoot('POST', '/login', null, $body);
            $this->assertContains($status, [401, 422, 429], 'login → ' . $status);
            $this->assertStringNotContainsString('SQLSTATE', $content);
        }
    }

    public function test_per_page_besar_tidak_mengembalikan_seluruh_tabel_tanpa_batas(): void {
        $unbounded = [];
        foreach ($this->routes() as $r) {
            if ($r['method'] !== 'GET' || str_contains($r['uri'], '{') || !in_array('admin', $r['roles'] ?? [], true)) continue;
            [$status, $content] = $this->shoot('GET', '/' . $r['uri'] . '?per_page=100000000', $this->tokenFor($this->f['admin']));
            if ($status !== 200) continue;
            $json = json_decode($content, true);
            $per = $json['meta']['per_page'] ?? $json['per_page'] ?? null;
            if (is_numeric($per) && $per > 200) $unbounded[] = "{$r['uri']} per_page={$per}";
        }
        $this->assertKnown('per_page', $unbounded, 'Endpoint daftar yang menerima per_page > 200');
    }
}
