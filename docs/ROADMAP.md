# Roadmap — Bimbel Reng Kraksaan

Disusun 3 Desember 2026 dari riwayat git (43 commit, 17 Juni 2026 – 30 Oktober 2026), `docs/REMEDIATION-*.md`,
`docs/DEPLOY.md`, `docs/SERVER-SETUP.md`, dan README Android.

**Cara membaca:** bagian 1–2 adalah fakta dari riwayat dan dokumen. Bagian 3–4 adalah **usulan** yang perlu
dikonfirmasi pemilik. Status "terpasang di server" tidak bisa disimpulkan dari repo; lihat bagian 3.

## 1. Tahapan yang sudah selesai (berurutan)

Urutan kerja mengikuti ketergantungan data: Exam → Keuangan → Rapor → Portal Orang Tua → Portal Siswa → perapian.

| # | Tahap | Commit utama | Tanggal |
|---|---|---|---|
| 1 | Fondasi: dashboard awal, form orang tua, halaman jadwal | `9d047e2`, `aaa7d0b`, `8b53138` | Jun–Jul 2026 |
| 2 | Absensi, Session Activities, Portal Tentor | `b6987ed` | 26 Okt |
| 3 | Exam online (dikerjakan siswa) dan Keuangan (tagihan, pembayaran, honor, pengeluaran) | `55a900e` | 27 Okt |
| 4 | Rapor perkembangan siswa (bulanan, semester, terbit membekukan nilai; diubah di tahap 15) | `499ddd1` | 27 Okt |
| 5 | Portal Orang Tua, kotak pengajuan admin (pindah jadwal, pendaftaran anak) | `54ea92a` | 27 Okt |
| 6 | Portal Siswa (pembelajaran, materi) dan Portal Tentor lengkap | `10d3a06`, `99f20d2` | 27 Okt |
| 7 | Manajemen akun (Users), perbaikan bug modul admin lama, dashboard admin, materi privat | `f7306c1`, `fb12b86`, `ad86917` | 27 Okt |
| 8 | Landing page publik, perbaikan tampilan (mode gelap, header), hasil uji coba browser | `1d48e60`, `b51358d`, `f8526d3` | 27 Okt |
| 9 | Migration lengkap untuk server baru, seeder data acuan | `9473fd0` | 27 Okt |
| 10 | Aplikasi Android (semua portal, admin versi ringan) | `2e2c381` | 28 Okt |
| 11 | Backup & pemulihan, menu akun | `965cd9d` | 29 Okt |
| 12 | Remediasi audit keamanan & database T1–T12 (134 test PostgreSQL lulus) | `5175d1a` … `6f582ba` | 29 Okt |
| 13 | Branding Android, panduan server lokal + Cloudflare Tunnel, kunci rilis, APK per prosesor | `562c594`, `5b2f939`, `651b8fc` | 29–30 Okt |
| 14 | Koreksi absensi diajukan tentor, disetujui admin (web & Android) | `975b6e6` | 30 Okt |
| 15 | Rapor terbit per semester, rekap pembelajaran bulanan, template tumbuh kembang menggantikan AI | cabang `rapor/semester` | 5 Des |

Fitur yang tercakup di tahap-tahap itu (dari memori sesi dan kode): absensi tentor via GPS dengan permintaan pindah
lokasi, mesin aturan tarif (billing dan payroll terpisah), pagination semua tabel, persetujuan pendaftaran anak
membuat akun siswa otomatis, dan notifikasi dalam aplikasi.

Status remediasi akhir: **CONDITIONALLY READY**. Semua temuan HIGH dan MEDIUM ditutup; DB-01 diterima sementara.

## 2. Keterbatasan yang sudah diketahui (bukan bug, sudah diputuskan)

- **Operator tunggal:** admin dan super admin satu orang. Kontrol keuangan bersifat mendeteksi, bukan mencegah
  (risiko residual diterima pemilik). Mode `separated` sudah dibuat dan diuji tetapi tidak aktif.
- **Android admin versi ringan secara sengaja.** Tidak ada: data master, jadwal, ujian, rapor, honor,
  pengeluaran, users, CMS, atau aturan tarif.
- **Belum ada di Android untuk peran lain:** menambah/mengurutkan aktivitas sesi, catatan perkembangan rapor
  tentor, pendaftaran anak baru, edit profil orang tua. Memakai versi web.
- **Notifikasi hanya dalam aplikasi**, tanpa push/FCM dan tanpa WhatsApp (diputuskan tidak perlu).
- **DB-01:** satu akun database pemilik semua schema, karena restore backup membutuhkannya.
- **DB-08:** `search_path` di `config/database.php` sebelumnya salah tulis; diperbaiki di T12 tanpa mengubah perilaku.

## 3. Yang belum dilakukan — syarat rilis (sumber: `REMEDIATION-REPORT.md` §7)

Ini daftar yang dokumen sendiri sebut sebagai syarat sebelum data produksi. Status pelaksanaannya **tidak tercatat
di repo**, jadi tiap butir perlu dicek oleh pemilik.

| Prioritas | Pekerjaan | Rujukan |
|---|---|---|
| 1 | Klik-uji manual di browser dan HP: reversal, payroll (persetujuan, transfer, pengecualian, konfirmasi tentor), koreksi absensi, ganti password admin, dashboard, branding. **Seluruh UI belum pernah diuji manual**, hanya teruji lewat API dan build. | Laporan §6, §7.1 |
| 2 | Pasang server lokal + Cloudflare Tunnel: IP asli di Nginx, `APP_URL` https, `CORS_ALLOWED_ORIGINS`, `APP_DEBUG=false`, cron `schedule:run`, PostgreSQL client ≥ 16.10. | `SERVER-SETUP.md`, `docs/DEPLOY.md` |
| 3 | Salin backup ke penyimpanan di luar laptop pengembangan (saat ini satu-satunya disk). Naikkan retensi backup dari 1 menjadi minimal 7. | Laporan §7.5, §8 |
| 4 | Simpan cadangan keystore Android (`.jks` + password). Bila hilang, pengguna harus uninstall untuk memperbarui. Bagikan APK `arm64-v8a`. | `docs/DEPLOY.md` §6 |
| 5 | Uji APK di HP sungguhan (GPS absensi, unggah bukti, buka berkas). | Laporan §6 |
| 6 | Minta psikolog atau guru BK memeriksa template tumbuh kembang (`docs/PANDUAN-TUMBUH-KEMBANG.md`) sebelum rapor semester pertama terbit. | `docs/PANDUAN-TUMBUH-KEMBANG.md` |
| 7 | Audit independen sebelum data sensitif dipakai (kode ditulis dan diaudit oleh asisten AI yang sama). | Laporan §8 |

## 4. Usulan tahap berikutnya (perlu keputusan pemilik)

Bukan komitmen. Setiap butir berasal dari celah yang terlihat di dokumen atau kode.

**A. Stabilisasi (setelah syarat rilis)**
1. Perbaiki temuan dari klik-uji manual.
2. Perluas test web (baru utilitas dan interceptor) dan test Flutter untuk alur kritis (kumpulkan ujian, bayar).
3. Setel pemantauan dasar: log error, pengecekan backup sukses, peringatan disk.

**B. Dokumentasi**
1. Perbarui `docs/DEPLOY.md` (menyebut Laravel 11, `composer.json` meminta `^13.30`).
2. Ganti README bawaan template di `bimbel-api` dan `bimbel-web` dengan rujukan singkat ke `CLAUDE.md` dan `docs/DEPLOY.md`.
3. Catat status lingkungan nyata (sudah di server atau belum, versi APK yang beredar) di satu tempat.

**C. Pengurangan risiko**
1. DB-01: pisahkan akun database aplikasi dan akun pemulihan (perlu perubahan kode restore).
2. Bila kelak ada orang kedua: aktifkan `FINANCE_APPROVAL_MODE=separated`.
3. Pertimbangkan push notification bila notifikasi dalam aplikasi terbukti terlewat oleh orang tua.

**D. Fitur Android yang tertunda** (hanya bila diminta; admin berat sengaja tetap di web)
1. Kelola aktivitas sesi, catatan rapor tentor, pendaftaran anak, edit profil orang tua.

## 5. Pertanyaan untuk pemilik

1. Apakah server lokal + Cloudflare Tunnel sudah berjalan dan dipakai? Bila ya, bagian 3 nomor 2–4 sebagian besar sudah selesai.
2. Apakah APK sudah dibagikan ke pengguna? Bila ya, versi berapa?
3. Apakah ada permintaan fitur baru dari lembaga sejak 30 Oktober? Commit terakhir bertanggal 30 Oktober.
