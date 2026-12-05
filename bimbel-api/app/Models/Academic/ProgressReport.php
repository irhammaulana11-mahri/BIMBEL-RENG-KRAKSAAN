<?php

namespace App\Models\Academic;

use App\Models\Admin\Student;
use App\Models\Admin\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Concerns\HasUuids;

class ProgressReport extends Model
{
    use HasUuids;

    protected $table = 'academic.progress_reports';

    public const STATUSES = ['DRAFT', 'PUBLISHED'];

    protected $fillable = [
        'student_id', 'class_id', 'period_type', 'period_year', 'period_month', 'term', 'status',
        'general_note', 'snapshot', 'published_at', 'published_by', 'created_by',
        'ai_recommendation', 'ai_generated_at', 'ai_edited',
    ];

    protected $casts = [
        'period_year'  => 'integer',
        'period_month' => 'integer',
        'snapshot'     => 'array',
        'ai_recommendation' => 'array',
        'ai_generated_at'   => 'datetime',
        'ai_edited'         => 'boolean',
        'published_at' => 'datetime',
    ];

    public function scopeMonthly($query)
    {
        return $query->where('period_type', 'MONTH');
    }

    public function scopeSemester($query, int $academicYear, string $term)
    {
        return $query->where(['period_type' => 'SEMESTER', 'period_year' => $academicYear, 'term' => $term]);
    }

    public function student()
    {
        return $this->belongsTo(Student::class, 'student_id');
    }

    public function classroom()
    {
        return $this->belongsTo(ClassRoom::class, 'class_id');
    }

    public function publisher()
    {
        return $this->belongsTo(User::class, 'published_by');
    }

    public function isPublished(): bool
    {
        return $this->status === 'PUBLISHED';
    }
}
