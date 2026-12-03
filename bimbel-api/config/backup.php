<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Lokasi Berkas Backup
    |--------------------------------------------------------------------------
    | Di luar storage/app/private & public sehingga tidak ikut ter-backup dan tidak
    | dapat diakses dari web. Pindahkan ke disk lain lewat BACKUP_PATH bila perlu.
    */

    'path' => env('BACKUP_PATH', storage_path('app/backups')),

    // Program PostgreSQL client (versinya harus >= versi server)
    'pg_dump'    => env('BACKUP_PG_DUMP', 'pg_dump'),
    'pg_restore' => env('BACKUP_PG_RESTORE', 'pg_restore'),
    'psql'       => env('BACKUP_PSQL', 'psql'),

    /*
    |--------------------------------------------------------------------------
    | Tabel yang Tidak Ikut Di-backup
    |--------------------------------------------------------------------------
    | Riwayat & jadwal backup, cache, antrean, sesi, dan token login. Tabel ini tetap
    | seperti apa adanya saat pemulihan, jadwal backup tidak mundur dan Admin
    | yang memulihkan tidak ikut ter-logout.
    */

    'excluded_tables' => [
        'public.backups',
        'public.backup_settings',
        'public.cache',
        'public.cache_locks',
        'public.jobs',
        'public.job_batches',
        'public.failed_jobs',
        'public.sessions',
        'public.personal_access_tokens',
    ],

    // Folder berkas yang ikut di-backup bila "sertakan berkas" aktif (nama di arsip => path)
    'directories' => [
        'private' => env('UPLOAD_PRIVATE_PATH', storage_path('app/private')),
        'public'  => env('UPLOAD_PUBLIC_PATH', storage_path('app/public')),
    ],

    /*
    |--------------------------------------------------------------------------
    | Migration Lama yang Sudah Dilebur
    |--------------------------------------------------------------------------
    | Berkas migration ini sudah dihapus dan isinya dilebur ke migration dasar, tetapi database yang dibuat
    | sebelum peleburan masih mencatat namanya (dan ikut tercatat di backup). Tanpa daftar ini, backup dari
    | database lama ditolak di instalasi baru sebagai "versi aplikasi yang lebih baru".
    */

    'legacy_migrations' => [
        '2026_07_30_104205_2026_xx_xx_000001_refactor_packages_table',
        '2026_07_30_104250_2026_xx_xx_000002_refactor_learning_locations_table',
        '2026_07_30_104334_2026_xx_xx_000003_refactor_classes_table',
        '2026_07_30_104356_2026_xx_xx_000004_refactor_schedules_table',
    ],

    // Backup otomatis yang disimpan sebelum pemulihan (yang lebih lama dihapus)
    'keep_pre_restore' => 5,

    // Sisa ruang disk minimal sebelum backup dijalankan (MB)
    'min_free_mb' => 200,

    // Proses yang tidak selesai lebih dari ini dianggap gagal (menit)
    'stale_minutes' => 120,
];
