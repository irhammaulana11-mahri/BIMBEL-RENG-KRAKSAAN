<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Membedakan persetujuan yang dicabut dari pengajuan yang memang ditolak (statusnya sama-sama REJECTED). */
    public function up(): void
    {
        Schema::table('academic.location_change_requests', fn (Blueprint $table) => $table->timestamp('revoked_at')->nullable());
    }

    public function down(): void
    {
        Schema::table('academic.location_change_requests', fn (Blueprint $table) => $table->dropColumn('revoked_at'));
    }
};
