<?php

namespace App\Models\Academic;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Concerns\HasUuids;

class LearningLocation extends Model {
    use HasUuids;
    protected $table = 'academic.learning_locations';
    public $incrementing = false;
    protected $keyType = 'string';
    protected $fillable = [
        'location_name',
        'code',
        'address',
        'latitude',
        'longitude',
        'radius_meter',
        'description',
        'is_active',
        'meeting_url',
        'contact_person',
    ];

    protected $casts = [
        'latitude' => 'float',
        'longitude' => 'float',
        'radius_meter' => 'integer',
        'is_active' => 'boolean',
    ];

    /**
     * Jumlah pemakaian: kelas yang terikat atau berjadwal di sini (sama dengan panel detail) dan jadwal aktif.
     */
    public function scopeWithUsageCounts(Builder $query): Builder {
        $here = fn(Builder $q, string $column) => $q->whereColumn($column, 'academic.learning_locations.id');

        return $query->addSelect(['classes_count' => ClassRoom::query()->selectRaw('count(*)')
                ->where(fn($q) => $here($q, 'academic.classes.learning_location_id')
                    ->orWhereHas('schedules', fn($s) => $here($s, 'academic.schedules.learning_location_id')))])
            ->withCount(['schedules as active_schedules_count' => fn($q) => $q->where('is_active', true)]);
    }

    // | RELATIONSHIPS
    public function schedules() {
        return $this->hasMany(Schedule::class,'learning_location_id');
    }
}