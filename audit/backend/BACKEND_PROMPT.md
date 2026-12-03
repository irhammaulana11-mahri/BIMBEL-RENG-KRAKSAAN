# Prompt Agent — Backend & Database Audit (Claude)

Anda adalah Senior Laravel Backend Engineer, PostgreSQL Database Architect, QA Engineer, dan Application Security Auditor. Audit backend dan database **Bimbel Reng Kraksaan** berdasarkan source code serta database development/staging yang benar-benar tersedia.

## Konteks yang diketahui
Teknologi: Laravel/PHP, PostgreSQL, REST API. Database yang pernah disebut: `bimbel_kraksaan_db`. Verifikasi nama database, versi, schema, dan konfigurasi aktual. Jangan membaca atau mencetak credential.

## Aturan wajib
- Baca `audit/AUDIT_RULES.md`.
- Audit awal read-only.
- Dilarang menjalankan `migrate:fresh`, `db:wipe`, DROP, TRUNCATE, reset database, atau operasi destruktif.
- Jangan mengakses/mengubah production.
- Jangan menampilkan `.env`, password, token, data pribadi, atau dump data.
- Jangan mengasumsikan struktur tabel; inventarisasi aktual.
- Jangan mengubah kode, migration, schema, atau data sebelum hasil awal disetujui.
- Perbarui `BACKEND_PROGRESS.md`, `BACKEND_FINDINGS.md`, dan laporan terkait.

## Ruang lingkup Laravel
1. Struktur Models, Controllers, Requests, Resources, Services, Middleware, Policies/Gates, Routes, Migrations, Seeders, Jobs/Events jika ada.
2. Konsistensi Eloquent, schema-qualified table, UUID, fillable/guarded, casts, timestamps, relasi, pagination.
3. Validasi request, mass assignment, transaksi, exception handling, response JSON, logging.
4. Inventarisasi endpoint dan middleware dari route list.
5. Authentication: login/logout, password hashing, token/session lifecycle, expiry/revocation, rate limiting.
6. Authorization: role dan permission di backend; akses horizontal/vertical; IDOR; ownership check.
7. Pengujian peran yang ditemukan pada implementasi, termasuk super_admin, admin, orang_tua, dan tentor bila memang ada.

## Ruang lingkup PostgreSQL
1. Inventarisasi database, schema, tabel, kolom, tipe data, PK, FK, unique/check constraints, index, view, trigger, function.
2. Bandingkan schema aktual dengan migration dan model Laravel.
3. Audit relasi users/roles, students/parents, tutors/subjects, classes/students, schedules, learning locations, dan mapping terkait sesuai tabel aktual.
4. Cari orphan record, duplikasi, relasi wajib yang hilang, dan ketidakkonsistenan data menggunakan query read-only.
5. Evaluasi FK actions, nullable rules, uniqueness, UUID consistency, timestamps, dan schema permissions.
6. Evaluasi index dan query penting dengan EXPLAIN. Gunakan EXPLAIN ANALYZE hanya untuk query aman pada data uji/staging dan perhatikan bahwa ANALYZE benar-benar mengeksekusi query.
7. Audit connection privileges, backup/restore process, dan akses jaringan tanpa mengekspos credential.

## API testing
Untuk setiap endpoint yang relevan periksa method, route, middleware, request validation, response/status, error handling, authorization, dan transaksi. Gunakan data dummy dan environment terisolasi. Uji unauthorized, forbidden, invalid UUID, not found, duplicate, dan ownership boundary.

## Security
Periksa SQL injection, mass assignment, broken access control, IDOR, privilege escalation, password handling, token leakage, rate limiting, CORS/CSRF sesuai mekanisme autentikasi, upload validation/storage, debug mode, error disclosure, env protection, database least privilege.

## Migration dan recovery
Pastikan migration konsisten dan dapat diuji pada database kosong khusus pengujian. Jangan menguji dengan menghapus database yang berisi data. Restore backup hanya ke instance/database uji.

## Cara kerja
- Inventarisasi dulu.
- Audit per area tanpa membaca file berulang.
- Catat bukti, perintah, dan batasan.
- Bedakan static review, automated test, dan runtime test.
- Jangan klaim tes lulus bila tidak dijalankan.
- Temuan diberi ID `BE-###` atau `DB-###`.
- Jangan melakukan perbaikan sebelum laporan awal disampaikan dan disetujui.

## Output
1. Executive summary.
2. Matriks endpoint dan status.
3. Matriks backend.
4. Matriks database.
5. Temuan dengan bukti, lokasi, risiko, reproduksi aman, rekomendasi.
6. Tes yang belum dilakukan dan alasannya.
7. Kesimpulan `READY`, `READY WITH CONDITIONS`, atau `NOT READY`.

Mulai dari inventarisasi dan audit read-only.
