# Cross-Audit Findings

Audit integrasi 2026-12-03, commit `51ee13a`, mode baca saja (kode tidak diubah). Metode dan cakupan: `API_CONTRACT_AUDIT.md`.

| ID | Area | Ringkasan | Dampak | Severity | Status |
|---|---|---|---|---|---|
| INT-001 | Siswa (web ↔ API) | Siswa tanpa orang tua membuat daftar, detail, dan ubah siswa error 500 | Halaman Data Siswa tidak bisa dipakai | HIGH | CLOSED |
| INT-002 | Kurikulum | Jenjang kosong lolos validasi tetapi ditolak database (500) | Pesan error mentah, data tidak tersimpan | LOW | CLOSED |
| INT-003 | Mata pelajaran | Web mengirim `is_active=1`, server membaca `status` | Jenjang nonaktif ikut tampil di pilihan | LOW | CLOSED |
| INT-004 | Lead | Mengosongkan tanggal filter mengirim `date=daily` | Daftar lead gagal dimuat (422) | LOW | CLOSED |
| INT-005 | Jadwal (web) | Kode mati yang menunjuk route yang tidak ada | Menyesatkan saat perawatan | INFO | CLOSED |

## Detail

### INT-001 — Siswa tanpa orang tua merusak halaman Data Siswa
- Severity: HIGH · Status: CLOSED · Jenis: AUTOMATED (test sementara di `bimbel_test`)
- Alur: Admin menghapus orang tua, lalu membuka Data Siswa.
- Bukti backend: `app/Http/Resources/Admin/StudentResource.php:14-15`: `$parent = $this->parents->first(); $user = $parent->user;` (baris lain sudah memakai `?->`).
- Reproduksi: `DELETE /api/admin/parents/{id}` → 200, lalu `GET /api/admin/students` → **500** `Attempt to read property "user" on null`;
  `GET` dan `PUT /api/admin/students/{id}` siswa tersebut juga 500. Ringkasan (`/overview`) tetap 200.
- Dampak: **satu** siswa tanpa orang tua cukup untuk menggagalkan seluruh daftar. Pemicunya fitur aplikasi sendiri (hapus orang tua, lihat DB-008).
  `PUT admin/students` tidak menerima `parent_id`, jadi tidak bisa diperbaiki lewat form ubah siswa.
- Cek di server: `select count(*) from master.students s where not exists (select 1 from master.parent_students p where p.student_id = s.id);`
- Rekomendasi: `$parent?->user`; tambah test; putuskan apakah hapus orang tua yang masih punya siswa tanpa wali lain perlu ditolak.
- Perbaikan 2026-12-03: `$parent?->user`. Retest: `IntegrationFindingsTest` (sebelumnya 500; kini daftar, detail, ubah 200), suite lulus. RETEST: perbarui server.
- Keputusan pemilik 2026-12-03: hapus orang tua ditolak bila ada anak yang akan tertinggal tanpa orang tua (`ParentDeletionService`).
  "Ganti orang tua" di form ubah siswa tidak dibuat; siswa yang sudah terlanjur tanpa orang tua hanya bisa ditautkan lewat database.
- Retest server 2026-12-03 (pemilik, setelah server diperbarui): halaman Data Siswa tampil tanpa error; hapus orang tua yang akan meninggalkan anak ditolak. Keberadaan siswa tanpa orang tua di data server tidak dihitung; kasus itu dibuktikan `IntegrationFindingsTest`. **CLOSED**.

### INT-002 — Kurikulum tanpa jenjang menghasilkan 500
- Severity: LOW · Status: CLOSED · Jenis: AUTOMATED
- Bukti: `CurriculumRequest` menyatakan `education_level_id` `nullable`, kolomnya `NOT NULL` → `POST /api/admin/curriculums` tanpa jenjang = 500 (`SQLSTATE 23502`).
- Frontend: `CurriculumFormView` mengisi jenjang dari mata pelajaran, jadi hanya terjadi bila mapelnya tidak punya jenjang.
- Rekomendasi: jadikan `required`, atau isi otomatis dari mapel di Service.
- Perbaikan 2026-12-03: `required` dengan pesan yang menjelaskan. Retest: `IntegrationFindingsTest` (422, bukan 500).

### INT-003 — Filter jenjang aktif diabaikan
- Severity: LOW · Status: CLOSED · Jenis: AUTOMATED
- Frontend: `services/admin/subjectService.js` `getEducationLevels` → `?is_active=1` (dipakai `SubjectPage`).
- Backend: `EducationLevelController@index` hanya membaca `status`. Retest: jenjang nonaktif ikut dikembalikan.
- Rekomendasi: kirim `status=1` dari web.
- Perbaikan 2026-12-03: `status=1` di `subjectService` dan `SubjectModal` (tempat kedua); mapel berjenjang nonaktif tetap menampilkan jenjangnya saat diubah.
  Retest: `IntegrationFindingsTest` dan `queries.test.js`. Tampilan modal belum diklik-uji.

### INT-004 — Filter tanggal lead yang dikosongkan memicu 422
- Severity: LOW · Status: CLOSED · Jenis: STATIC (belum diklik-uji)
- Frontend: `services/admin/leadService.js`: `date: params.date || "daily"`. Setelah mode harian/bulanan dipakai lalu tanggalnya dikosongkan, terkirim `period=daily&date=daily`.
- Backend: `LeadController@index` menolak format tanggal itu dengan 422.
- Rekomendasi: kirim string kosong bila tanggal tidak diisi.
- Perbaikan 2026-12-03: `date` kosong tetap kosong. Retest: `queries.test.js` (sebelumnya gagal). Belum diklik-uji.

### INT-005 — Kode mati di modul jadwal web
- Severity: INFO · Status: CLOSED · Jenis: STATIC
- `updateSchedule` (`PUT /admin/schedules/{id}`), `syncScheduleStudents` (`PUT .../students`), `getScheduleAvailability` (`GET /admin/schedules/availability`,
  tertangkap route `{schedule}`) tidak dipanggil. `components/admin/academic/schedule/ScheduleModal.jsx` tidak diimpor di mana pun.
- Rekomendasi: hapus.
- Perbaikan 2026-12-03: tiga fungsi di `scheduleService.js` dihapus, beserta `ScheduleModal.jsx` dan empat komponen yang hanya dipakainya (`ScheduleSuccessScreen`, `steps/LocationStep`, `SubjectStep`, `TentorStep`). Retest: tidak ada rujukan tersisa; lint 0 error, 28 test, build berhasil. **CLOSED**.
