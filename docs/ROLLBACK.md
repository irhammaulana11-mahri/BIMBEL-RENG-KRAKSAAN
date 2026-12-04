# Rencana rollback

Cara kembali ke versi sebelumnya bila pembaruan membuat aplikasi bermasalah. Perintah dijalankan di server sebagai
pengguna admin pemilik folder aplikasi, kecuali disebut lain.

> Status: disusun dari isi `scripts/update-server.sh`, `scripts/update-web.sh`, dan layanan backup.
> **Belum dilatih di server** (lihat [Latihan](#latihan)).

## Sebelum setiap pembaruan

1. Catat versi yang sedang berjalan: `cd /var/www/bimbel-reng-kraksaan && git log --oneline -1`
2. Perbarui lewat skrip. `update-server.sh` membuat backup bercatatan `sebelum update <versi baru>`;
   jangan pakai `--skip-backup`.
3. Perbarui di luar jam sibuk, lalu langsung coba: login, satu halaman keuangan, satu halaman absensi.
4. Sebelum mengubah `.env` atau Nginx, salin dulu berkas lamanya. Keduanya tidak ada di git maupun backup:
   `cp bimbel-api/.env ~/env-$(date +%F).bak` dan `sudo cp /etc/nginx/sites-available/bimbel ~/nginx-bimbel-$(date +%F).bak`

## Pilih jalur

| Keadaan | Jalur |
|---|---|
| Hanya tampilan web yang rusak | [A](#a-hanya-web) |
| API bermasalah, data tetap benar | [B](#b-kode-saja) |
| Data rusak atau hilang karena pembaruan, atau versi lama tidak jalan dengan database baru | [C](#c-kode-dan-database) |
| Aplikasi Android bermasalah | [D](#d-aplikasi-android) |
| Gangguan kecil dan perbaikannya cepat | Jangan rollback: perbaiki di komputer pengembang, push, perbarui seperti biasa |

Jalur C **menghapus semua data yang masuk setelah backup** (pembayaran, absensi, nilai). Pilih B bila masih bisa.

## A. Hanya web

Setelah `update-web.sh`, hasil build lama masih ada:

```bash
cd /var/www/bimbel-reng-kraksaan/bimbel-web
ls dist.lama/index.html && rm -rf dist && mv dist.lama dist
```

Ini hanya bisa sekali (satu versi ke belakang). Kode di server tetap versi baru, jadi build berikutnya memakai
kode baru; perbaiki penyebabnya sebelum memperbarui lagi.

`update-server.sh` **tidak** menyimpan `dist.lama` (folder `dist.lama` yang ada berasal dari pembaruan web
sebelumnya dan bisa usang). Setelah pembaruan penuh, pakai jalur B.

## B. Kode saja

**1. Cari versi sebelumnya.** Pakai catatan Anda, atau lihat riwayat pergerakan kode di server:

```bash
cd /var/www/bimbel-reng-kraksaan
git reflog --date=iso -10      # baris "pull" / "merge" = pembaruan; baris di bawahnya = versi sebelumnya
```

**2. Periksa apakah pembaruan itu membawa migration** (ganti `LAMA` dengan hash versi sebelumnya):

```bash
git diff --name-status LAMA HEAD -- bimbel-api/database/migrations
```

- Tidak ada keluaran: lanjutkan.
- Ada migration yang hanya **menambah** tabel atau kolom opsional: biasanya versi lama tetap jalan; lanjutkan, lalu uji.
- Ada migration yang **menghapus, mengganti nama, atau mewajibkan** kolom: versi lama kemungkinan error. Pakai jalur C.

**3. Kembalikan kode:**

```bash
cd bimbel-api && php artisan down
cd .. && git reset --keep LAMA
cd bimbel-api
composer install --no-dev --optimize-autoloader --no-interaction
php artisan config:clear && php artisan route:clear
php artisan config:cache && php artisan route:cache
chgrp -R www-data storage bootstrap/cache 2>/dev/null; chmod -R ug+rwX storage bootstrap/cache 2>/dev/null
cd ../bimbel-web && npm ci && npm run build
sudo systemctl reload php8.5-fpm
cd ../bimbel-api && php artisan up
```

`git reset --keep` berhenti tanpa mengubah apa pun bila ada perubahan lokal yang akan tertimpa.

Lanjutkan ke [Pemeriksaan](#pemeriksaan).

## C. Kode dan database

Urutannya penting: **kode lama dulu, baru pulihkan database.** Pemulihan menjalankan migration milik kode yang
sedang terpasang, jadi memulihkan pada kode baru akan menerapkan lagi perubahan yang ingin dibatalkan.

**1. Hentikan akses** agar tidak ada data baru yang masuk:

```bash
cd /var/www/bimbel-reng-kraksaan/bimbel-api && php artisan down
```

**2. Catat transaksi yang masuk setelah pembaruan** (pembayaran terverifikasi dan tunai, absensi, nilai) dari
bukti di luar sistem atau dari database saat ini. Data ini harus diinput ulang setelah pemulihan.

**3. Kembalikan kode** seperti jalur B langkah 1 dan 3, **tanpa** baris `php artisan up`.

**4. Pulihkan backup** yang dibuat sebelum pembaruan:

```bash
cd /var/www/bimbel-reng-kraksaan/bimbel-api
php artisan backup:restore --list
php artisan backup:restore <nama-berkas.zip> --no-files   # lalu ketik PULIHKAN
```

- Nama berkas memuat tanggal dan jam (WIB). Pilih backup berjenis `MANUAL` terakhir **sebelum** pembaruan.
- `--no-files` memulihkan database saja, sehingga berkas yang diunggah setelah backup tidak terhapus.
  Hilangkan opsi itu hanya bila berkas upload ikut rusak.
- Sistem membuat backup pengaman (`PRE_RESTORE`) dari keadaan sekarang lebih dulu. Simpan: di situ ada data
  yang akan Anda input ulang. Backup itu berasal dari versi baru, jadi hanya bisa dipulihkan pada kode baru.
- Bila pemulihan database gagal, database tidak berubah. Baca pesannya; jangan lanjut ke `php artisan up`.

**5. Buka akses:** `php artisan up`

## D. Aplikasi Android

Android menolak memasang versi bernomor lebih rendah di atas yang lebih tinggi, jadi rollback berarti
**menerbitkan kode lama dengan nomor baru**. Di komputer pengembang:

1. Batalkan perubahan yang bermasalah (`git revert`).
2. Naikkan `version:` di `bimbel-android/pubspec.yaml`, misalnya `0.2.0+2` menjadi `0.2.1+3`.
3. `./scripts/publish-apk.sh --to adminserver@IP-SERVER`
4. Minta pengguna mengunduh ulang dari halaman `/unduh`. Aplikasi tidak memperbarui diri sendiri.

Rollback API juga memengaruhi APK yang sudah terpasang: bila APK baru memakai fitur API baru, coba APK itu
setelah rollback.

## Pemeriksaan

- [ ] `curl -s -o /dev/null -w '%{http_code}\n' https://api-bimbel.bolinggo.org/up` mencetak `200`
- [ ] `git log --oneline -1` menunjukkan versi yang dituju
- [ ] Login admin, tentor, orang tua, siswa
- [ ] Satu tagihan dan satu pembayaran tampil benar (jalur C: cocokkan dengan catatan transaksi)
- [ ] Absensi hari ini tampil
- [ ] `tail -n 50 bimbel-api/storage/logs/laravel.log` tidak memuat error baru
- [ ] Menu Backup & Pemulihan terbuka dan penjadwal tercatat aktif

## Sesudahnya

- **Jangan menjalankan `update-server.sh` atau `update-web.sh`** sebelum perbaikan di-push. Skrip akan menarik
  lagi versi yang bermasalah.
- Perbaiki di komputer pengembang sebagai commit baru (perbaikan atau `git revert`), jangan menghapus riwayat.
  Setelah di-push, perbarui server seperti biasa.

## Jangan lakukan

- `php artisan migrate:rollback`, `migrate:fresh`, `migrate:reset`, atau `db:wipe` di server. Bisa menghapus data.
- `git reset --hard` atau `git push --force`.
- Menghapus folder di `/srv/data/bimbel-reng-kraksaan`.

## Latihan

Lakukan sekali di luar jam pakai, sebelum aplikasi dipakai luas:

1. Jalur B ke versi satu commit sebelumnya (yang tidak membawa migration), periksa, lalu kembali dengan
   `./scripts/update-server.sh`.
2. Jalur C dengan backup yang baru saja dibuat, **hanya selama server belum memuat data nyata** atau pada mesin uji.
3. Catat tanggal, lama pengerjaan, dan langkah yang tidak sesuai.
