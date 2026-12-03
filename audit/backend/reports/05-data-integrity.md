# Database Report 05 — Data Integrity

Tanggal: 2026-12-03 · Jenis: **RUNTIME read-only** (`SELECT` saja) pada `bimbel_kraksaan_db` (dev, data dummy) + uji kontrol di `bimbel_test`
(transaksi yang di-rollback). Tidak ada perubahan skema atau data di database dev.

## Hasil
- Status DB-A03: **PASS dengan batasan besar** — 75 pemeriksaan, **0 baris bermasalah**, tetapi data dev hanya ±1 baris per tabel
  (user 5, siswa/orang tua/tentor/kelas/jadwal/ujian masing-masing 1, tagihan/pembayaran/payroll/absensi 0). Angka 0 ini
  **tidak membuktikan** integritas data nyata. Yang bernilai adalah query-nya.
- Query tersimpan di `05-data-integrity-queries.sql` (satu `SELECT`, baca-saja, hanya mengembalikan hitungan). **Jalankan ulang pada salinan
  data sungguhan** (hasil restore backup di database uji, lihat DB-A06) sebelum menyimpulkan.
- Validitas query dibuktikan: pada `bimbel_test` saya menyisipkan data bermasalah dalam transaksi lalu rollback. Terdeteksi: orphan
  notifikasi (1), user siswa tanpa profil (2), email ganda beda huruf (1). Setelah rollback tidak ada sisa.

## Orphan (40 pemeriksaan, 0 orphan)
Orphan di kolom ber-FK mustahil (108 FK ditegakkan database). Yang diperiksa adalah **43 kolom `*_id` bertipe uuid tanpa FK**:
- 30 kolom pelaku (`created_by`, `reviewed_by`, `approved_by`, `actor_id`, dst.) → `master.users`. Tanpa FK itu **sengaja** (jejak audit tetap
  ada), dan tidak ada orphan.
- `attendance_corrections.student_attendance_id`, `correction_id` (4 tabel keuangan), `students.education_level_id`: 0 orphan.
- Polimorfik: `session_activities.activityable_id` (material/exam), `notifications.notifiable_id`, `personal_access_tokens.tokenable_id`: 0 orphan.
- Sengaja tidak diperiksa: `logs.finance_audit_logs.entity_id` (polimorfik, append-only), `class_subjects.package_subject_id` (lihat DB-007).

## Konsistensi logis (22 pemeriksaan, 0 masalah)
Profil ↔ peran akun, siswa↔orang tua, siswa↔kelas, jadwal↔sesi, sesi COMPLETED↔absensi, absensi siswa↔keanggotaan kelas,
tagihan (remaining = total − paid; total = subtotal − diskon; subtotal = jumlah item; paid = alokasi pembayaran CONFIRMED),
pembayaran (total = jumlah rincian), payroll (total = jumlah rincian), hasil ujian selesai punya waktu kumpul.

## Duplikat (13 pemeriksaan, 0 duplikat) dan perlindungan di database
Tidak ada duplikat, **tetapi tidak semuanya dijaga constraint unik**:
| Kunci bisnis | Dijaga di DB? |
|---|---|
| email user, NIS, nomor tagihan/pembayaran/payroll, slug artikel | Ya (UNIQUE) |
| tagihan per siswa+kelas+periode (bukan batal), payroll per periode | Ya (UNIQUE parsial) |
| absensi siswa (sesi, siswa), absensi tentor (sesi, tentor), sesi (jadwal, pertemuan), hasil ujian per siswa+ujian | Ya |
| `class_students` (kelas, siswa), `parent_students`, `schedule_students`, `tentor_subjects` (tentor, mapel) | **Tidak** — hanya PK `id` (DB-006) |
| `user_id` pada `students`, `tentors`, `parents` | **Tidak** — satu akun bisa punya beberapa profil (DB-006) |

## Hapus berantai (DB-A02): 42 FK `ON DELETE CASCADE`
Saya hitung penutupan hapus-berantai per tabel induk dari katalog, termasuk FK `RESTRICT`/`NO ACTION` dari luar yang menahan.
Induk yang **tidak ditahan oleh FK mana pun** (hanya penjaga aplikasi):
| Induk | Ikut terhapus | Penjaga aplikasi (diverifikasi static) |
|---|---|---|
| `exam.exams` | kelas ujian, **hasil & jawaban siswa**, soal | `ExamService::delete`: ditolak bila ada hasil atau dipakai aktivitas sesi |
| `finance.payrolls` | rincian, **transfer & konfirmasi honor** | `PayrollService::delete`: hanya status DRAFT, dengan jejak audit |
| `academic.curriculums` | materi | `CurriculumController::destroy`: ditolak bila masih punya materi |
| `master.parents` | tautan anak, pengajuan pendaftaran | `SafeDelete`; tautan anak ikut hilang tanpa peringatan |
| `exam.questions`, `exam.exam_results`, website (`activities`, `articles`, `article_categories`) | anak langsung | tidak berbahaya / aturan aplikasi |
Induk yang **ditahan** (hapus gagal bila ada riwayat): `classes` (jadwal, tagihan), `schedule_sessions` & `schedules`
(koreksi absensi, payroll), `students` (absensi, ujian, tagihan, pembayaran, refund), `tentors` (jadwal, absensi, payroll),
`subjects`, `invoices` (pembayaran, kredit, refund), `payments` (reversal), `users` (profil beranggota riwayat, `activity_logs`, artikel).
Kesimpulan: tidak ditemukan jalur hapus yang menghilangkan data keuangan/absensi/nilai tanpa penjaga; tiga induk di atas bergantung pada
penjaga aplikasi (bukan database). Endpoint `DELETE` untuk invoice/pembayaran tidak ada.

## Temuan
DB-003 (ditutup setelah tinjauan), DB-006 (LOW), DB-007 (LOW), DB-008 (INFO). Lihat BACKEND_FINDINGS.md.

## NOT TESTED
- Integritas pada data berukuran realistis atau data produksi (butuh salinan hasil restore, DB-A06).
- Pelanggaran integritas yang butuh data historis (mis. tagihan yang diubah manual lewat SQL).
- Konsistensi isi kolom JSON (`snapshot`, `manifest`) dengan sumbernya.
