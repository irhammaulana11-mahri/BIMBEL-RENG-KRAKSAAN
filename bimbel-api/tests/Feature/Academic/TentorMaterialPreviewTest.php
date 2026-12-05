<?php

namespace Tests\Feature\Academic;

use Illuminate\Support\Facades\Storage;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\TestCase;

/** Tentor membuka materi aktivitas sesinya dari portal. */
class TentorMaterialPreviewTest extends TestCase
{
    use BuildsAuditFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildAuditFixtures();
        Storage::fake('local');
        $level = $this->insert('master.education_levels', ['level_code' => 'UJI', 'education_level' => 'SD', 'grade_level' => '1', 'display_name' => 'SD 1', 'is_active' => true]);
        $curriculum = $this->insert('academic.curriculums', ['subject_id' => $this->f['subject'], 'title' => 'Bab', 'education_level_id' => $level, 'is_active' => true]);
        Storage::disk('local')->put('materials/modul.pdf', '%PDF-uji');
        $this->f['material'] = $this->insert('academic.materials', ['curriculum_id' => $curriculum, 'title' => 'Modul', 'material_type' => 'DOCUMENT',
            'file_path' => 'materials/modul.pdf', 'sort_order' => 1, 'is_active' => true]);
        $this->insert('academic.session_activities', ['schedule_session_id' => $this->f['ssA'], 'activity_type' => 'MATERIAL', 'title' => 'Bahas modul',
            'activityable_type' => 'material', 'activityable_id' => $this->f['material'], 'display_order' => 1, 'status' => 'READY']);
        $this->insert('academic.session_activities', ['schedule_session_id' => $this->f['ssA'], 'activity_type' => 'DISCUSSION', 'title' => 'Diskusi',
            'display_order' => 2, 'status' => 'READY']);
    }

    public function test_aktivitas_materi_menyertakan_data_untuk_membukanya(): void
    {
        $token = $this->tokenFor($this->f['tuA']);

        $this->api('GET', "/tentor/sessions/{$this->f['ssA']}/workspace", $token)->assertOk()
            ->assertJsonPath('data.activities.0.material.id', $this->f['material'])
            ->assertJsonPath('data.activities.0.material.title', 'Modul')
            ->assertJsonPath('data.activities.0.material.file_path', 'materials/modul.pdf')
            ->assertJsonPath('data.activities.1.material', null);

        $this->api('GET', "/materials/{$this->f['material']}/file", $token)->assertOk();
    }
}
