<?php

namespace Tests\Feature\Academic;

use App\Services\Academic\DevelopmentTemplate;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\BuildsReportData;
use Tests\TestCase;

/** Template tumbuh kembang pengganti rekomendasi AI. */
class DevelopmentTemplateTest extends TestCase
{
    use BuildsReportData;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpReportData();
    }

    public function test_kelompok_dari_jenjang(): void
    {
        $cases = [
            ['TK', 1, 'TK'], ['SD', 3, 'SD_AWAL'], ['SD', 4, 'SD_AKHIR'], ['SMP', 7, 'SMP'], ['SMA', 12, 'SMA'],
            ['SD', null, null], [null, null, null],
        ];
        foreach ($cases as [$level, $grade, $expected]) {
            $this->assertSame($expected, DevelopmentTemplate::group($level, $grade), "$level $grade");
        }
    }

    public function test_setiap_kelompok_punya_isi(): void
    {
        $this->assertSame(['TK', 'SD_AWAL', 'SD_AKHIR', 'SMP', 'SMA'], array_keys(config('tumbuh_kembang')));

        foreach (config('tumbuh_kembang') as $group => $template) {
            foreach (['learning_recommendations', 'parent_tips'] as $key) {
                $this->assertNotEmpty($template[$key], "$group $key");
                foreach ($template[$key] as $item) {
                    $this->assertLessThanOrEqual(500, mb_strlen($item), "$group $key");
                }
            }
            $this->assertStringStartsWith('Pada usia ini', $template['developmental_note'], $group);
            $this->assertLessThanOrEqual(2000, mb_strlen($template['developmental_note']));
        }
    }

    public function test_detail_menyertakan_template_sesuai_jenjang_siswa_lalu_kelas(): void
    {
        $this->detail()->assertOk()->assertJsonPath('data.template', null);

        $level = fn ($code, $grade) => DB::table('master.education_levels')->where(['education_level' => $code, 'grade_level' => $grade])->value('id')
            ?? $this->insert('master.education_levels', ['level_code' => "U-$code$grade", 'education_level' => $code, 'grade_level' => $grade, 'display_name' => "$code $grade", 'is_active' => true]);

        DB::table('academic.classes')->where('id', $this->f['cA'])->update(['education_level_id' => $level('SMP', 7)]);
        $this->detail()->assertJsonPath('data.template.group', 'SMP');

        DB::table('master.students')->where('id', $this->f['sA'])->update(['education_level_id' => $level('SD', 2)]);
        $this->detail()->assertJsonPath('data.template.group', 'SD_AWAL')
            ->assertJsonPath('data.template.parent_tips', config('tumbuh_kembang.SD_AWAL.parent_tips'));
    }

    private function detail(): TestResponse
    {
        return $this->as('admin', 'GET', '/admin/progress-reports/semester/detail?'.http_build_query(
            ['academic_year' => 2026, 'term' => 'GANJIL', 'class_id' => $this->f['cA'], 'student_id' => $this->f['sA']]
        ));
    }
}
