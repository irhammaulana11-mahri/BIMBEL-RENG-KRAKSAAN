# Deploy Bimbel Reng Kraksaan

Panduan memasang aplikasi di server baru atau memperbarui server yang sudah berjalan.
Untuk urutan lengkap memasang server lokal sampai subdomain Cloudflare aktif (lewat Cloudflare Tunnel, tanpa membuka port router), ikuti [SERVER-SETUP.md](SERVER-SETUP.md).

| Bagian | Folder | Teknologi |
|---|---|---|
| Backend API | `bimbel-api` | Laravel 11, PHP ≥ 8.3, PostgreSQL ≥ 14 |
| Frontend | `bimbel-web` | React + Vite (hasil build berupa file statis) |
| Aplikasi Android | `bimbel-android` | Flutter (APK rilis, wajib HTTPS) |

## 1. Database (PostgreSQL)

Buat database dan user. User tersebut harus pemilik database, karena migration membuat schema
(`master`, `academic`, `website`, `exam`, `finance`, `logs`) dan extension `uuid-ossp`.

```sql
CREATE USER bimbel_user WITH PASSWORD 'ganti-password-kuat';
CREATE DATABASE bimbel_kraksaan_db OWNER bimbel_user;
```

Jika user bukan superuser, aktifkan extension sekali sebagai superuser:

```sql
\c bimbel_kraksaan_db
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
```

## 2. Backend (`bimbel-api`)

```bash
cd bimbel-api
composer install --no-dev --optimize-autoloader
cp .env.example .env
php artisan key:generate
```

Isi `.env`:

- `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL` = alamat API
- `DB_*` sesuai langkah 1
- `SEED_ADMIN_EMAIL` dan `SEED_ADMIN_PASSWORD` untuk akun pertama (dibuat sebagai **Super Admin**)

Lalu buat seluruh tabel dan data acuan:

```bash
php artisan migrate --force
php artisan db:seed --force
php artisan storage:link
php artisan config:cache && php artisan route:cache
```

- **`migrate`** membuat semua tabel dari nol. Migration pertama
  (`2026_06_01_000000_create_base_schema_tables`) berisi tabel inti yang dulu dibuat manual.
- **`db:seed`** mengisi peran login, jenjang kelas, paket bimbingan, profil lembaga, dan akun pertama.
  Akun pertama dibuat sebagai Super Admin bila belum ada Super Admin; peran akun yang sudah ada tidak diubah.
  Seeder aman dijalankan ulang (tidak menggandakan data). Jika `SEED_ADMIN_PASSWORD` kosong,
  password acak ditampilkan sekali di terminal.
- **`storage:link`** diperlukan agar gambar website (banner, logo, artikel) bisa diakses.
  Berkas materi belajar disimpan privat di `storage/app/private/materials`
  dan hanya dibuka lewat API ber-login.

Folder `storage/` dan `bootstrap/cache/` harus bisa ditulis oleh user web server.

## 3. Frontend (`bimbel-web`)

```bash
cd bimbel-web
npm ci
cp .env.example .env    # isi VITE_API_URL = alamat backend tanpa /api
npm run build
```

Sajikan isi folder `dist/` sebagai situs statis. Karena memakai React Router, semua path
diarahkan ke `index.html`. Contoh untuk Nginx:

```nginx
location / {
    try_files $uri /index.html;
}
```

`VITE_API_URL` dibaca saat build. Setelah mengubahnya, jalankan `npm run build` lagi.

## 4. Penjadwal & Backup

Backup otomatis (menu **Pengaturan → Backup & Pemulihan**, hanya untuk **Super Admin**) dijalankan oleh penjadwal Laravel.
Pasang satu baris cron untuk user web server (mis. `www-data`):

```cron
* * * * * cd /path/ke/bimbel-api && php artisan schedule:run >> /dev/null 2>&1
```

Halaman Backup menampilkan peringatan bila cron ini belum berjalan. Penjadwal yang sama juga
membersihkan token login kedaluwarsa setiap hari. Tiap 15 menit penjadwal juga menutup
pengajuan pindah jadwal/lokasi yang sesinya sudah lewat (`php artisan requests:close-stale`) dan memberi tahu pengajunya.

**Keamanan login:**

- Isi `CORS_ALLOWED_ORIGINS` dengan alamat web (mis. `https://bimbel.bolinggo.org`) agar API hanya bisa
  dipanggil dari web lembaga. Kosong = semua origin (hanya untuk pengembangan).
- Token login berlaku 12 jam (`SANCTUM_EXPIRATION`, menit). Setelah itu pengguna diminta masuk lagi.
- Setelah 5 kali gagal dalam 1 menit untuk email + alamat IP yang sama, login ditolak (HTTP 429) selama
  1 menit. Penghitung disimpan di cache aplikasi (`CACHE_STORE`).
- Bila API berada di belakang proxy/load balancer lain (bukan Nginx langsung ke PHP-FPM), atur
  *trusted proxies* agar IP asli pengguna terbaca. Tanpa itu, semua pengguna terlihat ber-IP sama dan
  batas login berlaku per email saja.

- **Program PostgreSQL client** (`pg_dump`, `pg_restore`, `psql`) harus terpasang dengan versi
  sama atau lebih baru dari server database: `sudo apt install postgresql-client-16`.
  Pemulihan ditolak bila versinya belum memuat perbaikan keamanan `\restrict`
  (minimal 17.6 / 16.10 / 15.14 / 14.19 / 13.22); perbarui dengan `sudo apt upgrade postgresql-client-16`.
  Lokasi lain dapat diatur lewat `BACKUP_PG_DUMP`, `BACKUP_PG_RESTORE`, `BACKUP_PSQL` di `.env`.
- **Lokasi arsip:** bawaan `storage/app/backups` (tidak bisa diakses dari web); di server produksi
  `/srv/data/bimbel-reng-kraksaan/backups` lewat `BACKUP_PATH`. Folder upload ikut dipindah lewat `UPLOAD_PRIVATE_PATH`
  (berkas materi & bukti transfer) dan `UPLOAD_PUBLIC_PATH` (gambar website); semuanya disiapkan oleh
  `scripts/setup-data-dir.sh`. **Folder backup dan kedua folder upload harus satu filesystem**, karena pemulihan
  memasang hasil ekstrak dengan `rename`. Unduh salinan secara berkala ke luar server.
- **Unggah backup** dari server lain dibatasi `upload_max_filesize` dan `post_max_size` PHP
  (serta `client_max_body_size` Nginx). Naikkan sesuai ukuran arsip, mis. `512M`.
- **Proses panjang:** backup & pemulihan berjalan setelah respons dikirim. Pastikan
  `request_terminate_timeout` PHP-FPM tidak terlalu kecil (mis. `0` atau `1800`).

Perintah darurat dari terminal (bila halaman Admin tidak bisa dibuka):

```bash
php artisan backup:run                 # backup manual (database + berkas)
php artisan backup:restore --list      # daftar backup
php artisan backup:restore <nama-berkas.zip>   # pulihkan (minta ketik PULIHKAN)
```

**Pindah server:** pasang aplikasi seperti langkah 1–3 (`migrate` + `db:seed`), salin berkas
`.zip` dari server lama lalu jalankan `php artisan backup:restore /path/berkas.zip`, atau unggah lewat menu Backup lalu pulihkan.
Langkah ini diotomatiskan oleh `scripts/migrate-data.sh`:

```bash
# Di server lama: backup + checksum, opsional langsung disalin ke server baru
./scripts/migrate-data.sh export --to admin@IP-SERVER-BARU:/home/admin
# Di server baru (setelah langkah 1–3): verifikasi checksum, migrate, pulihkan, cache, cek /up
./scripts/migrate-data.sh import /home/admin/backup-....zip
```

File `.env` dan token login tidak ikut pindah; salin nilai `.env` secara manual dan pengguna perlu login ulang.

## 5. Domain & Cloudflare

Subdomain yang dipakai lembaga ini:

| Subdomain | Isi | `.env` |
|---|---|---|
| `bimbel.bolinggo.org` | Web (`bimbel-web/dist`) | `VITE_API_URL=https://api-bimbel.bolinggo.org` saat build web |
| `api-bimbel.bolinggo.org` | API Laravel | `APP_URL=https://api-bimbel.bolinggo.org`, `CORS_ALLOWED_ORIGINS=https://bimbel.bolinggo.org` |

**Server lokal tanpa membuka port router (dipakai lembaga ini): Cloudflare Tunnel.** Langkah lengkap di
[SERVER-SETUP.md](SERVER-SETUP.md). Intinya:

1. Nginx hanya mendengar `127.0.0.1:80`; `cloudflared` meneruskan kedua subdomain ke sana. Record DNS lain
   milik `bolinggo.org` tidak diubah.
2. IP asli pengguna (wajib untuk batas login per pengguna): `set_real_ip_from 127.0.0.1;` +
   `real_ip_header CF-Connecting-IP;` di Nginx.
3. `fastcgi_param HTTPS on;` di blok API, karena tunnel → Nginx memakai HTTP lokal.
4. SSL/TLS mode **Full**, *Always Use HTTPS* aktif. Tidak perlu sertifikat di server.
5. Firewall: tutup semua koneksi masuk kecuali SSH dari LAN.

**Alternatif bila kelak memakai VPS (IP publik):** record `A` *Proxied* untuk kedua subdomain; mode
**Full (strict)** dengan Origin Certificate di Nginx; `set_real_ip_from` berisi daftar IP Cloudflare
(https://www.cloudflare.com/ips/); firewall port 80/443 hanya dari IP Cloudflare.

Paket gratis Cloudflare membatasi body permintaan 100 MB. Unggah backup yang lebih besar langsung di server
(`php artisan backup:restore /path/berkas.zip`).

## 6. Aplikasi Android (`bimbel-android`)

Build rilis **wajib** memakai kunci rilis sendiri dan alamat API **HTTPS**; tanpa keduanya build dihentikan
dengan pesan jelas. Build debug tetap boleh memakai HTTP ke server lokal.

**Sekali saja — buat kunci rilis** (simpan di luar repository, mis. `~/keys/`):

```bash
keytool -genkeypair -v -keystore ~/keys/bimbel-reng-release.jks -alias bimbel-reng \
  -keyalg RSA -keysize 2048 -validity 10000
```

Lalu buat `bimbel-android/android/key.properties` (sudah di-ignore git):

```properties
storeFile=/home/USER/keys/bimbel-reng-release.jks
storePassword=PASSWORD_KEYSTORE
keyAlias=bimbel-reng
keyPassword=PASSWORD_KUNCI
```

> **Simpan cadangan berkas `.jks` dan kedua password di tempat aman (mis. penyimpanan terenkripsi).**
> Bila hilang, pembaruan aplikasi tidak bisa dipasang di atas versi lama; pengguna harus uninstall dulu.

**Build APK rilis:**

```bash
cd bimbel-android
flutter build apk --release --split-per-abi --dart-define=API_URL=https://api-bimbel.bolinggo.org
```

Hasilnya satu APK per jenis prosesor di `build/app/outputs/flutter-apk/` (±18–22 MB, bukan ±56 MB):

| Berkas | Untuk |
|---|---|
| `app-arm64-v8a-release.apk` | Hampir semua HP Android masa kini — **bagikan yang ini** |
| `app-armeabi-v7a-release.apk` | HP lama / sangat murah (32-bit), bila yang di atas gagal dipasang |
| `app-x86_64-release.apk` | Emulator & perangkat x86 (jarang) |

Sidik jari kunci rilis (SHA-256) untuk memastikan APK resmi:
`0f5d19ca3bef2aa2338be858d06ddf8e37318d8abbe781421e629e8e5f759ca2`
(cek: `apksigner verify --print-certs berkas.apk`).

APK yang dulu ditandatangani kunci debug tidak bisa diperbarui dengan APK rilis: pengguna perlu uninstall versi
lama satu kali sebelum memasang versi rilis.

**Menerbitkan ke halaman unduh web** (`https://bimbel.bolinggo.org/unduh`): naikkan `version:` di
`bimbel-android/pubspec.yaml`, lalu dari komputer pengembang:

```bash
./scripts/publish-apk.sh --to USER@IP_SERVER      # build, cek tanda tangan, kirim ke server
./scripts/publish-apk.sh --skip-build --lokal     # coba halaman /unduh di komputer ini
```

Skrip membangun APK, menolak bila tanda tangannya bukan kunci rilis di atas, menamai berkas sesuai versi,
membuat `aplikasi.json`, lalu menyalinnya ke `/srv/data/bimbel-reng-kraksaan/apk/`. Server perlu blok Nginx
`/apk/` (SERVER-SETUP.md C6); sebelum ada, halaman menampilkan "Aplikasi belum tersedia".
APK lama di folder itu tidak dihapus otomatis.

## Memperbarui server yang sudah berjalan

Bila pembaruan membuat aplikasi bermasalah, ikuti [ROLLBACK.md](ROLLBACK.md).

**Sekali saja, sebelum pembaruan yang memuat migration `add_unique_pair_constraints`:** pastikan tidak ada data
ganda. Jalankan di server; semua angka harus `0`:

```bash
sudo -u postgres psql -d <nama_database> <<'SQL'
select 'class_students' as data, count(*) from (select 1 from academic.class_students group by class_id, student_id having count(*)>1) x
union all select 'schedule_students', count(*) from (select 1 from academic.schedule_students group by schedule_id, student_id having count(*)>1) x
union all select 'parent_students', count(*) from (select 1 from master.parent_students group by parent_id, student_id having count(*)>1) x
union all select 'tentor_subjects', count(*) from (select 1 from master.tentor_subjects group by tentor_id, subject_id having count(*)>1) x
union all select 'students.user_id', count(*) from (select 1 from master.students where user_id is not null group by user_id having count(*)>1) x
union all select 'tentors.user_id', count(*) from (select 1 from master.tentors where user_id is not null group by user_id having count(*)>1) x
union all select 'parents.user_id', count(*) from (select 1 from master.parents where user_id is not null group by user_id having count(*)>1) x;
SQL
```

Bila ada yang bukan `0`, rapikan datanya dulu. Migration menolak berjalan dan tidak menghapus apa pun.

**Pembaruan rapor semester** (migration `add_period_type_to_progress_reports`): API, web, dan APK harus diganti
bersamaan, karena alamat API rapor berubah dan aplikasi Android lama tidak bisa lagi membuka rapor.

1. Periksa teks `bimbel-api/config/tumbuh_kembang.php` bersama psikolog atau guru BK sebelum rapor semester
   pertama diterbitkan; teks itu dibaca orang tua.
2. Jalankan `./scripts/update-server.sh` (backup, `composer install`, `php artisan migrate`, bangun web).
3. Bangun ulang APK (§6) dan bagikan.
4. `ANTHROPIC_API_KEY` di `.env` server tidak dipakai lagi dan boleh dihapus.

Rapor bulanan yang sudah terbit tidak dihapus; tampil sebagai **Arsip**. Draft bulanan lama tidak ditampilkan lagi.

**Rekening tujuan transfer.** Isi di `.env` server agar orang tua melihatnya di tagihan (web, Android, PDF):

```
FINANCE_BANK_NAME="BRI"
FINANCE_BANK_ACCOUNT="nomor rekening bimbel"
FINANCE_BANK_HOLDER="nama pemilik rekening"
```

Lalu jalankan `php artisan config:cache` (atau `./scripts/update-server.sh`). Selama nomornya kosong, tidak ada
rekening yang ditampilkan. Bangun ulang APK agar rekening dan alasan penolakan tampil di Android.

**Pengingat tagihan.** `finance:remind-invoices` berjalan tiap pukul 08.00 WIB lewat cron `schedule:run` (§4):
orang tua diingatkan 3 hari sebelum jatuh tempo dan sekali setelah lewat. Pada hari pertama, tiap tagihan lama yang
masih menunggak mendapat satu pengingat; periksa dulu daftar tunggakan di Admin sebelum memasang.

**Nginx tidak diperbarui otomatis.** Salin blok `/storage/`, blok `/apk/`, dan header `Content-Security-Policy` (termasuk izin skrip analytics) dari
`docs/SERVER-SETUP.md` bagian C6 bila server belum memilikinya.

Cara otomatis (menarik kode, backup, migrasi, cache, build web, muat ulang PHP-FPM, cek `/up`):

```bash
./scripts/update-server.sh --dry-run   # lihat dulu migration yang tertunda
./scripts/update-server.sh             # jalankan penuh (minta konfirmasi sebelum migrasi)
```

Opsi: `--skip-backup`, `--skip-web`, `-y`. Cara manual setara:

```bash
git pull
cd bimbel-api && composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan config:cache && php artisan route:cache
cd ../bimbel-web && npm ci && npm run build
```

**Perubahan hanya di web** (`bimbel-web`): tidak perlu backup, migrasi, atau PHP.

```bash
./scripts/update-web.sh --dry-run   # lihat commit yang akan ditarik
./scripts/update-web.sh
```

Skrip berhenti bila pembaruan ternyata mengubah `bimbel-api`; saat itu pakai `update-server.sh`. Jangan `git pull`
lebih dulu, karena pemeriksaan itu membandingkan dengan kode yang belum ditarik.

Migration aman dijalankan pada database yang sudah berisi data. Migration baseline dan penyelaras
skema tidak mengubah apa pun pada database yang tabelnya sudah ada.

## Catatan

- **Seeder:** `php artisan db:seed` juga aman di server yang sudah berjalan,
  tetapi biasanya tidak diperlukan lagi.
- **Tarif tentor:** awalnya Rp 0. Atur di **Keuangan → Honor Tentor → Tarif Tentor**
  sebelum menyetujui payroll.
- **Mode gelap:** jika menambah kelas warna Tailwind baru dan tampilannya salah di mode gelap,
  jalankan `python3 scripts/gen-dark-theme.py src` di folder `bimbel-web`.
