<?php

namespace App\Models\Academic;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

/** Jejak satu kali pindah sesi (jadwal lama dan barunya). */
class SessionMove extends Model
{
    use HasUuids;

    protected $table = 'academic.session_moves';

    protected $fillable = ['session_id', 'from_date', 'from_start_time', 'to_date', 'to_start_time', 'reason', 'moved_by'];
}
