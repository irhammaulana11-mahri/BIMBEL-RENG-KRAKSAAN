# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Sistem manajemen Bimbel Reng Kraksaan (bimbingan belajar). Satu repo, tiga aplikasi yang memakai **satu API yang sama**:

| Folder | Isi | Stack |
|---|---|---|
| `bimbel-api` | Backend REST | Laravel (`composer.json`: `^13.30`), PHP ≥ 8.3, PostgreSQL, Sanctum |
| `bimbel-web` | Web: situs publik + portal Admin/Tentor/Orang Tua/Siswa | React 19, Vite, Tailwind 4, React Router 7, axios |
| `bimbel-android` | Aplikasi mobile semua portal (admin versi ringan) | Flutter, paket `http` |

Bahasa kode domain, komentar, pesan commit, dan dokumen adalah **Bahasa Indonesia**; ikuti itu.
Catatan: `docs/DEPLOY.md` menyebut "Laravel 11", tetapi versi yang terpasang mengikuti `composer.json`.

## Perintah

**API** (`cd bimbel-api`)
```bash
composer setup                       # install, .env, key:generate, migrate, build aset
composer dev                         # serve + queue + pail + vite sekaligus
php artisan serve --port=8001        # port 8001 yang diharapkan web & Android (.env.example)
php artisan migrate && php artisan db:seed
composer test                        # = config:clear + php artisan test
php artisan test --filter=NamaTest   # satu test / satu kelas
php artisan test tests/Feature/Finance   # satu folder
./vendor/bin/pint                    # format PHP
```

**Web** (`cd bimbel-web`): `npm ci`, `npm run dev`, `npm run build`, `npm run lint`, `npm test` (vitest; baru mencakup
utilitas dan interceptor axios, belum ada test halaman).
`VITE_API_URL` = alamat API **tanpa** `/api`, dibaca saat build.

**Android** (`cd bimbel-android`): `flutter pub get`, `flutter analyze`, `flutter test`,
`flutter run --dart-define=API_URL=http://10.0.2.2:8001` (emulator). Build rilis wajib kunci rilis + API HTTPS;
rincian di `docs/DEPLOY.md` §6 dan `bimbel-android/README.md`. Gradle butuh JDK 17 (`android/gradle.properties`).

## Test API: aturan penting

- Test **hanya** berjalan di database PostgreSQL `bimbel_test` (bukan SQLite). `tests/TestCase.php` menolak
  berjalan bila koneksi menunjuk database lain atau config ter-cache, lalu men-drop semua schema aplikasi dan
  migrate + seed sekali per proses. Setiap test dibungkus transaksi.
- Database `bimbel_test` harus sudah ada dan bisa diakses user `.env`. Jalankan `php artisan config:clear`
  bila test menolak jalan karena config ter-cache.
- Fixture bersama ada di `tests/Concerns/BuildsAuditFixtures.php`; test regresi/keamanan ada di
  `tests/Feature/{Regression,Security,Finance,Academic}`.

## Arsitektur API

- **Routing**: seluruh rute di `routes/api.php`, dibagi per kelompok: publik (login, konten website, form lead) →
  umum ber-login → `admin/*` → portal tentor/siswa/orang tua. Hak akses lewat middleware `role:admin,super_admin`
  (`RoleMiddleware`), token Sanctum bearer (berlaku 12 jam, `SANCTUM_EXPIRATION`). Login dibatasi 5 gagal/menit per email+IP.
- **Lapisan**: `Http/Controllers/Api/<Domain>` tipis → logika bisnis di `app/Services/<Domain>` (Academic, Finance,
  Exam, Account, Lead, Parent, Student, StudentPortal, Tentor, System, Admin). Taruh logika baru di Services.
  Respons memakai trait `ApiResponse`.
- **PostgreSQL multi-schema**: `master`, `academic`, `website`, `exam`, `finance`, `logs` (+ `public` untuk extension
  `uuid-ossp`). Model di `app/Models/<Schema>` mengikuti pembagian ini. Migration pertama
  (`2026_06_01_000000_create_base_schema_tables`) memuat tabel inti; migration membuat schema & extension sehingga
  user DB harus pemilik database.
- **Integritas keuangan ditegakkan di DB**, bukan hanya di PHP (constraint, satu pembayaran PENDING per tagihan,
  FK jadwal RESTRICT, log audit keuangan append-only). Jangan melonggarkan ini lewat kode aplikasi; baca spesifikasinya dulu.
- **Mesin tarif**: tagihan & honor dihitung dari aturan `finance.fee_rules` (`FeeRuleEngine`, `InvoiceService`,
  `PayrollService`), bukan dari absensi langsung. Absensi hanya fakta; tanpa aturan berlaku harga paket / tarif per sesi tentor.
  Tagihan selalu per siswa per kelas per bulan. Absensi siswa pada sesi yang sudah selesai dikunci setelah tagihan terbit; koreksi lewat
  pengajuan (tentor ajukan, admin setujui).
- **Mode operator tunggal**: admin dan super admin dipegang satu orang. `config/finance.php` →
  `FINANCE_APPROVAL_MODE=single_operator` mengizinkan menyetujui pengajuan sendiri, diganti kontrol pengganti
  (password ulang, alasan wajib, bukti transfer wajib, konfirmasi honor oleh tentor). Jangan menegakkan "akun berbeda".
- **Backup/restore** (khusus `super_admin`): `BackupController` + command `backup:run|restore|scheduled`;
  memerlukan `pg_dump/pg_restore/psql` dan cron `schedule:run`. Middleware `BlockDuringRestore` memblokir API saat pemulihan.
- **Berkas**: gambar website di disk publik (`storage:link`); berkas materi di disk privat
  (`storage/app/private/materials`), hanya lewat `GET /api/materials/{id}/file` dengan otorisasi per peran.
  Orang tua hanya bisa membuka materi aktif yang dibahas di sesi (tidak batal) kelas anaknya.
  Unggahan materi hanya PDF/gambar karena ditampilkan penampil terlindungi: web menggambarnya ke canvas
  (`pdfjs-dist`, `components/material-viewer`), Android di dalam aplikasi (`widgets/secure_viewer.dart` + `MainActivity.kt`,
  `FLAG_SECURE`). Jangan membuka berkas materi dengan penampil bawaan browser atau aplikasi lain.
  Lokasi folder upload dan backup dapat dipindah lewat `UPLOAD_PRIVATE_PATH`, `UPLOAD_PUBLIC_PATH`, `BACKUP_PATH`
  (produksi: `/srv/data/bimbel-reng-kraksaan/*`, lihat `scripts/setup-data-dir.sh`); jangan menulis `storage_path('app/...')` langsung,
  pakai `config('filesystems.disks.*.root')`. Ketiganya harus satu filesystem (pemulihan memakai `rename`).
- **Rapor**: hitungan di `Services/Academic/ReportCalculator`; rekap bulanan (`MonthlyRecapService`, dihitung langsung) dan
  rapor semester (`SemesterReportService`, draft/terbit) berbagi tabel `academic.progress_reports` (`period_type`).
  Template tumbuh kembang di `config/tumbuh_kembang.php`. Tidak ada layanan AI (dihapus Desember 2026); jangan ditambahkan lagi.
- Waktu bisnis memakai WIB lewat `app/Support/LocalTime.php`; notifikasi dalam aplikasi (tabel `notifications`, tanpa push).

## Arsitektur web (`bimbel-web/src`)

`routes/` dipecah per portal (`adminRoutes`, `tentorRoutes`, `parentRoutes`, `studentRoutes`, `publicRoutes`) dengan
`ProtectedRoute` + `RequireRole`; tiap portal punya layout di `layouts/`. Panggilan API terpusat di `services/<domain>`
di atas instance `api/axios.js`; auth di `context/AuthContext.jsx`. Tabel memakai kelas global `ui-table`
(`styles/table.css`) dan `TablePagination` (10/25/50/100; server-side bila API berpaginasi, selain itu `useClientPagination`).
Pengecualian: tabel berkelompok (Jenjang & Tingkatan Kelas, Mata Pelajaran) memuat seluruh data tanpa paginasi,
awalnya tertutup, dengan tombol +/− (`ExpandCollapseButton`) dan footer ringkasan (`TableSummary`); jangan dikembalikan
ke `TablePagination`. Isian dropdown yang panjang memakai `components/ui/SearchSelect.jsx`.

## Arsitektur Android (`bimbel-android/lib`)

`api/api_client.dart` (HTTP + token Bearer di secure storage), `auth/auth_state.dart`, `screens/{student,parent,tentor,admin}`,
`widgets/` bersama. Alamat API dari `--dart-define=API_URL` (`config.dart`).
Portal admin di Android **sengaja versi ringan** (dashboard, verifikasi bukti bayar, catat pembayaran, persetujuan
pindah jadwal/pendaftaran, absensi hari ini). Fitur admin berat tetap di web; jangan dipindahkan tanpa diminta.
Absensi tentor memakai GPS (geolocator) dan web punya padanannya; ubah keduanya bersamaan.

## Keputusan lingkup yang mengikat

- Ujian dikerjakan **siswa online** (dua mode: lewat aktivitas EXAM sesi, atau terjadwal `opens_at/closes_at`);
  nilai tampil setelah semua essay dinilai.
- **Rapor terbit hanya per semester** (Ganjil Jul–Des, Genap Jan–Jun), per siswa per kelas; ortu/siswa melihat hanya setelah
  admin menerbitkan (angka dibekukan saat terbit).
- **Kehadiran** = hadir dibagi sesi yang absensinya tercatat; sesi belum dicatat tidak dianggap tidak hadir dan ditulis terpisah.
- **Tiap bulan ada rekap pembelajaran** (kehadiran, materi, nilai ujian/quiz, catatan tentor) tanpa terbit; ortu/siswa
  langsung melihatnya, termasuk catatan tentor. Catatan terkunci bila rapor semester yang mencakup bulannya sudah terbit.
- Rapor bulanan yang terlanjur terbit sebelum aturan ini tetap terbaca sebagai arsip.
- Pembayaran ortu: unggah bukti transfer lalu diverifikasi admin, atau admin catat tunai.

## Dokumen rujukan

- `docs/DEPLOY.md`: pemasangan/pembaruan server, `.env`, penjadwal, backup, build APK.
- `docs/SERVER-SETUP.md`: server lokal + Cloudflare Tunnel (`bimbel.bolinggo.org`, `api-bimbel.bolinggo.org`).
- `docs/REMEDIATION-SPEC.md` (keputusan D-01…D-12, bersifat mengikat) dan `docs/REMEDIATION-REPORT.md`:
  baca sebelum mengubah absensi, pembayaran, payroll, backup, atau token.
