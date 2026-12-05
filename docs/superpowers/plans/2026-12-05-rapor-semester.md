# Rekap Bulanan dan Rapor Semester: Rencana Kerja

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rapor hanya terbit per semester, bulanan menjadi rekap langsung, dan rekomendasi AI diganti template tumbuh kembang.

**Architecture:** Tabel `academic.progress_reports` diberi `period_type` (`MONTH`/`SEMESTER`). Perhitungan dipindah ke `ReportCalculator` yang menerima rentang tanggal, dipakai rekap bulanan dan rapor semester. Baris `MONTH` yang sudah terbit menjadi arsip hanya-baca.

**Tech Stack:** Laravel + PostgreSQL, React + Vite + vitest, Flutter.

**Spec:** [docs/superpowers/specs/2026-12-05-rapor-semester-design.md](../specs/2026-12-05-rapor-semester-design.md)

## Global Constraints

- Bahasa Indonesia untuk komentar, pesan, dan teks.
- Cabang kerja `rapor/semester` dari `main`. **Commit hanya bila pemilik meminta, tanpa baris atribusi Claude.** Tiap tahap ditutup dengan laporan, bukan commit otomatis.
- Test API hanya di `bimbel_test`. Jangan menyentuh database pengembangan.
- Migrasi tidak boleh menghapus baris.
- Semester Ganjil Juli–Desember; Genap Januari–Juni. `academic_year` = tahun awal tahun ajaran.
- Catatan tentor terlihat orang tua langsung di rekap bulanan.
- Setiap file web yang diubah di-`touch`, lalu pastikan server Vite pemilik (port 5173) tidak menyajikan modul kosong. Jangan mematikan server pemilik (5173, 8001).

## Review Focus

1. Siswa dan kelas tanpa jenjang, atau SD tanpa tingkat → template `null`, rekomendasi tetap bisa ditulis manual (Tugas 4).
2. Januari–Juni milik tahun ajaran sebelumnya: kunci catatan tentor harus mengenai semester yang benar (Tugas 3).
3. Siswa pindah kelas di tengah semester → tiap rapor kelas hanya menghitung data kelas itu (Tugas 3).
4. Semester yang belum mulai ditolak; semester berjalan boleh terbit (Tugas 3).
5. Rapor bulanan lama tidak ikut daftar semester, tidak bisa ditarik, dan tetap terbaca sebagai arsip (Tugas 3).

---

## Tahap 1: API

Perintah test: `cd bimbel-api && php artisan test --filter=NamaTest`; akhir tahap `composer test` (semua lolos). `./vendor/bin/pint` hanya pada file baru.

### Tugas 1: Penanda periode dan hitungan semester

**Files:**
- Create: `database/migrations/2026_12_05_000000_add_period_type_to_progress_reports.php`
- Modify: `app/Models/Academic/ProgressReport.php`, `app/Services/Academic/ProgressReportService.php`
- Test: `tests/Feature/Academic/SemesterPeriodTest.php`

**Interfaces (Produces):**
- Kolom `period_type VARCHAR(10) NOT NULL DEFAULT 'MONTH'`, `term VARCHAR(10) NULL`; `period_month` menjadi nullable.
- CHECK: `MONTH` ⇒ `period_month` terisi dan `term` kosong; `SEMESTER` ⇒ `period_month` kosong dan `term` ∈ GANJIL/GENAP.
- `uq_progress_reports_student_class_period` diganti dua indeks unik parsial: `(student_id, class_id, period_year, period_month) WHERE period_type='MONTH'` dan `(student_id, class_id, period_year, term) WHERE period_type='SEMESTER'`. `ON CONFLICT` di `lockOrCreate` harus menyebut predikat yang sama.
- `ProgressReport` scope `monthly()` dan `semester(int $academicYear, string $term)`.
- `ProgressReportService::termOf(int $year, int $month): array` → `[academicYear, term]`; `termRange(int $academicYear, string $term): array` → `[Carbon $from, Carbon $to]`.

- [ ] Test `test_bulan_dipetakan_ke_semester_yang_benar`: `termOf(2026,7)=[2026,'GANJIL']`, `termOf(2026,12)=[2026,'GANJIL']`, `termOf(2027,1)=[2026,'GENAP']`, `termOf(2027,6)=[2026,'GENAP']`; `termRange(2026,'GENAP')` = 2027-01-01 s.d. 2027-06-30.
- [ ] Test `test_baris_bulanan_dan_semester_punya_keunikan_masing_masing`: satu siswa-kelas boleh punya baris MONTH dan SEMESTER; baris SEMESTER kedua untuk term sama melempar `QueryException`.
- [ ] Jalankan, pastikan gagal; tulis migrasi, scope, helper; jalankan sampai lolos.

### Tugas 2: Kalkulator dan rekap bulanan

**Files:**
- Create: `app/Services/Academic/ReportCalculator.php`, `app/Services/Academic/MonthlyRecapService.php`, `tests/Feature/Academic/MonthlyRecapTest.php`
- Modify: `ProgressReportService.php`, `ProgressReportController.php`, `ProgressReportRequest.php`, `ParentProgressReportController.php`, `StudentProgressReportController.php`, `routes/api.php`

**Interfaces (Produces):**
- `ReportCalculator::compute(ClassRoom $class, array $studentIds, Carbon $from, Carbon $to): array` (`[student_id => data]`): kunci yang sama dengan `computeForClass` sekarang, tanpa `general_note`, `ai_recommendation`, `recommendation_from_ai`, `period`. Tiap `subjects[]` bertambah `meetings: [{date, attendance_status|null, activities: [{type, title}]}]` (aktivitas sesi selain `CANCELLED`).
- `ReportCalculator::memberIds(ClassRoom $class, Carbon $from, Carbon $to): array`: anggota kelas ∪ punya absensi, hasil ujian SUBMITTED/GRADED, atau catatan tentor pada rentang itu.
- `MonthlyRecapService::list(int $year, int $month, array $filters): array` → `{data, summary, classes}`; `detail(string $studentId, ClassRoom $class, int $year, int $month): array` dengan `provisional: bool` (true bila bulan berjalan).
- Rute Admin: `GET admin/progress-reports/recap`, `GET .../recap/detail`. Orang tua dan siswa: `GET {parent|student}/progress-reports/recap?period=` (satu baris per anak-kelas) dan `.../recap/detail?period=&class_id=[&student_id=]` (siswa tidak boleh mengirim `student_id`).
- Rute lama `GET /`, `GET /detail` Admin dihapus.

- [ ] Pindahkan skenario hitungan di `ProgressReportTest` (kehadiran, nilai dan tren WIB, siswa keluar kelas, essay tertunda) ke `MonthlyRecapTest` dengan alamat baru; asersi angkanya tidak berubah.
- [ ] Test `test_rekap_memuat_materi_tiap_pertemuan`: sesi 2026-10-06 dengan aktivitas MATERIAL "Pecahan senilai" → `data.subjects.0.meetings` memuat tanggal dan judul itu.
- [ ] Test `test_orang_tua_melihat_catatan_tentor_tanpa_terbit`: catatan disimpan tentor → `parent/.../recap/detail` memuat `subjects.0.note`; `provisional` true untuk 2026-10, false untuk 2026-09.
- [ ] Test `test_rekap_anak_orang_lain_ditolak`: orang tua B meminta `student_id` siswa A → 404; kelas yang tidak diikuti siswa → 404.
- [ ] Jalankan (gagal), implementasikan, jalankan (lolos).

### Tugas 3: Rapor semester, arsip, dan kunci catatan

**Files:**
- Create: `app/Services/Academic/SemesterReportService.php`, `tests/Feature/Academic/SemesterReportTest.php`
- Modify: `ProgressReportService.php` (hapus agregasi dari rapor bulanan terbit), `ProgressReportNotifier.php`, controller, request, rute
- Delete: `tests/Feature/Academic/ProgressReportTest.php` setelah semua skenarionya punya padanan

**Interfaces (Consumes):** Tugas 1 dan 2.

**Interfaces (Produces):**
- Data semester: `period {academic_year, term, label}`, `student`, `class`, `attendance`, `exam {count, average}`, `exams`, `subjects[{subject_id, subject_name, tentor_name, held_sessions, hadir, attendance_percentage, exam_count, exam_average, notes:[{period_label, note, note_by}]}]`, `months[{year, month, label, attendance_percentage, exam_average, exam_count}]`, `general_note`, `recommendation`, `pending_exams`, `notes_missing`.
- `notes_missing` = jumlah pasangan mapel-bulan yang punya sesi berlangsung tetapi tanpa catatan.
- Baris daftar Admin: kolom yang sama dengan daftar sekarang (`has_data`, `pending_exams`, `not_recorded`, `notes_missing`, `status`, `published_at`, `report_id`).
- Rekomendasi tetap di kolom `ai_recommendation`; di JSON bernama `recommendation`. Kunci isinya tidak berubah (`summary, strengths, growth_areas, learning_recommendations, parent_tips, developmental_note`). `ProgressReportService::present()` membaca `snapshot['recommendation'] ?? snapshot['ai_recommendation']` agar arsip lama tetap tampil.
- Rute Admin: `GET .../semester`, `GET .../semester/detail`, `PUT .../semester/report` (`general_note`, `recommendation` dalam satu permintaan), `POST .../semester/publish` (`academic_year, term, class_id, student_ids?`), `POST .../{report}/unpublish` (hanya `SEMESTER`, selain itu 422), `GET .../archive`, `GET .../archive/{report}`.
- Orang tua/siswa: `GET .../semester` (hanya terbit, dengan `report_id`), `GET .../archive`, `GET .../{id}` (terbit, kedua jenis). Hapus `GET .../progress-reports` dan `.../semester/detail`.
- Tautan notifikasi tidak berubah; judul "Rapor sudah terbit", pesan memakai `termLabel`.

- [ ] Test `test_angka_semester_dihitung_dari_enam_bulan`: sesi di Juli, September, Desember 2026 ikut; Juni 2026 dan Januari 2027 tidak.
- [ ] Test `test_terbit_membekukan_dan_tarik_menghitung_ulang`; `test_rapor_tanpa_data_dilewati`; `test_siswa_keluar_kelas_tetap_masuk`; `test_notifikasi_sekali_untuk_ortu_dan_siswa` (padanan test yang ada).
- [ ] Test `test_simpan_rekomendasi_dan_catatan_sekaligus`: keduanya tersimpan; isian kosong menjadi `null`; pada rapor terbit → 422.
- [ ] Test `test_catatan_terkunci_oleh_semester_terbit`: terbitkan Genap 2026 → simpan catatan 2027-03 → 422; catatan 2026-12 → 200.
- [ ] Test `test_pindah_kelas_tidak_mencampur_data`: dua kelas, tiap rapor hanya berisi sesi dan nilai kelasnya.
- [ ] Test `test_semester_belum_mulai_ditolak_semester_berjalan_boleh` (waktu uji 2026-10-20): Genap 2026 → 422; Ganjil 2026 → 200.
- [ ] Test `test_rapor_bulanan_lama_menjadi_arsip`: baris MONTH PUBLISHED dengan snapshot lama berisi `ai_recommendation` → tidak ada di `semester`, ada di `archive`, `present` memberi `recommendation`, `unpublish` → 422, catatan bulan itu tetap terkunci.
- [ ] Jalankan (gagal), implementasikan, jalankan (lolos).

### Tugas 4: Template tumbuh kembang dan penghapusan AI

**Files:**
- Create: `config/tumbuh_kembang.php`, `app/Services/Academic/DevelopmentTemplate.php`, `tests/Feature/Academic/DevelopmentTemplateTest.php`
- Delete: `ProgressRecommendationService.php`
- Modify: `composer.json`/`composer.lock` (`composer remove anthropic-ai/sdk`), `config/services.php`, `.env.example`, `phpunit.xml`, `routes/api.php`, controller, request, `tests/Feature/Audit/InputRobustnessTest.php` (`SKIP_PREFIX`), `tests/Feature/Finance/ConcurrentPaymentTest.php` (env `ANTHROPIC_API_KEY`)

**Interfaces (Produces):**
- `DevelopmentTemplate::group(?string $level, ?int $grade): ?string` → `TK | SD_AWAL | SD_AKHIR | SMP | SMA | null`.
- `DevelopmentTemplate::for(Student $student, ClassRoom $class): ?array` → `{group, learning_recommendations: string[], parent_tips: string[], developmental_note: string}`; jenjang siswa dulu, lalu kelas.
- `GET admin/progress-reports/semester/detail` menyertakan `template` (hasil `for`) di samping `data`. Tidak ada rute template terpisah.
- Isi config diambil dari bagian 3 `docs/PANDUAN-TUMBUH-KEMBANG.md`: `parent_tips` dari "Saran di rumah", `learning_recommendations` dari "Untuk tentor" (TK tidak punya: "Gunakan permainan, gambar, dan benda nyata dalam kegiatan singkat."), `developmental_note` dari "Ciri umum" dalam kalimat utuh diawali "Pada usia ini". Tanpa label klinis dan tanpa janji hasil.

- [ ] Test `test_kelompok_dari_jenjang`: `('TK',1)=TK`, `('SD',3)=SD_AWAL`, `('SD',4)=SD_AKHIR`, `('SMP',7)=SMP`, `('SMA',12)=SMA`, `('SD',null)=null`, `(null,null)=null`.
- [ ] Test `test_detail_menyertakan_template_sesuai_jenjang`, dan `template` = `null` tanpa error bila siswa serta kelas tanpa jenjang.
- [ ] Test `test_setiap_kelompok_punya_isi`: lima kelompok, tiga bagian tidak kosong, tiap butir ≤ 500 karakter (batas validasi).
- [ ] Jalankan (gagal), implementasikan, hapus AI; `grep -ri anthropic app config routes tests .env.example composer.json` harus kosong; `composer test` lolos.

**Akhir Tahap 1: laporkan, minta persetujuan lanjut.**

---

## Tahap 2: Web Admin

Perintah: `cd bimbel-web && npx vitest run && npm run lint && npm run build` (0 error lint).

### Tugas 5: Menu Rapor dan detail semester

**Files:**
- Modify: `src/pages/admin/academic/ProgressReportPage.jsx`, `src/services/academic/progressReportService.js` (+test), `src/utils/report.js` (+test)
- Create: `src/components/admin/academic/rapor/{RecapList,RecapDetailModal,SemesterList}.jsx`, `src/components/report/RecapView.jsx`
- Rewrite: `.../rapor/ReportDetailModal.jsx` (rapor semester), `RecommendationEditor.jsx`, `src/components/report/{ReportCardView,RecommendationView}.jsx`
- Delete: `.../rapor/{SemesterDetailModal,StudentReportList}.jsx`

**Interfaces (Produces):**
- `utils/report.js`: `completenessLabels(row)` (teks ketiga menjadi `"N catatan tentor belum diisi"`); `applyTemplate(form, template)` → form dengan tiga bagian terisi, bagian lain tetap; `templateOverwrites(form, template)` → boolean; `reportDate("2026-12-02")` → `"2 Des 2026"`; `publishWarning(unsaved: boolean)`.
- `RecapView({ recap })` dan `ReportCardView({ report })` dipakai ulang oleh Tugas 6.

- [ ] Test vitest untuk keempat fungsi, termasuk: `applyTemplate` mempertahankan `summary`; `templateOverwrites` true hanya bila ada isian pada tiga bagian itu; `reportDate(null)` → `"-"`. Gagal dulu, lalu implementasikan.
- [ ] Halaman: tab *Rekap Bulanan* (pilih bulan, kelas, cari; hanya baca) dan *Rapor Semester* (tahun ajaran, semester, kelas, status, cari; Terbitkan, Terbitkan Semua di Kelas, Detail, Tarik), serta tautan Arsip bila ada.
- [ ] `RecapView` menampilkan tanda "Sementara" bila `provisional`, dan "menunggu penilaian" untuk essay tertunda. Konfirmasi terbit semester yang belum berakhir menyebut "Semester belum berakhir, angka akan dibekukan sampai hari ini." (diuji lewat `publishSummary(rows, ongoing)`).
- [ ] Detail semester memakai `components/ui/ModalShell.jsx` (tambahkan penahan fokus di situ) dengan tab "Lengkapi" dan "Pratinjau untuk orang tua"; satu tombol Simpan di footer; konfirmasi sebelum tutup bila belum disimpan; konfirmasi sebelum template menimpa isian; kotak rekomendasi tampil sebagai teks sampai tombol "Sunting".
- [ ] `ReportCardView`: satu baris per mapel, catatan tanpa kotak ungu/miring, tanpa grafik batang, tanggal lewat `reportDate`, teks sekunder minimal `text-gray-500`.
- [ ] Keterangan rekomendasi: "Disusun oleh bimbel."; arsip buatan AI tetap berlabel AI.
- [ ] Cek browser di database uji (1440 dan 375 piksel): simpan, template, terbit, Tab tetap di dalam dialog, Esc menutup dengan konfirmasi.

**Akhir Tahap 2: laporkan dengan tangkapan layar.**

---

## Tahap 3: Web Orang Tua dan Siswa

### Tugas 6

**Files:**
- Modify: `src/components/report/PublishedReportsBrowser.jsx`, `SemesterReportView.jsx`, `src/pages/parent/{GradesPage,DashboardPage,ExamPage}.jsx`, `src/pages/student/StudentReportPage.jsx`, `src/pages/tentor/TentorStudentPage.jsx`, `src/pages/public/PrivacyPage.jsx`, layanan terkait
- Consumes: rute Tugas 2–3, `RecapView`, `ReportCardView`

- [ ] Tab *Rekap Bulanan* (bawaan, bulan berjalan, tanda "Sementara"), *Rapor Semester*, dan *Arsip* hanya bila ada isinya.
- [ ] Setiap pemanggil rute lama diganti: `grep -rn "progress-reports" src` hanya menunjukkan rute baru.
- [ ] Hapus butir AI di Kebijakan Privasi (`PrivacyPage.jsx:48`).
- [ ] Cek browser sebagai orang tua dan siswa; notifikasi "Rapor sudah terbit" membuka tab Rapor Semester.

**Akhir Tahap 3: laporkan.**

---

## Tahap 4: Android dan dokumen

### Tugas 7: Android

**Files:** `lib/screens/reports_screen.dart`, `lib/utils/report.dart`, pemanggil di `screens/{parent,student}`, `test/report_test.dart`, `test/reports_screen_test.dart` (baru). Perintah: `flutter test && flutter analyze`.

- [ ] Widget test dengan `MockClient`: tiga tab sesuai web; "Arsip" hilang bila kosong; rekap bulan berjalan bertanda "Sementara"; essay tertunda tertulis "menunggu penilaian". Gagal dulu, lalu implementasikan.
- [ ] Catatan tentor tetap bisa disimpan; pesan kunci dari server tampil.

### Tugas 8: Dokumen

**Files:** `CLAUDE.md`, `docs/DEPLOY.md`, `docs/SERVER-SETUP.md`, `docs/ROADMAP.md`, `scripts/migrate-data.sh`

- [ ] Ganti keputusan "Rapor bulanan" dengan aturan baru; hapus penyebutan AI/`ANTHROPIC_API_KEY`; catat urutan pasang: backup, `composer install`, `php artisan migrate`, bangun web, bangun ulang APK.
- [ ] `composer test`, `npx vitest run`, `npm run build`, `flutter test` semua lolos.
