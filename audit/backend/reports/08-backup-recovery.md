# Database Report 08 — Backup & Recovery

Tanggal: 2026-12-03 · Jenis: **RUNTIME** pada database uji. Restore **hanya** ke `bimbel_test` (dipastikan lewat `current_database()` sebelum tiap
penulisan), dengan folder backup dan upload di scratchpad lewat `BACKUP_PATH`/`UPLOAD_*_PATH`. Database dev `bimbel_kraksaan_db`, folder
`storage/` asli, dan satu-satunya backup dev tidak disentuh (diverifikasi setelah uji: 1 backup, 50 migration, 1 berkas).
Satu-satunya perubahan di `bimbel_test`: 4 catatan migration lama ditambahkan secara manual (lihat DB-009); lingkungan test sudah diverifikasi pulih
(suite 153/153).

## Hasil
- Status DB-A06: **PASS dengan 2 temuan** (DB-009 MEDIUM, BE-008 MEDIUM) dan batas jelas di bagian NOT TESTED.

## Skenario dan hasil
| # | Skenario | Hasil | Bukti |
|---|---|---|---|
| A | Restore backup dev (29 Okt, dibuat di **PostgreSQL 16.15**) ke `bimbel_test` (**PostgreSQL 18.6**) | **PASS** setelah solusi DB-009 | 6 pemeriksaan ✓; 1 detik; 4 berkas privat + 26 publik sesuai manifest; backup pengaman `PRE_RESTORE` dibuat; kunci restore hilang; 1 migration sisa dijalankan otomatis |
| A | Isi hasil restore = isi dump | **PASS** | 65 tabel dibandingkan dengan jumlah baris di blok `COPY` dump: selisih hanya `logs.activity_logs` +1 dan `public.notifications` +1 (log "Memulihkan backup" dan notifikasi "Data dipulihkan" milik restore itu sendiri) |
| A | Query integritas (05) pada hasil restore | **PASS** | 75 pemeriksaan, 0 masalah; data memuat 1 tagihan, 1 pembayaran, 1 payroll, 1 absensi (lebih bermakna daripada data dev sekarang) |
| B | Bolak-balik: backup → rusak → restore | **PASS** | Dirusak: 1 banner dihapus, 1 nama user diubah, 1 nominal pembayaran diubah, tabel absensi dikosongkan, 1 berkas privat dihapus, 1 berkas liar ditambah. Setelah restore: hash isi 65 tabel identik (selisih hanya log+notifikasi restore), daftar 30 berkas identik, berkas liar hilang |
| C1 | Dump dirusak 1 byte | **PASS (ditolak)** | "Checksum dump database tidak cocok dengan manifest." Tidak ada perubahan |
| C2 | Zip bukan backup | **PASS (ditolak)** | "Berkas bukan backup aplikasi ini" |
| C3 | Zip terpotong | **PASS (ditolak)** | "bukan arsip ZIP yang valid" |
| C4 | Tanpa `manifest.json` | **PASS (ditolak)** | "Berkas bukan backup aplikasi ini" |
| C5 | Zip-slip (`files/private/../../../x`) | **PASS (ditolak)** | "Arsip berisi path berkas yang tidak aman"; tidak ada berkas di luar folder upload; ditolak **sebelum** `restoreDatabase` (urutan kode: backup pengaman → ekstrak → validasi path → restore DB) |
| C6 | Entri tambahan `files/public//tmp/x` yang tidak ada di manifest | **DITERIMA** (lihat BE-008) | Berkas mendarat di dalam folder upload (`pub/tmp/…`), tidak keluar dari folder |

Klien PostgreSQL 18.6 lolos pemeriksaan versi (`\restrict`). Restore tanpa konfirmasi `PULIHKAN` tidak dijalankan (perilaku command: tanpa jawaban tepat → dibatalkan; tidak diuji terpisah).

## Perilaku yang dikonfirmasi dari kode
- Kunci `backup:start` + berkas `restore.lock` mencegah restore ganda; kunci dihapus di `finally` (terlihat bersih setelah tiap uji gagal maupun sukses).
- Retensi hanya memangkas backup bertipe `SCHEDULED` (sesuai `retention_count`) dan `PRE_RESTORE` (5). Backup `MANUAL` dan `UPLOADED` **tidak** dipangkas.
  (Catatan: kalimat "setiap backup baru menghapus yang sebelumnya" di `REMEDIATION-REPORT.md` §8 hanya benar untuk backup terjadwal.)
- Dev: backup otomatis nonaktif (`enabled=false`), backup terakhir bertanggal 29 Okt (±35 hari). Wajar untuk dev; di produksi harus diaktifkan (DB-010).

## NOT TESTED
- Restore lewat antarmuka web/HTTP (`POST /admin/backups/{id}/restore`) dan perilaku `BlockDuringRestore` terhadap permintaan yang masuk saat restore.
- Backup/restore pada ukuran data realistis (uji ini ±220 KB dump, 1 detik); waktu, memori, dan `request_terminate_timeout` PHP-FPM tidak teruji.
- Ruang disk habis di tengah backup/restore; proses dihentikan paksa di tengah restore (transaksi tunggal diklaim, tidak diuji).
- Restore dari server **produksi** sungguhan dan dari PostgreSQL versi lain selain 16→18.
- Pemulihan ke instalasi yang benar-benar baru (database kosong tanpa `migrate`); uji ini memakai database yang sudah ber-schema.
- Penjadwal backup (cron) berjalan nyata.
- Penggunaan `scripts/migrate-data.sh` end-to-end antar-mesin.

## Retest setelah perbaikan (2026-12-03)
- DB-009 → **CLOSED** (`e835375`): backup dev lama dipulihkan ke instalasi bersih tanpa solusi manual.
- BE-008 → **RETEST** (`f05bfbe`): 4 skenario serangan (`shell.php`, `.htaccess`, berkas tambahan, isi diganti) ditolak lewat restore sungguhan, database tidak berubah; backup lama dan baru tetap
  bisa dipulihkan; Nginx sungguhan membuktikan blok `/storage/` (502 → 403). Sisa: terapkan blok Nginx di server nyata.
- Koreksi: pernyataan "tidak ada Nginx di mesin ini" pada versi awal laporan ini keliru.
- Suite penuh 184/184.

## Temuan
DB-009 (MEDIUM, CLOSED), BE-008 (MEDIUM, CLOSED 2026-12-03 setelah retest server), DB-010 (INFO). Lihat BACKEND_FINDINGS.md.
