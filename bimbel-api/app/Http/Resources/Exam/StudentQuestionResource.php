<?php

namespace App\Http\Resources\Exam;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Soal untuk siswa yang sedang mengerjakan: TANPA kunci jawaban.
 *
 * additional: exam & result_id menentukan urutan pilihan jawaban percobaan ini.
 */
class StudentQuestionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'            => $this->id,
            'question_type' => $this->question_type,
            'question'      => $this->question,
            'options'       => $this->additional['exam']->optionsForAttempt($this->resource, $this->additional['result_id']),
            'score'         => $this->score,
            'order_no'      => $this->order_no,
        ];
    }
}
