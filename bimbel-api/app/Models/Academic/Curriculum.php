<?php

namespace App\Models\Academic;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use App\Models\Admin\Subject;
use App\Models\Admin\EducationLevel;
use App\Models\Academic\ClassRoom;

class Curriculum extends Model {
    use HasUuids;

    protected $table = 'academic.curriculums';
    
    protected $fillable = [
        'subject_id',
        'title',
        'description',
        'education_level',
        'education_level_id',
        'semester',
        'order_no',
        'is_active'
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'semester' => 'integer',
        'order_no' => 'integer',
    ];

    public function subject() {
        return $this->belongsTo(Subject::class, 'subject_id');
    }

    public function educationLevel() {
        return $this->belongsTo(EducationLevel::class, 'education_level_id');
    }

    public function materials() {
        return $this->hasMany(Material::class, 'curriculum_id');
    }

    /**
     * Kurikulum yang materinya boleh dipasang pada sesi kelas tertentu: jenjangnya sama dengan jenjang kelas sesi,
     * atau kurikulum tidak berjenjang. Bila kelas sesi tidak punya data jenjang, tidak ada yang diblokir.
     */
    public function scopeEligibleForClass($query, ?ClassRoom $class) {
        if (!$class?->education_level_id) return $query;

        return $query->where(fn($q) => $q
            ->whereNull('education_level_id')
            ->orWhere('education_level_id', $class->education_level_id));
    }
}
