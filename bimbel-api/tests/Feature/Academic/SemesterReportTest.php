<?php

namespace Tests\Feature\Academic;

use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\BuildsReportData;
use Tests\TestCase;

/** Rapor semester: angka enam bulan, terbit/tarik, arsip bulanan, dan kunci catatan tentor. */
class SemesterReportTest extends TestCase
{
    use BuildsReportData;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpReportData();
    }

    public function test_angka_semester_dihitung_dari_enam_bulan(): void
    {
        // Fixture sudah punya 1 sesi HADIR pada 2026-10-05
        $this->classSession('2026-07-07', 'COMPLETED', 'HADIR');
        $this->classSession('2026-09-07', 'COMPLETED', 'ALPA');
        $this->classSession('2026-06-29', 'COMPLETED', 'ALPA');   // semester lalu
        $this->examResult(80, 100, '2026-07-10 03:00:00');
        $this->examResult(60, 100, '2026-09-10 03:00:00');
        $this->examResult(10, 100, '2026-06-10 03:00:00');
        $this->tentorNote('2026-09', 'Mulai terbiasa')->assertOk();

        $data = $this->detail()->assertOk()
            ->assertJsonPath('data.status', 'DRAFT')
            ->assertJsonPath('data.period.label', 'Semester Ganjil 2026/2027')
            ->assertJsonPath('data.attendance.held_sessions', 3)
            ->assertJsonPath('data.attendance.hadir', 2)
            ->assertJsonPath('data.exam.count', 2)
            ->assertJsonPath('data.exam.average', 70)
            ->assertJsonPath('data.subjects.0.notes.0.period_label', 'September 2026')
            ->assertJsonPath('data.notes_missing', 2)   // Juli dan Oktober punya sesi tanpa catatan
            ->json('data');

        $this->assertSame([7, 9, 10], array_column($data['months'], 'month'));
        $this->assertSame(80, $data['months'][0]['exam_average']);
    }

    public function test_terbit_membekukan_dan_tarik_menghitung_ulang(): void
    {
        $this->publish()->assertOk()->assertJsonPath('data.published', 1);
        $this->classSession('2026-10-06', 'COMPLETED', 'ALPA');
        $this->detail()->assertJsonPath('data.status', 'PUBLISHED')->assertJsonPath('data.attendance.held_sessions', 1);

        $this->as('admin', 'POST', '/admin/progress-reports/'.$this->detail()->json('data.report_id').'/unpublish')->assertOk();
        $this->detail()->assertJsonPath('data.status', 'DRAFT')->assertJsonPath('data.attendance.held_sessions', 2);
    }

    public function test_rapor_tanpa_data_dilewati(): void
    {
        DB::table('academic.class_students')->where('student_id', $this->f['sB'])->delete();
        $this->insert('academic.class_students', ['class_id' => $this->f['cA'], 'student_id' => $this->f['sB'], 'created_at' => '2026-10-19 03:00:00']);

        $this->publish()->assertOk()
            ->assertJsonPath('data.published', 1)
            ->assertJsonPath('data.empty', 1)
            ->assertJsonPath('message', '1 rapor diterbitkan. 1 dilewati karena belum ada data.');

        $this->publish(2025, 'GENAP')->assertStatus(422)
            ->assertJsonPath('errors.period.0', 'Belum ada data pada periode ini, rapor tidak diterbitkan.');
    }

    public function test_siswa_yang_sudah_keluar_tetap_masuk(): void
    {
        DB::table('academic.class_students')->where('student_id', $this->f['sA'])->delete();

        $this->as('admin', 'GET', '/admin/progress-reports/semester?academic_year=2026&term=GANJIL')->assertOk()
            ->assertJsonFragment(['student_id' => $this->f['sA'], 'held_sessions' => 1]);
        $this->publish()->assertOk()->assertJsonPath('data.published', 1);
    }

    public function test_notifikasi_sekali_untuk_orang_tua_dan_siswa(): void
    {
        $this->publish()->assertOk();

        $parent = $this->noticesOf('puA');
        $this->assertCount(1, $parent);
        $this->assertSame('/parent/grades', $parent[0]['link']);
        $this->assertStringContainsString('Semester Ganjil 2026/2027', $parent[0]['message']);
        $this->assertSame('/student/reports', $this->noticesOf('suA')[0]['link']);
        $this->assertCount(0, $this->noticesOf('puB'));

        $this->as('admin', 'POST', '/admin/progress-reports/'.$this->detail()->json('data.report_id').'/unpublish')->assertOk();
        $this->publish()->assertOk();
        $this->assertCount(1, $this->noticesOf('puA'));
    }

    public function test_simpan_rekomendasi_dan_catatan_sekaligus(): void
    {
        $this->save(['summary' => 'Berkembang baik', 'strengths' => ['Teliti']], 'Tetap semangat')->assertOk();
        $this->detail()
            ->assertJsonPath('data.recommendation.summary', 'Berkembang baik')
            ->assertJsonPath('data.recommendation.strengths', ['Teliti'])
            ->assertJsonPath('data.general_note', 'Tetap semangat')
            ->assertJsonPath('data.recommendation_from_ai', false);

        $this->save(['summary' => '  ', 'strengths' => ['']], '  ')->assertOk();
        $this->detail()->assertJsonPath('data.recommendation', null)->assertJsonPath('data.general_note', null);

        $this->publish()->assertOk();
        $this->save(null, 'Diubah')->assertStatus(422);
    }

    public function test_catatan_terkunci_oleh_semester_terbit(): void
    {
        $this->travelTo('2027-03-20 10:00:00');
        $this->classSession('2027-02-01', 'COMPLETED', 'HADIR');
        $this->publish(2026, 'GENAP')->assertOk();

        $this->tentorNote('2027-03', 'Terlambat')->assertStatus(422);
        $this->tentorNote('2026-12', 'Semester lain')->assertOk();
    }

    public function test_pindah_kelas_tidak_mencampur_data(): void
    {
        $this->insert('academic.class_students', ['class_id' => $this->f['cB'], 'student_id' => $this->f['sA'], 'created_at' => '2026-10-01']);
        $this->classSession('2026-10-06', 'COMPLETED', 'HADIR', 'B');
        $this->examResult(40, 100, '2026-10-10 03:00:00', 'GRADED', 'B');

        $this->detail()->assertJsonPath('data.attendance.held_sessions', 1)->assertJsonPath('data.exam.count', 0);
        $this->detail('B')->assertJsonPath('data.attendance.held_sessions', 2)   // sesi fixture kelas B + 1
            ->assertJsonPath('data.exam.count', 1);
    }

    public function test_semester_belum_mulai_ditolak_semester_berjalan_boleh(): void
    {
        $this->publish(2026, 'GENAP')->assertStatus(422)->assertJsonPath('errors.term.0', 'Semester belum berjalan.');
        $this->publish()->assertOk();
    }

    public function test_orang_tua_hanya_melihat_yang_terbit(): void
    {
        $this->as('puA', 'GET', '/parent/progress-reports/semester')->assertOk()->assertJsonCount(0, 'data');
        $this->publish()->assertOk();

        $id = $this->as('puA', 'GET', '/parent/progress-reports/semester')->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.period.label', 'Semester Ganjil 2026/2027')->json('data.0.report_id');
        $this->as('puA', 'GET', "/parent/progress-reports/$id")->assertOk()->assertJsonPath('data.period_type', 'SEMESTER');
        $this->as('suA', 'GET', "/student/progress-reports/$id")->assertOk();
        $this->as('puB', 'GET', "/parent/progress-reports/$id")->assertNotFound();
        $this->as('puA', 'GET', '/parent/progress-reports/archive')->assertJsonCount(0, 'data');
    }

    public function test_rapor_bulanan_lama_menjadi_arsip(): void
    {
        $old = $this->insert('academic.progress_reports', [
            'student_id' => $this->f['sA'], 'class_id' => $this->f['cA'], 'period_year' => 2026, 'period_month' => 9,
            'status' => 'PUBLISHED', 'published_at' => '2026-10-01 03:00:00', 'ai_generated_at' => '2026-10-01 02:00:00',
            'snapshot' => json_encode([
                'period' => ['year' => 2026, 'month' => 9, 'label' => 'September 2026'],
                'student' => ['id' => $this->f['sA'], 'name' => 'Siswa A', 'nis' => 'UJI-A'],
                'class' => ['id' => $this->f['cA'], 'name' => 'Kelas A'],
                'attendance' => ['percentage' => 100], 'exam' => ['average' => null, 'count' => 0, 'trend' => null],
                'exams' => [], 'subjects' => [], 'general_note' => null,
                'ai_recommendation' => ['summary' => 'Catatan lama'],
            ]),
        ]);

        $this->as('admin', 'GET', '/admin/progress-reports/semester?academic_year=2026&term=GANJIL')
            ->assertJsonPath('data.0.status', 'DRAFT');
        $this->as('admin', 'GET', '/admin/progress-reports/archive')->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.report_id', $old);
        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['education_level' => 'SD']);
        $this->as('admin', 'GET', '/admin/progress-reports/archive', ['education_level' => 'SD'])->assertJsonCount(1, 'data');
        $this->as('admin', 'GET', '/admin/progress-reports/archive', ['education_level' => 'SMP'])->assertJsonCount(0, 'data');
        $this->as('puA', 'GET', '/parent/progress-reports/archive')->assertJsonCount(1, 'data');
        $this->as('puA', 'GET', '/parent/progress-reports/semester')->assertJsonCount(0, 'data');
        $this->as('admin', 'GET', "/admin/progress-reports/archive/$old")->assertOk()
            ->assertJsonPath('data.recommendation.summary', 'Catatan lama')
            ->assertJsonPath('data.recommendation_from_ai', true);

        $this->as('admin', 'POST', "/admin/progress-reports/$old/unpublish")->assertStatus(422);
        $this->tentorNote('2026-09', 'Terlambat')->assertStatus(422);
    }

    public function test_ujian_beberapa_kelas_tidak_menarik_siswa_ke_kelas_lain(): void
    {
        // Ujian terjadwal untuk kelas A dan B, dikerjakan Siswa B yang hanya di kelas B
        $exam = $this->insert('exam.exams', ['subject_id' => $this->f['subject'], 'title' => 'Ujian bersama', 'duration' => 30, 'total_score' => 100]);
        foreach (['cA', 'cB'] as $class) {
            $this->insert('exam.exam_classes', ['exam_id' => $exam, 'class_id' => $this->f[$class]], false);
        }
        $this->insert('exam.exam_results', ['exam_id' => $exam, 'student_id' => $this->f['sB'], 'status' => 'GRADED', 'score' => 90, 'submitted_at' => '2026-10-10 03:00:00']);

        $list = $this->as('admin', 'GET', '/admin/progress-reports/semester?academic_year=2026&term=GANJIL&class_id='.$this->f['cA'])->assertOk();
        $this->assertSame([$this->f['sA']], collect($list->json('data'))->pluck('student_id')->all());
        $this->publish()->assertOk()->assertJsonPath('data.published', 1);
        $this->assertCount(0, $this->noticesOf('puB'));
        $this->detail()->assertJsonPath('data.exam.count', 0);

        $own = $this->as('admin', 'GET', '/admin/progress-reports/semester?academic_year=2026&term=GANJIL&class_id='.$this->f['cB'])->assertOk();
        $this->assertSame(1, collect($own->json('data'))->firstWhere('student_id', $this->f['sB'])['exam_count']);
    }

    public function test_rollback_migrasi_ditolak_selama_ada_rapor_semester(): void
    {
        $this->publish()->assertOk();
        $migration = require database_path('migrations/2026_12_05_000000_add_period_type_to_progress_reports.php');

        try {
            $migration->down();
            $this->fail('Rollback seharusnya ditolak.');
        } catch (\RuntimeException $e) {
            $this->assertStringContainsString('rapor semester', $e->getMessage());
        }
        $this->assertSame(1, DB::table('academic.progress_reports')->where('period_type', 'SEMESTER')->count());
    }

    private function detail(string $class = 'A'): TestResponse
    {
        return $this->as('admin', 'GET', '/admin/progress-reports/semester/detail?'.http_build_query(
            ['academic_year' => 2026, 'term' => 'GANJIL', 'class_id' => $this->f["c$class"], 'student_id' => $this->f['sA']]
        ));
    }

    private function publish(int $year = 2026, string $term = 'GANJIL'): TestResponse
    {
        return $this->as('admin', 'POST', '/admin/progress-reports/semester/publish',
            ['academic_year' => $year, 'term' => $term, 'class_id' => $this->f['cA']]);
    }

    private function save(?array $recommendation, ?string $note): TestResponse
    {
        return $this->as('admin', 'PUT', '/admin/progress-reports/semester/report', [
            'academic_year' => 2026, 'term' => 'GANJIL', 'class_id' => $this->f['cA'], 'student_id' => $this->f['sA'],
            'recommendation' => $recommendation, 'general_note' => $note,
        ]);
    }

    public function test_daftar_semester_disaring_per_jenjang(): void
    {
        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['education_level' => 'SD']);
        DB::table('academic.classes')->where('id', $this->f['cB'])->update(['education_level' => 'SMP']);

        $response = $this->as('admin', 'GET', '/admin/progress-reports/semester', ['academic_year' => 2026, 'term' => 'GANJIL', 'education_level' => 'SD'])
            ->assertOk();

        $this->assertSame(['Kelas A'], collect($response->json('data'))->pluck('class_name')->unique()->values()->all());
        $this->assertSame('SMP', collect($response->json('classes'))->firstWhere('id', $this->f['cB'])['education_level']);
    }
}

