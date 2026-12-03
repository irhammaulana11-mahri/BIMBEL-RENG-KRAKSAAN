<?php

namespace Tests\Feature\Audit;

use App\Models\Academic\ClassRoom;
use App\Models\Admin\User;
use App\Services\Academic\ProgressReportService;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/**
 * Audit BE-A04 lanjutan: rapor, koreksi absensi, dan batas antar-kelas.
 * Keluarga/kelas A dan B terpisah penuh (mapel, materi, ujian, rapor). Setiap penolakan didampingi kontrol positif
 * (permintaan sah atas data sendiri harus berhasil), agar 403/404/kosong tidak lulus hanya karena data uji salah.
 */
class CrossScopeIdorTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();

        $level = $this->insert('master.education_levels', ['level_code' => 'UJI', 'education_level' => 'SD', 'grade_level' => '1', 'display_name' => 'SD 1', 'is_active' => true]);
        $this->f['subjectB'] = $this->insert('master.subjects', ['code' => 'UJB', 'name' => 'Mapel B']);
        $this->f['subjectA'] = $this->f['subject'];
        DB::table('academic.schedules')->where('id', $this->f['schB'])->update(['subject_id' => $this->f['subjectB']]);
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssB'])->update(['subject_id' => $this->f['subjectB']]);

        foreach (['A', 'B'] as $k) {
            DB::table('academic.classes')->where('id', $this->f["c$k"])->update(['education_level_id' => $level]);
            $this->insert('academic.class_subjects', ['class_id' => $this->f["c$k"], 'subject_id' => $this->f["subject$k"], 'tentor_id' => $this->f["t$k"], 'package_subject_id' => $this->f['subjectA']]);
            $curriculum = $this->insert('academic.curriculums', ['subject_id' => $this->f["subject$k"], 'title' => "Kurikulum $k", 'education_level_id' => $level, 'is_active' => true]);
            $this->f["material$k"] = $this->insert('academic.materials', ['curriculum_id' => $curriculum, 'tentor_id' => $this->f["t$k"], 'title' => "Materi Rahasia $k", 'is_active' => true]);

            $exam = $this->insert('exam.exams', ['subject_id' => $this->f["subject$k"], 'tutor_id' => $this->f["t$k"], 'title' => "Ujian Rahasia $k",
                'status' => 'PUBLISHED', 'opens_at' => now()->subHour(), 'closes_at' => now()->addHour(), 'duration' => 60]);
            $this->insert('exam.exam_classes', ['exam_id' => $exam, 'class_id' => $this->f["c$k"]]);
            $this->insert('exam.questions', ['exam_id' => $exam, 'question' => "Soal $k"]);
            $this->f["exam$k"] = $exam;
        }

        // Rapor Oktober 2026 kedua kelas diterbitkan lewat layanan sungguhan
        $this->actingAs(User::findOrFail($this->f['admin']));
        foreach (['A', 'B'] as $k) {
            app(ProgressReportService::class)->publish(ClassRoom::findOrFail($this->f["c$k"]), 2026, 10);
            $this->f["report$k"] = DB::table('academic.progress_reports')->where('student_id', $this->f["s$k"])->value('id');
        }
    }

    private function body(string $method, string $uri, string $user, array $data = []): array {
        $res = $this->api($method, $uri, $this->tokenFor($this->f[$user]), $data);
        return [$res->getStatusCode(), (string) $res->getContent()];
    }

    private function assertDenied(string $method, string $uri, string $user, array $allowed = [403, 404], array $data = []): void {
        [$status] = $this->body($method, $uri, $user, $data);
        $this->assertContains($status, $allowed, "$user $method $uri → $status");
    }

    private function assertOwnData(string $uri, string $user, string $mustContain, string $mustNotContain): void {
        [$status, $content] = $this->body('GET', $uri, $user);
        $this->assertSame(200, $status, "$user GET $uri → $status");
        $this->assertStringContainsString($mustContain, $content, "$uri tidak memuat data sendiri (kontrol positif)");
        $this->assertStringNotContainsString($mustNotContain, $content, "$uri memuat data milik orang lain");
    }

    // ------------------------------------------------------------------ rapor

    public function test_rapor_orang_tua_hanya_anaknya_sendiri(): void {
        $sem = 'academic_year=2026&term=GANJIL';
        $this->assertOwnData('/parent/progress-reports', 'puA', $this->f['reportA'], $this->f['reportB']);
        $this->body('GET', "/parent/progress-reports/{$this->f['reportA']}", 'puA')[0] === 200 || $this->fail('kontrol: rapor sendiri harus 200');
        $this->assertDenied('GET', "/parent/progress-reports/{$this->f['reportB']}", 'puA');

        // student_id anak orang lain: daftar kosong, bukan "semua data"
        foreach (["/parent/progress-reports?student_id={$this->f['sB']}", "/parent/progress-reports/semester?$sem&student_id={$this->f['sB']}"] as $uri) {
            [$status, $content] = $this->body('GET', $uri, 'puA');
            $this->assertSame(200, $status);
            $this->assertSame([], json_decode($content, true)['data'], "$uri seharusnya kosong");
            $this->assertStringNotContainsString($this->f['sB'], $content);
        }
        $this->assertOwnData("/parent/progress-reports/semester?$sem", 'puA', $this->f['sA'], $this->f['sB']);

        $this->assertSame(200, $this->body('GET', "/parent/progress-reports/semester/detail?$sem&student_id={$this->f['sA']}&class_id={$this->f['cA']}", 'puA')[0], 'kontrol');
        $this->assertDenied('GET', "/parent/progress-reports/semester/detail?$sem&student_id={$this->f['sB']}&class_id={$this->f['cB']}", 'puA');
        $this->assertDenied('GET', "/parent/progress-reports/semester/detail?$sem&student_id={$this->f['sA']}&class_id={$this->f['cB']}", 'puA');
    }

    public function test_rapor_siswa_hanya_miliknya(): void {
        $sem = 'academic_year=2026&term=GANJIL';
        $this->assertOwnData('/student/progress-reports', 'suA', $this->f['reportA'], $this->f['reportB']);
        $this->assertSame(200, $this->body('GET', "/student/progress-reports/{$this->f['reportA']}", 'suA')[0], 'kontrol');
        $this->assertDenied('GET', "/student/progress-reports/{$this->f['reportB']}", 'suA');
        $this->assertOwnData("/student/progress-reports/semester?$sem", 'suA', $this->f['sA'], $this->f['sB']);
        $this->assertSame(200, $this->body('GET', "/student/progress-reports/semester/detail?$sem&class_id={$this->f['cA']}", 'suA')[0], 'kontrol');
        $this->assertDenied('GET', "/student/progress-reports/semester/detail?$sem&class_id={$this->f['cB']}", 'suA');
        // Siswa tidak boleh memilih student_id
        $this->assertDenied('GET', "/student/progress-reports/semester/detail?$sem&class_id={$this->f['cB']}&student_id={$this->f['sB']}", 'suA', [403, 404, 422]);
    }

    public function test_catatan_rapor_tentor_hanya_untuk_kelas_dan_siswanya(): void {
        $payload = fn(string $class, string $subject, string $student) => [
            'period' => '2026-10', 'class_id' => $this->f[$class], 'subject_id' => $this->f[$subject],
            'notes' => [['student_id' => $this->f[$student], 'note' => 'catatan uji dari tentor A']],
        ];

        // Rapor terbit mengunci catatan; jadikan draf agar penolakan di bawah benar-benar berasal dari cek hak akses
        DB::table('academic.progress_reports')->update(['status' => 'DRAFT']);
        $this->assertSame(200, $this->body('PUT', '/tentor/progress-notes', 'tuA', $payload('cA', 'subjectA', 'sA'))[0], 'kontrol');
        $before = DB::table('academic.progress_report_notes')->count();

        $this->assertDenied('PUT', '/tentor/progress-notes', 'tuA', [403], $payload('cB', 'subjectB', 'sB'));   // kelas orang lain
        $this->assertDenied('PUT', '/tentor/progress-notes', 'tuA', [403], $payload('cA', 'subjectB', 'sA'));   // mapel yang tidak diajar
        [$status, $content] = $this->body('PUT', '/tentor/progress-notes', 'tuA', $payload('cA', 'subjectA', 'sB'));   // siswa luar kelas
        $this->assertSame(422, $status);
        $this->assertStringContainsString('tidak terdaftar', $content);
        $this->assertSame($before, DB::table('academic.progress_report_notes')->count(), 'Ada catatan tersimpan dari percobaan yang ditolak');
        $this->assertSame(0, DB::table('academic.progress_report_notes')->where('student_id', $this->f['sB'])->count());

        [, $content] = $this->body('GET', '/tentor/progress-notes?period=2026-10', 'tuA');
        $this->assertStringContainsString($this->f['sA'], $content, 'kontrol');
        $this->assertStringNotContainsString($this->f['sB'], $content);
    }

    // ------------------------------------------------------------------ koreksi absensi

    public function test_koreksi_absensi_hanya_untuk_sesi_dan_siswa_sendiri(): void {
        $data = fn(string $student) => ['student_id' => $this->f[$student], 'new_status' => 'ALPA', 'reason' => 'alasan koreksi untuk pengujian'];

        $this->assertDenied('POST', "/tentor/sessions/{$this->f['ssB']}/attendance-corrections", 'tuA', [403], $data('sB'));
        $this->assertDenied('POST', "/tentor/sessions/{$this->f['ssB']}/attendance-corrections", 'tuA', [403], $data('sA'));
        $this->assertDenied('POST', "/tentor/sessions/{$this->f['ssA']}/attendance-corrections", 'tuA', [422], $data('sB'));
        $this->assertSame(0, DB::table('academic.attendance_corrections')->count(), 'Koreksi terbentuk dari percobaan yang ditolak');

        $this->assertSame(201, $this->body('POST', "/tentor/sessions/{$this->f['ssA']}/attendance-corrections", 'tuA', $data('sA'))[0], 'kontrol');
        $correction = DB::table('academic.attendance_corrections')->value('id');

        $this->assertOwnData('/tentor/attendance-corrections', 'tuA', $correction, $this->f['sB']);
        [, $content] = $this->body('GET', "/tentor/attendance-corrections?session_id={$this->f['ssA']}", 'tuB');
        $this->assertStringNotContainsString($correction, $content, 'Tentor B melihat koreksi tentor A');
        // Tentor tidak bisa menyetujui sendiri lewat jalur admin
        $this->assertDenied('POST', "/admin/attendances/corrections/$correction/approve", 'tuA', [403]);
    }

    public function test_absensi_langsung_menolak_siswa_di_luar_kelas_dan_sesi_tentor_lain(): void {
        DB::table('academic.schedule_sessions')->whereIn('id', [$this->f['ssA'], $this->f['ssB']])->update(['status' => 'IN_PROGRESS']);
        $att = fn(string $student) => ['attendances' => [['student_id' => $this->f[$student], 'attendance_status' => 'HADIR']]];

        $this->assertSame(200, $this->body('POST', "/tentor/sessions/{$this->f['ssA']}/attendance", 'tuA', $att('sA'))[0], 'kontrol');
        $this->assertDenied('POST', "/tentor/sessions/{$this->f['ssA']}/attendance", 'tuA', [422], $att('sB'));
        $this->assertDenied('POST', "/tentor/sessions/{$this->f['ssB']}/attendance", 'tuA', [403, 404], $att('sB'));
        $this->assertSame(0, DB::table('academic.student_attendances')->where('session_id', $this->f['ssA'])->where('student_id', $this->f['sB'])->count());
    }

    // ------------------------------------------------------------------ antar-kelas

    public function test_siswa_hanya_melihat_materi_dan_ujian_kelasnya(): void {
        $this->assertOwnData('/student/materials', 'suA', 'Materi Rahasia A', 'Materi Rahasia B');
        $this->assertOwnData("/student/materials?subject_id={$this->f['subjectA']}", 'suA', 'Materi Rahasia A', 'Materi Rahasia B');
        [, $content] = $this->body('GET', "/student/materials?subject_id={$this->f['subjectB']}", 'suA');
        $this->assertStringNotContainsString('Materi Rahasia B', $content);
        $this->assertDenied('GET', "/materials/{$this->f['materialB']}/file", 'suA');

        $this->assertOwnData('/student/exams', 'suA', 'Ujian Rahasia A', 'Ujian Rahasia B');
        $this->assertDenied('POST', "/student/exams/{$this->f['examB']}/start", 'suA', [403, 404]);
        $this->assertSame(0, DB::table('exam.exam_results')->where('exam_id', $this->f['examB'])->count(), 'Hasil ujian kelas lain terbentuk');
        $this->assertSame(200, $this->body('POST', "/student/exams/{$this->f['examA']}/start", 'suA')[0], 'kontrol');
    }

    public function test_tentor_hanya_melihat_siswa_jadwal_dan_hasil_ujian_miliknya(): void {
        $this->assertOwnData('/tentor/students', 'tuA', 'Siswa A', 'Siswa B');
        $this->assertOwnData("/tentor/students?class_id={$this->f['cA']}", 'tuA', 'Siswa A', 'Siswa B');
        [, $content] = $this->body('GET', "/tentor/students?class_id={$this->f['cB']}", 'tuA');
        $this->assertStringNotContainsString('Siswa B', $content);

        [$status, $content] = $this->body('GET', '/tentor/schedules?filter_mode=bulanan&month=2026-10', 'tuA');
        $this->assertSame(200, $status);
        $this->assertStringContainsString($this->f['ssA'], $content, 'kontrol');
        $this->assertStringNotContainsString($this->f['ssB'], $content);

        $this->assertSame(200, $this->body('POST', "/student/exams/{$this->f['examB']}/start", 'suB')[0]);
        DB::table('exam.exam_results')->where('exam_id', $this->f['examB'])->update(['status' => 'SUBMITTED', 'submitted_at' => now()]);
        $resultB = DB::table('exam.exam_results')->where('exam_id', $this->f['examB'])->value('id');

        $this->assertStringContainsString($resultB, $this->body('GET', '/tentor/exam-results', 'tuB')[1], 'kontrol');
        $this->assertStringNotContainsString($resultB, $this->body('GET', '/tentor/exam-results', 'tuA')[1]);
        $this->assertStringNotContainsString($resultB, $this->body('GET', '/tentor/exam-results?keyword=Rahasia', 'tuA')[1], 'keyword melewati filter kepemilikan');
        $this->assertDenied('GET', "/tentor/exam-results/$resultB", 'tuA');
    }

    public function test_tentor_tidak_bisa_memasang_materi_atau_ujian_mapel_lain_ke_sesinya(): void {
        DB::table('academic.schedule_sessions')->where('id', $this->f['ssA'])->update(['status' => 'IN_PROGRESS']);
        $add = fn(string $type, ?string $ref) => ['type' => $type, 'title' => 'Aktivitas uji', 'activityable_id' => $ref, 'start_time' => '15:00', 'end_time' => '15:30'];
        $uri = "/tentor/sessions/{$this->f['ssA']}/activities";

        $this->assertContains($this->body('POST', $uri, 'tuA', $add('MATERIAL', $this->f['materialA']))[0], [200, 201], 'kontrol');
        $before = DB::table('academic.session_activities')->count();
        foreach (['MATERIAL' => 'materialB', 'EXAM' => 'examB'] as $type => $key) {
            [$status, $content] = $this->body('POST', $uri, 'tuA', $add($type, $this->f[$key]));
            $this->assertSame(422, $status, "$type mapel lain → $status");
            $this->assertStringContainsString('activityable_id', $content, "$type ditolak bukan karena referensinya");
        }
        $this->assertDenied('POST', "/tentor/sessions/{$this->f['ssB']}/activities", 'tuA', [403, 404], $add('MATERIAL', $this->f['materialB']));
        $this->assertSame($before, DB::table('academic.session_activities')->count());
    }

    public function test_orang_tua_filter_anak_lain_tidak_membuka_data(): void {
        $other = $this->f['sB'];
        $this->assertOwnData('/parent/invoices', 'puA', $this->f['invA'], $this->f['invB']);
        [$status, $content] = $this->body('GET', "/parent/invoices?student_id=$other", 'puA');
        $this->assertContains($status, [200, 403, 404]);
        $this->assertStringNotContainsString($this->f['invB'], $content);

        foreach (["/parent/exam-results?student_id=$other", "/parent/schedules?from=2026-10-01&to=2026-10-31&student_id=$other"] as $uri) {
            [$status, $content] = $this->body('GET', $uri, 'puA');
            $this->assertContains($status, [200, 403, 404], "$uri → $status");
            $this->assertStringNotContainsString($this->f['ssB'], $content);
            $this->assertStringNotContainsString('Siswa B', $content);
        }
        $this->assertStringContainsString($this->f['ssA'], $this->body('GET', '/parent/schedules?from=2026-10-01&to=2026-10-31', 'puA')[1], 'kontrol');
    }
}
