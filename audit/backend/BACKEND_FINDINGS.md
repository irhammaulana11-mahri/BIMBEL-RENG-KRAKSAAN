# Backend & Database Findings

Diperbarui: 2026-12-03 (akhir fase 1: inventaris). Daftar ini **belum** menyatakan backend/database lulus audit;
sebagian besar area masih `NOT TESTED`. Temuan di bawah berasal dari inventaris, bukan dari uji penetrasi/otorisasi.

## Daftar temuan
| ID | Severity | Area | Ringkasan | Status | Laporan |
|---|---|---|---|---|---|
| BE-001 | MEDIUM | BACKEND | Suite test tidak hijau: 25 dari 139 gagal (bukti regresi tidak andal) | CLOSED | 01 |
| BE-004 | MEDIUM | BACKEND | `SafeDelete` hanya menangani SQLSTATE 23503; PostgreSQL 18.6 melaporkan FK RESTRICT sebagai 23001 → HTTP 500 alih-alih 422 | CLOSED | 01 |
| BE-002 | LOW | BACKEND | 18 berkas migration berekstensi ganda `.php.php` | CLOSED | 01, 04 |
| BE-003 | INFO | SECURITY | Tidak ada Policy/Gate; kepemilikan data dicek di Service, perlu diverifikasi per endpoint | CLOSED | 01, 02 |
| BE-005 | LOW | SECURITY | Batas login hanya per email+IP: satu IP bisa mencoba 5 kata sandi per email untuk email sebanyak apa pun (password spraying) | CLOSED | 03 |
| BE-006 | LOW | SECURITY | Setelah kata sandi benar, akun dengan profil nonaktif mendapat pesan berbeda → membuktikan kredensial benar; hitungan gagal sudah di-reset | CLOSED | 03 |
| BE-007 | INFO | SECURITY | Setiap login membuat token baru tanpa mencabut yang lama; token kedaluwarsa menumpuk sampai dibersihkan penjadwal | CLOSED | 03 |
| BE-008 | MEDIUM | SECURITY | Restore menerima berkas apa pun di folder upload (manifest tanpa checksum berkas), dan Nginx di panduan mengeksekusi `*.php` di bawah `public/storage` → jalur eksekusi kode lewat backup berbahaya | CLOSED | 08 |
| DB-009 | MEDIUM | DATABASE | Backup dari database dev (memuat 4 catatan migration lama) ditolak pada instalasi baru: "Backup berasal dari versi aplikasi yang lebih baru" → rute pindah server terblokir | CLOSED | 08 |
| DB-010 | INFO | DATABASE | Di dev backup otomatis nonaktif dan backup terakhir ±35 hari; retensi tidak memangkas backup MANUAL/UPLOADED | CLOSED (diterima pemilik) | 08 |
| BE-009 | LOW | BACKEND | ID di path yang bukan UUID menghasilkan HTTP 500 (±18 route), seharusnya 404 | CLOSED | 02 |
| BE-010 | LOW | BACKEND | Input salah tipe/tanggal tidak divalidasi → 500 (`keyword[]`, `status[]`, `month`, `date`, beberapa body) | CLOSED | 02 |
| BE-011 | LOW | BACKEND | `POST admin/parents` dan `PUT admin/schedules/{schedule}` menunjuk method yang tidak ada (500) | CLOSED | 02 |
| BE-012 | LOW | BACKEND | `GET /api/website/company-profiles` (publik, dipakai landing page) 500 bila belum ada profil | CLOSED | 02 |
| BE-013 | LOW | BACKEND | 10 endpoint daftar menerima `per_page` tanpa batas atas | CLOSED | 02 |
| BE-014 | LOW | BACKEND | Beberapa penulisan ganda tidak atomik; berkas materi dihapus sebelum database diperbarui | CLOSED | 02 |
| BE-015 | INFO | SECURITY | 404 notifikasi memuat nama kelas internal; `payroll preview` (GET) menulis data pengecualian | CLOSED | 02 |
| BE-016 | MEDIUM | SECURITY | 14 advisori Composer (laravel/framework, 4 paket symfony); tambalan 5 paket tersedia tanpa naik versi mayor | CLOSED | 07 |
| BE-017 | LOW | SECURITY | Advisori npm pada alat build/lint (web 10, api 6); dependensi produksi 0 | CLOSED | 07 |
| DB-001 | LOW | DATABASE | 55 FK tanpa indeks pada kolom awal (kandidat, perlu verifikasi) | CLOSED | 04, 06 |
| DB-002 | INFO | DATABASE | 4 catatan `migrations` tanpa berkas (jejak migration yang dilebur) | CLOSED (diterima pemilik) | 04 |
| DB-003 | INFO | DATABASE | 42 FK `ON DELETE CASCADE` ditinjau: tidak ada jalur kehilangan data tanpa penjaga; 3 induk hanya dijaga aplikasi | CLOSED | 05 |
| DB-006 | LOW | DATABASE | Tidak ada UNIQUE pada `class_students`, `parent_students`, `schedule_students`, `tentor_subjects` (pasangan) dan `user_id` di `students`/`tentors`/`parents` | CLOSED | 05 |
| DB-007 | LOW | DATABASE | `class_subjects.package_subject_id` NOT NULL tanpa FK; tabel `package_subjects` tidak ada dan kolom diisi `package_id` | CLOSED | 05 |
| DB-008 | INFO | DATABASE | Hapus orang tua menghapus tautan anak tanpa peringatan; pengaman hapus exams/payrolls/curriculums hanya di aplikasi | CLOSED | 05 |
| DB-004 | INFO | DATABASE | Lingkungan lokal PostgreSQL 18.6; server produksi mungkin versi lain | CLOSED | 04 |
| DB-005 | INFO | DATABASE | Akun database aplikasi punya CREATEDB dan memiliki semua schema (kelanjutan DB-01 audit lama) | CLOSED (diterima pemilik) | 04 |

## Detail

### BE-001 — Suite test tidak hijau
- Severity: MEDIUM · Status: **CLOSED** · Area: BACKEND · Jenis: AUTOMATED
- Lokasi: `tests/Feature/Finance/AttendanceCorrectionTest.php` (±23 test), `DatabaseConstraintTest.php`, `PayrollControlTest.php`, `tests/Feature/Academic/ScheduleIntegrityTest.php`.
- Bukti awal: `php artisan test` → 139 test, 114 lulus, 25 gagal; identik dengan dan tanpa perubahan kode terbaru (`git stash`), jadi bukan regresi baru.
- Akar masalah (terkonfirmasi lewat retest):
  - 23 error + 1 kegagalan laporan payroll: **test bergantung pada tanggal**. Fixture memakai tanggal tetap Okt 2026 (mis. `due_date` `2026-10-30`),
    sedangkan tanggal tagihan bawaan mengikuti jam sistem (`InvoiceService::createInvoice`). Setelah 30 Okt 2026 validasi menolak. Pembekuan waktu
    menghilangkan ke-24 kegagalan ini sekaligus (25 → 2), termasuk laporan payroll yang bergantung pada tanggal yang sama.
  - 2 sisanya: kode SQLSTATE `23001` (lihat BE-004).
- Perbaikan (branch `fix/be-001-test-suite`, belum di-commit):
  - `tests/TestCase.php`: `Carbon::setTestNow('2026-10-29 10:00 WIB')` di `setUp`, direset di `tearDown`.
  - `tests/Feature/Academic/ScheduleIntegrityTest.php`: asersi menerima `23503` atau `23001`.
- Retest: `php artisan config:clear && php artisan test` → **139 test, 139 lulus** (hanya menyentuh `bimbel_test`). Pembekuan waktu bersifat deterministik.
- Catatan batas: pembekuan waktu menjaga test lama tetap bermakna, tetapi tidak menguji perilaku pada tanggal lain (mis. tagihan jatuh tempo lewat). Itu tetap `NOT TESTED`.
- Referensi commit: `64824d4` (branch `fix/be-001-test-suite`). Retest akhir setelah commit: suite penuh 153/153 lulus (termasuk 14 test audit baru, `59a6d78`).

### BE-004 — SafeDelete 500 pada PostgreSQL 18
- Severity: MEDIUM · Status: **CLOSED** · Area: BACKEND · Jenis: AUTOMATED
- Lokasi: `app/Support/SafeDelete.php`; test pembuka: `DatabaseConstraintTest::test_aturan_tarif_yang_sudah_dipakai_tidak_bisa_dihapus_tetapi_yang_belum_bisa`.
- Bukti: pada PostgreSQL 18.6, menghapus aturan tarif yang sudah dipakai mengembalikan HTTP **500** (`PDOException SQLSTATE[23001] Restrict violation`),
  seharusnya 422 "masih dipakai". `SafeDelete` hanya menangkap `23503`.
- Dampak: bila server produksi memakai PostgreSQL versi yang melaporkan `23001`, semua penghapusan data master yang masih dipakai (kelas, mapel,
  tentor, lokasi, aturan tarif, dst.) berakhir 500 dan menampilkan error mentah ke pengguna; data tidak rusak (transaksi dibatalkan).
- Perbaikan: `SafeDelete` menerima `23503` dan `23001`. Test yang sudah ada kini lulus dan berfungsi sebagai regresi.
- Retest: suite penuh 139/139 lulus.
- Catatan: kode mana yang dilaporkan tiap versi PostgreSQL belum diverifikasi; menangani keduanya benar untuk semua versi. Terkait DB-004.
- Referensi commit: `64824d4` (branch `fix/be-001-test-suite`). Retest akhir: 153/153 lulus.

### BE-002 — Migration berekstensi ganda
- Severity: LOW · Status: CLOSED · Area: BACKEND · Jenis: STATIC
- Lokasi: 18 berkas di `database/migrations/` berakhiran `.php.php` (contoh: `..._create_schedule_sessions_table.php.php`).
- Bukti: `ls database/migrations | grep -c '\.php\.php$'` → 18. `migrate:status --pending` menyatakan tidak ada migration tertunda,
  karena Laravel menghapus semua kemunculan `.php` saat menormalkan nama.
- Dampak: bekerja saat ini, tetapi rapuh dan membingungkan (alat lain mungkin tidak mengenali berkas); mengganti nama berkas
  tanpa menjaga nama yang tercatat di tabel `migrations` akan membuat migration terbaca baru.
- Rekomendasi: pertahankan nama tercatat; bila diganti nama, lakukan di semua instalasi bersamaan dan uji pada database kosong.
- Perbaikan dan retest 2026-12-03: 18 berkas diganti nama menjadi `.php`. Nama tercatat tidak berubah (Laravel membuang semua `.php`): daftar `migrate:status` identik, 0 tertunda, suite penuh pada database kosong lulus.

### BE-003 — Otorisasi kepemilikan tanpa Policy/Gate
- Severity: INFO · Status: CLOSED · Area: SECURITY · Jenis: STATIC
- Lokasi: 6 route hanya `auth:sanctum` tanpa role (`logout`, `profile`, `notifications` ×3, `materials/{material}/file`);
  route portal tentor/parent/student memakai `{id}`/`{session}` dengan pengecekan di Service.
- Bukti: `app/Policies` kosong; pencarian `Gate::`/`authorize` hanya di 3 Service.
- Dampak: belum ada bukti kebocoran. Risiko IDOR bergantung pada ketelitian pengecekan di tiap Service.
- Rekomendasi: uji IDOR horizontal per endpoint portal pada fase 2 (data dummy di `bimbel_test`); bila banyak pola berulang, pertimbangkan Policy.
- Retest 2026-12-03: `PortalOwnershipCoverageTest` membaca router dan menguji setiap route portal ber-ID dengan data milik pengguna lain (jawaban wajib 403/404, data tidak berubah). Route baru tanpa pemetaan membuat test gagal. Policy/Gate tidak ditambahkan.

### DB-001 — FK tanpa indeks pada kolom awal
- Severity: LOW · Status: **CLOSED** (diterima pemilik tanpa indeks baru) · Area: DATABASE · Jenis: RUNTIME (read-only)
- Lokasi: 55 FK, contoh `academic.attendances` (fk_att_schedule, fk_att_student), `academic.class_students` (fk_class_student_*),
  `finance.payments` (fk_payments_received_by), `master.parent_students` (fk_ps_*).
- Bukti: query katalog: FK yang kolom pertamanya bukan kolom awal indeks mana pun. **Heuristik**: indeks komposit yang memuat kolom FK
  di posisi ke-2 tidak dihitung, jadi sebagian mungkin sudah tertutup oleh unique composite.
- Dampak: pada data besar, `DELETE`/`UPDATE` induk dan join dapat lambat. Dengan data dev saat ini tidak terukur.
- Rekomendasi: verifikasi per FK, ukur dengan `EXPLAIN` pada data uji berukuran realistis sebelum menambah indeks.
- Keputusan pemilik 2026-12-03: belum menambah indeks; ukur dulu dengan data dummy berukuran realistis. Tetap OPEN.
- Pengukuran 2026-12-03 (`reports/06`): data dummy ±5 tahun; pencarian terlama pada tabel yang benar-benar dipakai ±10 ms. Usulan: tutup tanpa indeks baru. Menunggu keputusan pemilik; tetap OPEN.
- Keputusan pemilik 2026-12-04: ditutup tanpa indeks baru. Ukur ulang bila ada tabel yang jauh melampaui perkiraan atau halaman terasa lambat.

### DB-002 — Catatan migration tanpa berkas
- Severity: INFO · Status: **CLOSED** (diterima pemilik) · Area: DATABASE
- Bukti: 4 catatan `2026_07_30_1042xx_2026_xx_xx_00000N_refactor_*` ada di tabel `migrations`, tidak ada berkasnya.
- Dampak: tidak ada pada instalasi baru (migration berjalan dari baseline). Hanya kebisingan pada audit.
- Keputusan pemilik 2026-12-03: diterima, catatan lama dibiarkan (restore sudah mengenalinya, DB-009).

### DB-003 — Aksi hapus berantai (ditinjau)
- Severity: INFO · Status: **CLOSED** · Jenis: RUNTIME read-only + STATIC · Laporan: 05
- Bukti: 42 CASCADE, 17 SET NULL, 41 RESTRICT, 8 NO ACTION. Penutupan hapus-berantai dihitung per induk dari katalog. Induk yang menyentuh data
  keuangan/absensi/nilai (`students`, `tentors`, `schedules`, `schedule_sessions`, `classes`, `invoices`, `payments`, `users`) semuanya ditahan FK
  `RESTRICT` dari tabel riwayat. Tiga induk tidak ditahan di database dan hanya dijaga aplikasi: `exams`, `payrolls`, `curriculums` (penjaga ada dan
  diverifikasi dengan membaca kode; tidak diuji runtime).
- Penutupan: tidak ada jalur hapus yang menghilangkan data tanpa penjaga. Catatan sisa dipindah ke DB-008.

### DB-004 — Versi PostgreSQL lokal vs server
- Severity: INFO · Status: **CLOSED** · Bukti: lokal 18.6; dokumen deploy mengasumsikan 14–17 (client `pg_dump` ≥16.10 diuji).
- Rekomendasi: catat versi server produksi; ulangi test kritis pada versi yang sama. Terkait dugaan pada BE-001.
- 2026-12-03: pemilik menyatakan server memakai PostgreSQL 18, satu versi mayor dengan lingkungan test (18.6; suite 266/266). Versi minor server tidak dicatat.

### DB-005 — Akun database tunggal dengan CREATEDB
- Severity: INFO · Status: **CLOSED** (diterima pemilik) · Bukti: peran koneksi bukan superuser, `rolcreatedb = true`, pemilik 75 tabel.
- Catatan: kelanjutan DB-01 audit lama (diterima sementara karena restore butuh pemilik schema). `CREATEDB` kemungkinan tidak
  diperlukan aplikasi; verifikasi sebelum dicabut.
- Keputusan pemilik 2026-12-03: satu akun database diterima, tidak ada perubahan. Tinjau ulang bila server dipakai bersama aplikasi lain.

### BE-005 — Batas login tidak membatasi password spraying
- Severity: LOW · Status: CLOSED · Area: SECURITY · Jenis: STATIC
- Lokasi: `AuthController::login` — kunci `login:sha1(email|ip)`, 5 percobaan/60 detik.
- Bukti: kode membaca kunci per kombinasi email+IP saja; tidak ada batas per IP maupun global. Sesuai keputusan D-07 audit lama (test `at01–at03`).
- Dampak: penyerang dari satu IP dapat mencoba satu-dua kata sandi umum terhadap banyak email tanpa terkunci. Risiko rendah karena jumlah akun kecil
  dan tidak ada pendaftaran terbuka, tetapi lebih relevan bila daftar email orang tua bocor. Di belakang Cloudflare Tunnel, IP asli bergantung pada
  `CF-Connecting-IP` (lihat catatan deploy).
- Rekomendasi: tambah batas per IP (mis. 20 gagal/menit) di samping per email+IP. Tidak diubah pada audit awal.
- Perbaikan 2026-12-03: batas 50 gagal/60 detik per IP (`LoginHardeningTest`, suite 260/260). RETEST: pastikan IP asli terbaca di Nginx server; bila tidak, batas ini berlaku untuk semua pengguna sekaligus.
- Retest server 2026-12-03 (pemilik): `access.log` Nginx mencatat alamat publik pengunjung, bukan `127.0.0.1`, sehingga batas per IP berlaku per pengunjung. **CLOSED**.

### BE-006 — Pesan berbeda untuk profil nonaktif
- Severity: LOW · Status: CLOSED · Area: SECURITY · Jenis: STATIC
- Lokasi: `AuthController::login` — `RateLimiter::clear` dipanggil sebelum cek `canAccessApp()`; pesan "Akun Anda sedang tidak aktif".
- Bukti: urutan kode. Tidak diuji sebagai skenario penyerang.
- Dampak: penyerang yang menebak kata sandi benar untuk akun siswa/tentor yang dinonaktifkan mendapat konfirmasi lewat pesan berbeda, dan hitungan gagal direset.
- Rekomendasi: gunakan pesan umum yang sama atau reset hitungan hanya setelah semua cek lolos. Dampak nyata kecil.
- Perbaikan dan retest 2026-12-03: profil nonaktif mendapat status dan isi respons yang sama dengan password salah, dan dihitung gagal (`LoginHardeningTest`, suite 260/260).

### BE-007 — Token lama tidak dicabut saat login baru
- Severity: INFO · Status: CLOSED · Area: SECURITY · Jenis: STATIC + RUNTIME read-only
- Bukti: `createToken` tiap login; dev DB memuat 235 baris `personal_access_tokens`. Token kedaluwarsa dibersihkan penjadwal harian (perlu cron `schedule:run`).
- Dampak: tabel membesar bila penjadwal tidak berjalan; tidak ada kebocoran. Perilaku sebagian disengaja (login multi-perangkat).
- Perbaikan dan retest 2026-12-03: login membuang token kedaluwarsa milik akun itu (`MinorFindingsTest`). Token yang masih berlaku tetap ada (multi-perangkat, disengaja).

### DB-006 — Keunikan pasangan dan user_id tidak dijaga database
- Severity: LOW · Status: CLOSED · Area: DATABASE · Jenis: RUNTIME read-only
- Lokasi: `academic.class_students`, `master.parent_students`, `academic.schedule_students`, `master.tentor_subjects` (hanya PK `id`);
  `master.students.user_id`, `master.tentors.user_id`, `master.parents.user_id` (tanpa UNIQUE).
- Bukti: `pg_index` hanya memuat PK `id` untuk tabel pasangan; tidak ada indeks unik pada `user_id`. Dev: 0 duplikat (data sangat kecil).
- Dampak: duplikasi bergantung pada kode. Pasangan ganda menggandakan hitungan/daftar kelas; satu akun dengan dua profil membuat `Tentor::where('user_id')->first()`
  memilih profil sembarang (ambigu untuk honor dan kepemilikan). Tagihan tetap terlindungi (unik per siswa+kelas+periode), absensi juga unik.
- Rekomendasi: jalankan query duplikat di salinan data nyata dulu; bila bersih, tambahkan UNIQUE (migration baru, diuji naik/turun).
- Perbaikan 2026-12-03: migration `2026_12_03_000000_add_unique_pair_constraints` (7 constraint; berhenti bila ada data ganda), uji naik/turun di `UniquePairConstraintTest`. Dev: 0 duplikat. RETEST: belum dijalankan pada database server.
- Retest server 2026-12-03 (dijalankan pemilik): `php artisan migrate:status` menampilkan `2026_12_03_000000_add_unique_pair_constraints` berstatus `[2] Ran`. **CLOSED**.

### DB-007 — `package_subject_id` tanpa FK dan bermakna ganda
- Severity: LOW · Status: CLOSED · Area: DATABASE · Jenis: STATIC + RUNTIME read-only
- Lokasi: `academic.class_subjects.package_subject_id` (uuid NOT NULL); `ClassController` (baris ±240, 285, 319).
- Bukti: migration awal memberi komentar "aktifkan jika package_subjects sudah dibuat"; tabel `package_subjects` tidak ada. Kode mengisi kolom dengan
  `$sub['package_subject_id'] ?? $class->package_id`, jadi bernilai `package_id` bila tidak dikirim.
- Dampak: nama kolom menyesatkan dan tidak ada jaminan referensial. Tidak ada orphan terukur (1 baris di dev).
- Rekomendasi: putuskan maknanya (pakai `package_id` dengan FK ke `website.packages`, atau hapus kolom). Perlu keputusan produk.
- Keputusan pemilik 2026-12-03: kolom dihapus. Tidak ada logika yang membacanya (hanya disalin saat duplikasi dan dikirim balik oleh web).
- Dampak tambahan yang ditemukan saat perbaikan: memasang mapel ke kelas **tanpa paket** menghasilkan HTTP 500 (`NOT NULL violation`).
- Perbaikan: migration `2026_12_04_000000_drop_class_subjects_package_subject_id` (ada `down()`), pemakaian di API dan web dihapus.
- Retest: `ClassSubjectPackageColumnTest` (3 test; sebelum perbaikan kelas tanpa paket 500). RETEST: jalankan `migrate` di server.
- Retest server 2026-12-03 (dijalankan pemilik): `php artisan migrate:status` menampilkan `2026_12_04_000000_drop_class_subjects_package_subject_id` berstatus `[2] Ran`. **CLOSED**.

### DB-008 — Efek samping hapus yang tidak terlihat
- Severity: INFO · Status: CLOSED · Area: DATABASE · Jenis: STATIC
- Bukti: `ParentController::destroy` menghapus profil dan akun orang tua; FK CASCADE menghapus `parent_students` dan `student_registration_requests`
  tanpa pesan. Pengaman hapus `exams`/`payrolls`/`curriculums` hanya di aplikasi (tidak ada FK penahan).
- Dampak: siswa bisa tersisa tanpa orang tua (query "siswa tanpa orang tua" mendeteksinya); jalur DB langsung (SQL manual/restore parsial) melewati pengaman.
- Rekomendasi: tampilkan jumlah data terkait sebelum hapus; pertahankan penjaga aplikasi dan dokumentasikan.
- Pembaruan 2026-12-03: dialog hapus orang tua kini menyebut jumlah siswa yang kehilangan tautan dan riwayat pengajuan yang ikut terhapus (belum diklik-uji). Pengaman exams/payrolls/curriculums tetap di aplikasi. RETEST.
- Audit integrasi 2026-12-03: setelah orang tua dihapus, halaman Data Siswa error 500 (`../integration/CROSS_AUDIT_FINDINGS.md` INT-001).
- Keputusan pemilik 2026-12-03: hapus orang tua ditolak bila ada anak yang akan tertinggal tanpa orang tua, sehingga tautan tidak lagi hilang diam-diam. Pesan dan dialog web belum diklik-uji.
- Retest server 2026-12-03 (uji klik pemilik): hapus orang tua ditolak dan pesan menyebut nama anak. Pengaman exams/payrolls/curriculums tetap di aplikasi. **CLOSED**.

### DB-009 — Backup dari database dev tidak bisa dipulihkan di instalasi baru
- Severity: MEDIUM · Status: **CLOSED** · Area: DATABASE · Jenis: RUNTIME (database uji)
- Lokasi: `BackupService::verify` (pemeriksaan "migration tidak dikenal"), `public.migrations`.
- Bukti: restore backup dev (`backup-20261029-…`) ke `bimbel_test` ditolak: "Backup berasal dari versi aplikasi yang lebih baru (4 migration tidak dikenal)".
  Empat nama: `2026_07_30_1042xx_2026_xx_xx_00000N_refactor_{packages,learning_locations,classes,schedules}_table`. Berkasnya sudah dilebur ke baseline.
  Pemeriksaan hanya mengabaikan nama yang sudah tercatat di `migrations` **database tujuan**; instalasi baru (dibuat dari kode sekarang) tidak punya catatan itu.
  Setelah 4 nama itu didaftarkan manual di database tujuan, restore berhasil penuh (skenario A).
- Dampak: penolakan aman (tidak ada data berubah) tetapi **memblokir pemindahan data** dari database yang pernah menjalankan migration lama (termasuk database dev dan
  server mana pun yang dibuat sebelum peleburan) ke server baru, tepat jalur yang dibuat `scripts/migrate-data.sh`. Database yang dibuat dari kode sekarang tidak terkena.
- Solusi sementara (di server baru, sebelum `backup:restore`): `INSERT INTO public.migrations (migration, batch)` untuk 4 nama di atas.
- Rekomendasi: daftar-putih nama migration lama yang dilebur (konfigurasi), atau abaikan nama yang tidak ada di kode tetapi ada di `migrations` backup; tambah test.
- Perbaikan (`e835375`, langsung di `main` atas persetujuan pemilik): `config/backup.php` → `legacy_migrations` (4 nama), dipakai `BackupService::verify`.
  Migration yang benar-benar tidak dikenal tetap ditolak.
- Retest: (1) test baru `BackupMigrationCompatTest` (3 test); kontrol dengan kode lama gagal dengan pesan yang sama seperti temuan. (2) CLI ujung ke ujung: backup dev lama
  (49 migration, 4 nama lama) dipulihkan ke `bimbel_test` hasil `migrate` bersih (0 catatan lama) **tanpa solusi manual**; 1 migration sisa dijalankan otomatis; 4 berkas privat + 26 publik.
  Suite penuh 184/184.

### BE-008 — Restore menerima berkas apa pun; Nginx mengeksekusi PHP di folder upload
- Severity: MEDIUM · Status: **CLOSED** · Area: SECURITY · Jenis: RUNTIME (penerimaan) + STATIC (eksekusi)
- Lokasi: `BackupService::safeFileEntries`/`swapDirectories`; `docs/SERVER-SETUP.md` blok Nginx API (`location ~ \.php$` + `snippets/fastcgi-php.conf`);
  `public/storage` → folder upload publik.
- Bukti: (1) entri `files/public//tmp/ZIPSLIP-ABS.txt` yang tidak ada di manifest diterima dan dipasang di folder upload (skenario C6); manifest hanya memuat checksum
  dump, bukan checksum berkas. (2) Konfigurasi Nginx yang didokumentasikan meneruskan setiap `*.php` di bawah root publik ke PHP-FPM; `try_files $fastcgi_script_name =404`
  hanya memastikan berkas ada, jadi `public/storage/x.php` akan dijalankan. Eksekusi dibuktikan pada retest dengan Nginx sungguhan (lihat Retest). Catatan koreksi: pernyataan awal "tidak ada Nginx di mesin ini" keliru; binary Nginx ada di `/usr/sbin/nginx`.
- Dampak: jika super admin memulihkan arsip buatan penyerang (mis. dikirim lewat pesan), berkas `.php` di `files/public/` tertanam dan dapat diakses lewat
  `/storage/…` → eksekusi kode sebagai `www-data`. Syarat: tindakan super admin dengan arsip berbahaya (skenario yang sama dengan SEC-06 audit lama).
  Path traversal (`..`) sudah ditolak dengan benar.
- Rekomendasi: (a) Nginx: `location ^~ /storage/ { location ~ \.php$ { return 403; } }` atau layani `/storage/` statis saja; (b) saat restore, tolak/lewati entri
  dengan ekstensi eksekusi (`.php`, `.phtml`, `.phar`) dan entri yang tidak ada di manifest; (c) tambahkan checksum per berkas ke manifest.
- Retest server 2026-12-03 (dijalankan pemilik): blok `/storage/` sudah diterapkan; berkas uji `uji.php` di folder upload publik yang diminta lewat Nginx dijawab `403` (tidak dijalankan), lalu berkas uji dihapus. **CLOSED**.

### DB-010 — Kebiasaan backup di dev dan cakupan retensi
- Severity: INFO · Status: **CLOSED** (diterima pemilik) · Area: DATABASE · Jenis: RUNTIME read-only + STATIC
- Bukti: `backup_settings.enabled=false`, backup terakhir 29 Okt (±35 hari); `prune()` hanya memangkas `SCHEDULED` dan `PRE_RESTORE`.
- Dampak: tidak ada di dev. Di produksi: backup otomatis harus diaktifkan dan retensi ≥7 (sudah ada di `docs/SERVER-SETUP.md` bagian E); backup MANUAL/UPLOADED menumpuk
  tanpa batas dan memakan disk.
- Keputusan pemilik 2026-12-03: backup manual/unggahan sengaja tidak dipangkas otomatis; dihapus sendiri oleh super admin.
  Mengaktifkan backup otomatis di server tetap wajib (SERVER-SETUP bagian E).

### BE-009 — ID path bukan UUID menghasilkan 500
- Severity: LOW · Status: **CLOSED** · Area: BACKEND · Jenis: AUTOMATED
- Lokasi: route dengan `{id}`/`{session}`/`{activity}`/`{tentor}` yang meneruskan teks mentah ke query: portal tentor (sesi, aktivitas, hasil ujian), siswa (hasil ujian),
  orang tua (tagihan, PDF, bukti), notifikasi, `admin/tentors/{tentor}`. Daftar lengkap: `known_input_errors.json` kunci `path`.
- Bukti: `GET /parent/invoices/bukan-uuid` → 500, `QueryException SQLSTATE[22P02]` (hanya di log; respons "Server Error").
- Reproduksi aman: `php artisan test tests/Feature/Audit/InputRobustnessTest.php` (hanya `bimbel_test`).
- Dampak: bukan kebocoran dan bukan injeksi; error palsu di log dan pesan membingungkan bagi pengguna.
- Rekomendasi: `Route::pattern()`/`whereUuid()` global untuk parameter ID, atau cek `Str::isUuid` seperti yang sudah dilakukan di sebagian controller.
- Perbaikan: `Route::patterns` UUID untuk 41 nama parameter di `routes/api.php`: ID bukan UUID → 404.
- Retest: `InputRobustnessTest` (daftar 5xx jalur/body/query/per_page kini kosong) + `InputHandlingTest` (7 test, termasuk permintaan sah tetap bekerja); suite penuh 202/202.
- Referensi commit: `1db5969` (`main`). Ditutup atas persetujuan pemilik; bukti retest di atas.

### BE-010 — Input salah tipe tidak divalidasi
- Severity: LOW · Status: **CLOSED** · Jenis: AUTOMATED · Daftar: kunci `body` dan `query`.
- Bukti: `?keyword[]=x` → `TypeError trim(): array given` (±20 endpoint daftar); `?month=zzzz` → 22P02; `POST admin/classes`, `admin/curriculums`, `admin/session-activities` dengan body salah tipe → 500.
- Rekomendasi: validasi query string (`keyword => string`, `status => in:...`, `month => date_format:Y-m`) lewat FormRequest; UUID `subject_id`/`class_id` divalidasi.
- Perbaikan: Middleware `SanitizeQueryString` menolak array pada parameter teks/`*_id` (422); `QueryException` format (22P02, 22007, 22008, 22003) → 422 tanpa detail (`bootstrap/app.php`); `CurriculumRequest`, `ClassRequest`, `SessionActivityRequest` tidak lagi error pada tipe salah.
- Retest: `InputRobustnessTest` (daftar 5xx jalur/body/query/per_page kini kosong) + `InputHandlingTest` (7 test, termasuk permintaan sah tetap bekerja); suite penuh 202/202.
- Referensi commit: `1db5969` (`main`). Ditutup atas persetujuan pemilik; bukti retest di atas.

### BE-011 — Rute menunjuk method yang tidak ada
- Severity: LOW · Status: **CLOSED** · Jenis: STATIC + AUTOMATED
- Bukti: `ParentController::store()` dan `ScheduleController::update()` tidak ada. Web tidak memanggil `POST admin/parents`; `updateSchedule` didefinisikan di `scheduleService.js` tetapi tidak dipakai.
- Rekomendasi: batasi `apiResource` dengan `->except([...])`, atau implementasikan bila memang dibutuhkan; hapus fungsi web yang tidak terpakai.
- Perbaikan: `apiResource` parents `except(['store'])`, schedules `except(['update'])` (341 → 339 route). `updateSchedule` di web masih ada tetapi tidak dipakai (tidak diubah: file web sedang dikerjakan agent lain).
- Retest: `InputRobustnessTest` (daftar 5xx jalur/body/query/per_page kini kosong) + `InputHandlingTest` (7 test, termasuk permintaan sah tetap bekerja); suite penuh 202/202.
- Referensi commit: `1db5969` (`main`). Ditutup atas persetujuan pemilik; bukti retest di atas.

### BE-012 — Profil lembaga publik 500 bila kosong
- Severity: LOW · Status: **CLOSED** · Jenis: AUTOMATED
- Lokasi: `CompanyProfileController::index` → `new CompanyProfileResource(CompanyProfile::first())`.
- Bukti: tabel kosong → `ErrorException: Attempt to read property "id" on null`; dengan satu baris → 200.
- Dampak: landing page gagal memuat profil pada instalasi tanpa seeder atau bila profil dihapus. Seeder membuat satu profil, jadi jarang.
- Rekomendasi: kembalikan `data: null` (200) bila kosong.
- Perbaikan: `CompanyProfileController::index` → `data: null` bila kosong; web memakai `company?.` sehingga aman (diperiksa statis).
- Retest: `InputRobustnessTest` (daftar 5xx jalur/body/query/per_page kini kosong) + `InputHandlingTest` (7 test, termasuk permintaan sah tetap bekerja); suite penuh 202/202.
- Referensi commit: `1db5969` (`main`). Ditutup atas persetujuan pemilik; bukti retest di atas.

### BE-013 — `per_page` tanpa batas
- Severity: LOW · Status: **CLOSED** · Jenis: AUTOMATED
- Lokasi: leads, parents, students, education-levels, tentors, subjects, curriculums, locations, schedules, schedules/sessions (semuanya khusus admin).
- Dampak: satu permintaan dapat memuat seluruh tabel; risiko memori hanya dari akun admin.
- Rekomendasi: `min(max($perPage, 1), 100)` seperti sudah dilakukan di sebagian endpoint.
- Perbaikan: `SanitizeQueryString` membatasi `per_page`/`perPage` 1–200 (nilai terbesar yang diminta web); 0/negatif/bukan angka memakai bawaan.
- Retest: `InputRobustnessTest` (daftar 5xx jalur/body/query/per_page kini kosong) + `InputHandlingTest` (7 test, termasuk permintaan sah tetap bekerja); suite penuh 202/202.
- Referensi commit: `1db5969` (`main`). Ditutup atas persetujuan pemilik; bukti retest di atas.

### BE-014 — Penulisan ganda tidak atomik
- Severity: LOW · Status: **CLOSED** · Jenis: STATIC
- Bukti: `MaterialController::update`/`destroy` menghapus berkas **sebelum** menulis database (bila penulisan gagal, baris menunjuk berkas yang sudah hilang);
  `ArticleController::store/update` (artikel lalu kategori), `TentorController::update` (tentor lalu akun), `StudentController::update` (siswa lalu alamat keluarga),
  `PasswordService::change` (password lalu token) tanpa transaksi. Alur uang tidak termasuk (sudah transaksional).
- Rekomendasi: bungkus dengan `DB::transaction`; hapus berkas setelah commit (`DB::afterCommit`).
- Perbaikan: berkas materi dihapus **setelah** baris tersimpan/terhapus; `DB::transaction` pada artikel+kategori, tentor+akun, siswa+alamat keluarga, ganti password.
  Pola yang sama di luar teks temuan ikut diperbaiki: `UserController::toggleStatus`/`resetPassword`, `StudentController::toggleStatus`.
- Retest: `tests/Feature/Regression/AtomicWriteTest.php` (10 test; kegagalan buatan pada langkah kedua). Sebelum perbaikan 9 gagal (temuan terbukti), sesudah 10/10. Suite 240/240.
- Batas: berkas yang gagal dihapus setelah commit tertinggal sebagai yatim (disengaja, lebih aman daripada hilang); tidak ada pembersihan berkas yatim.
- Referensi commit: `bf66acc` (`main`). Ditutup atas persetujuan pemilik.

### BE-015 — Catatan kecil
- Severity: INFO · Status: CLOSED · Jenis: AUTOMATED + STATIC
- 404 `PATCH notifications/{id}/read` memuat `No query results for model [Illuminate\Notifications\DatabaseNotification]`.
- `GET admin/finance/payrolls/preview` memanggil `syncExceptions` yang menulis data (efek samping pada permintaan GET).
- 2026-12-03: 404 notifikasi memakai pesan sendiri (`MinorFindingsTest`, daftar kebocoran `known_input_errors.json` kosong). `payrolls/preview` tetap mencatat pengecualian: idempoten dan disengaja agar Admin bisa meninjau sebelum menyusun payroll; tidak diubah.

### BE-016 — Advisori Composer belum ditambal
- Severity: MEDIUM · Status: **CLOSED** · Area: SECURITY · Jenis: AUTOMATED + STATIC
- Lokasi: `bimbel-api/composer.lock`.
- Bukti: `composer audit --locked` → 14 advisori. Yang mungkin relevan: laravel/framework CVE-2026-142611 (validation bypass; aplikasi memakai aturan array). Lainnya tampak tidak terjangkau (static).
- Rekomendasi: jalankan perintah tambalan sempit di laporan 07, lalu suite test penuh dan `composer audit` ulang. Jangan `composer update` penuh (menaikkan Symfony/Guzzle ke 8.x). Perlu persetujuan karena mengubah dependensi.
- Perbaikan (disetujui pemilik): perintah tambalan sempit diterapkan; hanya `composer.lock` berubah: laravel/framework 13.39.0 → 13.45.0, symfony/http-foundation dan http-kernel → 7.4.25,
  mailer dan routing → 7.4.24.
- Retest: `composer audit --locked` → "No security vulnerability advisories found"; suite 240/240; `config:cache` dan `route:cache` berjalan (339 route API).
- Sisa: server nyata perlu `composer install` (dijalankan oleh `scripts/update-server.sh`); `NOT TESTED` di server.
- Referensi commit: `f611efe` (`main`). Ditutup setelah server diperbarui dan `composer audit` di server bersih.
- Retest server 2026-12-03 (dijalankan pemilik, setelah `update-server.sh`): `composer audit` → "No security vulnerability advisories found". **CLOSED**.

### BE-017 — Advisori npm pada alat pengembangan
- Severity: LOW · Status: CLOSED · Area: SECURITY · Jenis: AUTOMATED
- Bukti: `npm audit` web 10 dan api 6; `npm audit --omit=dev` = 0 di keduanya.
- Rekomendasi: `npm audit fix` pada branch/commit tersendiri lalu `npm run build` dan `npm run lint`; pertimbangkan menghapus `package.json` bawaan di `bimbel-api` bila tidak dipakai (`composer setup` masih memanggilnya).

## Template temuan
- Perbaikan dan retest 2026-12-03: `npm audit fix` tanpa `--force` di web dan api (hanya lockfile); `npm audit` 0; build web lulus. Aset Vite bawaan `bimbel-api` tidak dibangun ulang.

### BE-001 / DB-001 — Judul temuan
- Severity: CRITICAL / HIGH / MEDIUM / LOW / INFO
- Status: OPEN / RETEST / CLOSED
- Area: BACKEND / DATABASE / SECURITY
- Lokasi file, route, schema, tabel, atau kolom:
- Jenis pemeriksaan: STATIC / AUTOMATED / RUNTIME
- Bukti non-sensitif:
- Langkah reproduksi aman:
- Dampak:
- Rekomendasi:
- Hasil retest:
- Referensi commit:
