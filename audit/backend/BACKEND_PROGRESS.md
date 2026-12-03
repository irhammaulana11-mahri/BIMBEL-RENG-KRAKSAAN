# Backend & Database Audit Progress

Tanggal mulai: 2026-12-03
Agent: Claude
Status keseluruhan: **IN PROGRESS** — fase 1 (inventaris, read-only) selesai
Branch/commit yang diaudit: `main` @ `fadf27d`
Database environment: DEVELOPMENT lokal (`bimbel_kraksaan_db`, PostgreSQL 18.6, data dummy). Tidak ada akses production.

| ID | Area | Status | Bukti/laporan | Catatan |
|---|---|---|---|---|
| BE-A01 | Inventarisasi Laravel | PASS (inventaris) | reports/01 | Mutu per modul belum dinilai |
| BE-A02 | Routes dan API | IN PROGRESS | reports/02 | 341 route diinventarisasi; uji negatif NOT TESTED |
| BE-A03 | Authentication | PASS (yang diuji) | reports/03 | Throttle ada di controller; catatan BE-005/006/007 |
| BE-A04 | Authorization/IDOR | PASS (cakupan terbatas) | reports/03 | Matriks route, IDOR 3 portal, rapor, koreksi absensi, antar-kelas; sisa NOT TESTED di reports/03 |
| BE-A05 | Validation/transactions/errors | PASS dengan temuan LOW/INFO | reports/02 | BE-009 s.d. BE-013 CLOSED; BE-014/015 terbuka |
| DB-A01 | Schema dan tabel | PASS (inventaris) | reports/04 | 75 tabel, 7 schema |
| DB-A02 | PK/FK/constraints | PASS (inventaris + tinjauan CASCADE) | reports/04, 05 | 42 CASCADE ditinjau (DB-003 CLOSED); celah unik DB-006 |
| DB-A03 | Relasi dan integritas data | PASS (terbatas: data dev ±1 baris/tabel) | reports/05, 05-data-integrity-queries.sql | 75 pemeriksaan, 0 masalah; ulangi di salinan data nyata |
| DB-A04 | Migration/seeder | IN PROGRESS | reports/04 | Migrate pada DB kosong terbukti jalan; suite hijau setelah BE-001 (RETEST) |
| DB-A05 | Index/query performance | IN PROGRESS | | Indeks FK diukur dengan data dummy (`reports/06`, DB-001); N+1, join, dan query berat belum |
| BE-A06 | Security/dependencies | WARNING | reports/07 | BE-016 CLOSED, BE-017 (npm dev) terbuka; pub belum diaudit |
| DB-A06 | Backup/restore | PASS; DB-009 CLOSED, BE-008 CLOSED | reports/08 | Restore 16→18, bolak-balik dengan hash, uji negatif; perbaikan e835375, f05bfbe |

## Ringkasan sesi terakhir (2026-12-03, fase 1)
Dilakukan read-only: `artisan about`, `route:list --json`, query katalog PostgreSQL (`SELECT` saja), hitung berkas, hitung baris tabel inti.
Tidak membuka `.env`, tidak mencetak credential atau isi data. Satu-satunya perintah yang menulis ke database: `php artisan test`,
yang hanya bekerja di `bimbel_test` (dikosongkan oleh setup test, sesuai persetujuan).
Hasil: 8 temuan awal (1 MEDIUM, 2 LOW, 5 INFO), belum ada CRITICAL/HIGH. Ini bukan pernyataan aman: area otorisasi, integritas data,
performa, dan keamanan belum diuji.

Batasan: data dev hanya ±1 baris per tabel; audit lama (REMEDIATION-REPORT) tidak dipakai sebagai bukti PASS di sini.

## Sesi 2 (2026-12-03): perbaikan BE-001
Branch `fix/be-001-test-suite` (dari `main` @ `fadf27d`), perubahan belum di-commit.
- Test bergantung tanggal → waktu dibekukan di `tests/TestCase.php` (25 → 2 kegagalan).
- Temuan baru BE-004: `SafeDelete` memberi 500 pada PostgreSQL 18 (SQLSTATE 23001); diperbaiki di `app/Support/SafeDelete.php`.
- Retest: `php artisan test` → 139/139 lulus. BE-001 dan BE-004 berstatus RETEST saat itu.
- Tidak ada perubahan schema, migration, atau data. Hanya `bimbel_test` yang disentuh test.

## Sesi 3 (2026-12-03): BE-A03 dan BE-A04
- BE-001/BE-004 di-commit di branch `fix/be-001-test-suite` (`64824d4`).
- Ditambah `bimbel-api/tests/Feature/Audit/AuthorizationMatrixTest.php` (14 test; belum di-commit). Suite penuh: **153/153 lulus**.
- Hanya `bimbel_test` disentuh. Dua uji kontrol (melemahkan `RoleMiddleware` dan filter kepemilikan hasil ujian) membuktikan test mendeteksi
  pelanggaran; kedua perubahan sementara itu sudah dikembalikan (`git status` bersih untuk `app/`).
- Hasil: tidak ada celah akses pada cakupan yang diuji. Temuan baru hanya LOW/INFO: BE-005, BE-006, BE-007 (dari tinjauan statis).
- Batas: lihat bagian NOT TESTED di reports/03 (rapor, koreksi absensi, kepemilikan lintas-kelas, mass assignment, server sungguhan).

## Penutupan (2026-12-03)
BE-001 dan BE-004 **CLOSED** atas persetujuan pemilik. Perbaikan `64824d4`, test audit `59a6d78`, keduanya di branch `fix/be-001-test-suite`. Retest: 153/153 lulus. Branch belum di-merge ke `main`.

## Sesi 4 (2026-12-03): DB-A02 dan DB-A03
- Murni read-only pada `bimbel_kraksaan_db` (`SELECT`). Uji kontrol query di `bimbel_test` dalam transaksi yang di-rollback.
- Hasil: 42 CASCADE ditinjau (tidak ada jalur kehilangan data tanpa penjaga); 75 pemeriksaan orphan/logis/duplikat → 0 masalah pada data dev.
- Temuan baru: DB-006 (LOW), DB-007 (LOW), DB-008 (INFO). DB-003 ditutup.
- Batas utama: data dev hampir kosong, jadi hasil 0 tidak representatif. Query siap dijalankan di salinan data nyata.

## Sesi 5 (2026-12-03): DB-A06 uji restore
- Restore hanya ke `bimbel_test` (`current_database()` dicek sebelum tiap penulisan), folder backup/upload di scratchpad. Dev tidak disentuh (diverifikasi).
- Hasil: restore backup PostgreSQL 16 → 18 berhasil dan isinya cocok dengan dump; bolak-balik (rusak → restore) memulihkan semua tabel dan berkas;
  5 dari 6 arsip bermasalah ditolak dengan benar sebelum perubahan.
- Temuan baru: **DB-009 (MEDIUM)** backup dev tidak bisa dipulihkan di instalasi baru; **BE-008 (MEDIUM)** restore menerima berkas apa pun + Nginx mengeksekusi PHP di
  `/storage`; DB-010 (INFO).
- Batas: tanpa uji via web/HTTP, data berukuran realistis, restore ke instalasi kosong, atau produksi.

## Sesi 6 (2026-12-03): perbaikan DB-009 dan BE-008
- Dikerjakan langsung di `main` atas permintaan pemilik (dua commit terpisah agar bisa di-revert sendiri): `e835375` (DB-009), `f05bfbe` (BE-008).
- Hampir terlewat dan tertangkap saat uji: aturan "tolak berkas tersembunyi" akan menolak `.gitignore` yang ada di setiap backup nyata (semua backup jadi tak bisa dipulihkan); dikecualikan.
  Juga: test pertama saya sempat lulus kosong karena `array + array` tidak menimpa kunci; tertangkap oleh kontrol.
- Retest: 184/184 lulus (dari 153); restore ujung ke ujung dan Nginx sungguhan, rincian di reports/08. DB-009 CLOSED; BE-008 RETEST (blok Nginx belum diterapkan di server nyata).
- Koreksi catatan sebelumnya: Nginx ada di mesin ini.

## Sesi 7 (2026-12-03): BE-A05
- `audit/` di-commit (`ddb9d6a`).
- Uji ketahanan input atas seluruh route dan uji mass assignment portal di `bimbel_test`. Test belum di-commit.
- Uji sempat terhenti paksa karena memori mesin habis (bukan karena aplikasi); dijalankan ulang satu per satu dengan batas memori.
- Hasil: tidak ada temuan CRITICAL/HIGH/MEDIUM baru; BE-009 s.d. BE-014 LOW, BE-015 INFO. Daftar 5xx yang diketahui dikunci di `known_input_errors.json`.

## Sesi 8 (2026-12-03): perbaikan BE-009 s.d. BE-013
- Hasil audit BE-A05 di-commit (`c455a13`).
- Diperbaiki (`1db5969`): UUID pada parameter path, middleware query string, pemetaan error format ke 422, tiga FormRequest, dua rute mati, profil kosong.
- Retest: uji ketahanan tidak lagi menemukan 5xx; `InputHandlingTest` 7/7; suite 202/202.
- BE-009 s.d. BE-013 **CLOSED** (`1db5969`).
- Batas: perilaku web/Android terhadap 404/422 baru tidak diklik-uji; keamanan `data: null` di web diperiksa statis.

## Sesi 9 (2026-12-03): perluasan BE-A04
- `CrossScopeIdorTest` (9 test, 98 asersi; belum di-commit): rapor, koreksi absensi, antar-kelas. **Tidak ditemukan celah.** Empat uji kontrol terdeteksi.
- Dua catatan desain menunggu konfirmasi pemilik (lihat reports/03). Tidak ada perubahan kode aplikasi.

## Sesi 10 (2026-12-03): BE-014
- Diperbaiki (`bf66acc`), 10 test regresi atomisitas; suite 240/240. BE-014 **CLOSED**.

## Sesi 11 (2026-12-03): BE-A06
- `composer audit` dan `npm audit` dijalankan atas izin pemilik; hanya baca, dependensi tidak diubah.
- BE-016 (MEDIUM, tambalan sempit tersedia), BE-017 (LOW). Rahasia tidak ditemukan di repo maupun riwayat.

## Langkah berikutnya (menunggu persetujuan)
1. ~~Tambalan Composer di server~~ diterapkan; BE-016 CLOSED (2026-12-03).
2. `npm audit fix` (BE-017).
3. ~~DB-006~~ CLOSED bersama DB-007: kedua migration berstatus `Ran` di server (2026-12-03).
4. Retest Android; DB-A05; isi keputusan siap produksi di `integration/`.
5. ~~Blok Nginx `/storage/` di server~~ diterapkan; BE-008 CLOSED (2026-12-03).
