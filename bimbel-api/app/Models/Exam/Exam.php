<?php

namespace App\Models\Exam;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use App\Models\Academic\ClassRoom;
use App\Models\Academic\SessionActivity;
use App\Models\Admin\Subject;
use App\Models\Admin\Tentor; // Sesuaikan dengan model Tentor Anda

class Exam extends Model
{
    use HasUuids;

    // Mendefinisikan schema dan nama tabel sesuai database PostgreSQL
    protected $table = 'exam.exams';

    public const STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'];

    protected $fillable = [
        'subject_id',
        'tutor_id',
        'title',
        'description',
        'exam_date',
        'duration',
        'total_score',
        'status',
        'opens_at',
        'closes_at',
        'shuffle_questions',
        'created_by',
    ];

    protected $casts = [
        'exam_date'   => 'date',
        'duration'    => 'integer',
        'total_score' => 'integer',
        'opens_at'    => 'datetime',
        'closes_at'   => 'datetime',
        'shuffle_questions' => 'boolean',
    ];

    // Relasi ke Mata Pelajaran (Subject)
    public function subject()
    {
        return $this->belongsTo(Subject::class, 'subject_id');
    }

    // Relasi ke Tentor (Tutor)
    public function tentor()
    {
        return $this->belongsTo(Tentor::class, 'tutor_id');
    }

    // Relasi ke Soal
    public function questions()
    {
        return $this->hasMany(Question::class, 'exam_id')->orderBy('order_no');
    }

    public function activeQuestions()
    {
        return $this->questions()->where('is_active', true);
    }

    public function results()
    {
        return $this->hasMany(ExamResult::class, 'exam_id');
    }

    // Kelas peserta ujian terjadwal
    public function classes()
    {
        return $this->belongsToMany(ClassRoom::class, 'exam.exam_classes', 'exam_id', 'class_id')
            ->withTimestamps();
    }

    /**
     * Ujian yang boleh dipasang pada sesi kelas tertentu: tanpa kelas sasaran, kelas itu sendiri sasaran, atau
     * jenjangnya sama dengan jenjang salah satu kelas sasaran. Bila data jenjang tidak ada (kelas sesi atau semua
     * kelas sasaran), jenjang tidak bisa dibandingkan sehingga tidak diblokir.
     */
    public function scopeEligibleForClass($query, ?ClassRoom $class)
    {
        if (!$class?->education_level_id) return $query;

        return $query->where(fn($q) => $q
            ->whereDoesntHave('classes', fn($c) => $c->whereNotNull('academic.classes.education_level_id'))
            ->orWhereHas('classes', fn($c) => $c->where(fn($w) => $w
                ->where('academic.classes.id', $class->id)
                ->orWhere('academic.classes.education_level_id', $class->education_level_id))));
    }

    // Aktivitas sesi yang memakai exam ini
    public function sessionActivities()
    {
        return $this->morphMany(SessionActivity::class, 'activityable');
    }

    /**
     * Urutan soal untuk satu percobaan. Acakan diturunkan dari id percobaan, jadi tetap sama saat halaman
     * dimuat ulang maupun di pembahasan, tanpa perlu disimpan.
     */
    public function orderForAttempt(Collection $questions, string $resultId): Collection
    {
        return $this->shuffle_questions
            ? $questions->sortBy(fn($question) => md5($resultId . $question->id))->values()
            : $questions->values();
    }

    /**
     * Pilihan jawaban satu soal: key = kunci asli (yang disimpan dan dinilai), label = huruf yang ditampilkan.
     * Tanpa id percobaan (Admin/Tentor) urutannya asli. Pilihan ganda ikut diacak dan diberi huruf menurut
     * posisinya, sehingga "jawaban nomor ini B" tidak berlaku bagi siswa lain.
     */
    public function optionsForAttempt(Question $question, ?string $resultId = null): array
    {
        $options = collect($question->options())->map(fn($text, $key) => ['key' => (string) $key, 'text' => $text])->values();

        if ($question->question_type !== 'MULTIPLE_CHOICE') {
            return $options->map(fn($o) => ['key' => $o['key'], 'label' => $o['key'], 'text' => $o['text']])->all();
        }

        if ($resultId && $this->shuffle_questions) {
            $options = $options->sortBy(fn($o) => md5($resultId . $question->id . $o['key']))->values();
        }

        return $options->map(fn($o, $index) => [
            'key'   => $o['key'],
            'label' => $resultId ? Question::OPTION_KEYS[$index] : $o['key'],
            'text'  => $o['text'],
        ])->all();
    }

    public function isScheduled(): bool
    {
        return $this->opens_at !== null && $this->closes_at !== null;
    }
}
