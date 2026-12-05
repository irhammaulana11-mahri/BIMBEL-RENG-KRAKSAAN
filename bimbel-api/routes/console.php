<?php

use App\Services\Academic\PendingRequestCloser;
use App\Services\Exam\ExamAttemptService;
use App\Services\Finance\InvoiceReminderService;
use App\Support\LocalTime;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Tanda cron schedule:run berjalan (ditampilkan di menu Backup)
Schedule::call(fn() => Cache::put('backup:scheduler_heartbeat', now()->toIso8601String(), 86400))
    ->everyMinute()
    ->name('scheduler-heartbeat');

// Bersihkan token login yang sudah kedaluwarsa lebih dari sehari
Schedule::command('sanctum:prune-expired --hours=24')->daily();

// Backup otomatis sesuai jadwal yang diatur Admin
Schedule::command('backup:scheduled')->everyMinute()->withoutOverlapping(180)->runInBackground();

// Tutup pengajuan pindah jadwal/lokasi yang sesinya sudah lewat, dan beri tahu pengajunya
Artisan::command('requests:close-stale', function (PendingRequestCloser $closer) {
    $closer->closeStale();
})->purpose('Tutup pengajuan yang tidak bisa diputuskan lagi');
Schedule::command('requests:close-stale')->everyFifteenMinutes()->withoutOverlapping();

// Kumpulkan ujian yang waktunya habis tetapi tidak dikirim siswa
Artisan::command('exams:finalize-expired', function (ExamAttemptService $attempts) {
    $this->info($attempts->finalizeExpired() . ' ujian dikumpulkan otomatis.');
})->purpose('Kumpulkan percobaan ujian yang waktunya habis');
Schedule::command('exams:finalize-expired')->everyMinute()->withoutOverlapping(10);

// Pengingat tagihan menjelang dan lewat jatuh tempo ke orang tua
Artisan::command('finance:remind-invoices', function (InvoiceReminderService $reminders) {
    $this->info($reminders->send() . ' tagihan diingatkan.');
})->purpose('Kirim pengingat jatuh tempo tagihan');
Schedule::command('finance:remind-invoices')->dailyAt('08:00')->timezone(LocalTime::TIMEZONE)->withoutOverlapping(60);
