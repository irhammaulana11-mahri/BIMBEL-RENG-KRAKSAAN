<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Urutan soal diacak per siswa; bisa dimatikan untuk ujian yang soalnya saling berkaitan. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('exam.exams', function (Blueprint $table) {
            $table->boolean('shuffle_questions')->default(true);
        });
    }

    public function down(): void
    {
        Schema::table('exam.exams', function (Blueprint $table) {
            $table->dropColumn('shuffle_questions');
        });
    }
};
