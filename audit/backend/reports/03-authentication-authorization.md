# Backend Report 03 — Authentication & Authorization

Tanggal: 2026-12-03 · Branch `fix/be-001-test-suite` · Jenis: **STATIC** (membaca `AuthController`, `RoleMiddleware`, `config/sanctum.php`,
service portal) dan **AUTOMATED/RUNTIME** (`tests/Feature/Audit/AuthorizationMatrixTest.php`, 14 test, hanya menyentuh `bimbel_test`
dengan data dummy dua keluarga A dan B).

## Hasil ringkas
- Status BE-A03 (Authentication): **PASS untuk yang diuji**, dengan 3 catatan LOW/INFO (BE-005, BE-006, BE-007).
- Status BE-A04 (Authorization/IDOR): **PASS untuk cakupan di bawah**; sisanya `NOT TESTED`.
- Tidak ditemukan celah akses pada cakupan yang diuji. Ini bukan pernyataan bahwa otorisasi aman sepenuhnya.

## Authentication (static + test)
| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| Hash password | PASS (static) | login memakai `Auth::guard('web')->validate()`; password disimpan lewat `Hash::make` pada fixture dan seeder |
| Pesan gagal login sama untuk email terdaftar/tidak | PASS | test lama `at04`; pesan tunggal "Email atau Password salah" |
| Batas percobaan | PASS dengan catatan | 5 gagal per email+IP per menit → 429 + `Retry-After` (test lama `at01–at03`); lihat BE-005 |
| Masa berlaku token | PASS | 720 menit, test lama `at05` |
| Pencabutan saat logout | PASS | test baru: token tidak bisa dipakai setelah `POST /logout` |
| Akun/profil nonaktif | PASS | test lama `at06–at08`; lihat BE-006 untuk pesan berbeda |
| Respons login/profil tidak memuat `password`/`remember_token` | PASS | test baru memeriksa isi JSON |
| Token palsu / tanpa token | PASS | test lama `u1–u3` + test baru atas seluruh route |

## Authorization — cakupan yang diuji (runtime)
| Pemeriksaan | Cakupan | Hasil |
|---|---|---|
| Tanpa token → 401 | **322 route non-publik** (semua kecuali 19 publik) | PASS (0 pengecualian) |
| Daftar route publik | 19 route; dicocokkan terhadap daftar eksplisit (regex), bukan dibaca dari middleware | PASS: route tanpa `auth` = persis daftar publik |
| Lintas peran → 403 | **1.034 permintaan** (316 route ber-`role:` × peran lain), ID acak yang tidak ada | PASS: semuanya 403, tidak ada 404 (binding model tidak berjalan sebelum cek peran, jadi tidak ada oracle "ada/tidak ada") |
| Nama peran di route ada di `master.roles` | 5 peran | PASS (menangkap salah eja seperti kasus `super_admin` dulu) |
| Penjaga drift | route non-publik tanpa `role:` harus tepat 6 yang ditinjau | PASS; route baru tanpa `role:` akan membuat test gagal |
| Backup | admin biasa 403, super_admin lolos cek peran | PASS |

Uji kontrol (mutation) untuk memastikan test tidak kosong, lalu dikembalikan:
- `RoleMiddleware` dilemahkan → 2 test lintas-peran gagal (12/14 lulus).
- Filter `student_id` dihapus dari `ExamAttemptService::findOwnedResult` → test IDOR siswa gagal (`GET /student/exam-results/{B}` → 200).

## IDOR horizontal (runtime, data dummy)
Pengguna A mencoba data milik B; status harus 403/404 (422 hanya bila ditolak sebelum aksi) dan data B tidak berubah.
| Portal | Endpoint diuji | Hasil |
|---|---|---|
| Orang tua | cancel pindah-jadwal, cancel pindah-lokasi, cancel pendaftaran anak, bukti bayar tagihan B | PASS; status data B tetap `PENDING` |
| Siswa | GET/PUT jawaban/POST kumpulkan `exam-results/{B}`, GET `sessions/{B}` | PASS; hasil ujian B tetap `IN_PROGRESS` |
| Tentor | slip, bukti transfer, konfirmasi terima honor `{payroll B}`; cancel pindah-jadwal tentor B; hasil & nilai ujian B; workspace sesi B | PASS; tidak ada yang 2xx, data B tidak berubah |
| Materi | orang tua (semua), siswa & tentor yang bukan pihak berhak | PASS (403/404) |
| Notifikasi | tandai-baca notifikasi B oleh A; daftar notifikasi A | PASS (tidak berubah, tidak bocor) |

Test lama yang masih berlaku: IDOR tagihan/PDF/pembayaran/pindah jadwal orang tua, sesi/absensi tentor, ID acak, UUID tidak valid.

## Perluasan IDOR: rapor, koreksi absensi, antar-kelas (2026-12-03)
Jenis: **STATIC** (membaca controller/service) dan **AUTOMATED** (`tests/Feature/Audit/CrossScopeIdorTest.php`, 9 test, 98 asersi, `bimbel_test`).
Dua keluarga/kelas terpisah penuh (mapel, materi, ujian, rapor terbit). Setiap penolakan disertai kontrol positif atas data sendiri.
**Hasil: PASS — tidak ditemukan celah pada cakupan ini.**

| Area | Yang diuji | Hasil |
|---|---|---|
| Rapor orang tua | daftar, detail, semester, semester/detail; `student_id` anak lain; kelas anak lain | Hanya anak sendiri; filter anak lain → daftar **kosong** (bukan semua data); detail → 404 |
| Rapor siswa | daftar, detail, semester/detail; menyisipkan `student_id` | Hanya milik sendiri; 404/422 |
| Catatan rapor tentor | kelas lain, mapel yang tidak diajar, siswa luar kelas | 403 / 403 / 422 "tidak terdaftar"; tidak ada baris tersimpan |
| Koreksi absensi | sesi tentor lain, siswa luar kelas, daftar tentor lain, jalur approve admin | 403 / 422 / tidak terlihat / 403; tidak ada koreksi terbentuk |
| Absensi langsung | siswa luar kelas, sesi tentor lain | 422 / 403-404 |
| Materi & ujian siswa | daftar, filter `subject_id` mapel lain, unduh berkas, mulai ujian kelas lain | Tidak terlihat; 403/404; tidak ada hasil ujian terbentuk |
| Tentor antar-kelas | daftar siswa (`class_id` lain), jadwal, hasil ujian (termasuk `keyword`), detail hasil | Hanya milik sendiri |
| Aktivitas sesi tentor | memasang materi/ujian mapel lain, menambah di sesi tentor lain | 422 pada `activityable_id` / 403-404 |
| Filter orang tua | `student_id` anak lain pada tagihan, hasil ujian, jadwal | Tidak ada data anak lain |

Uji kontrol (mutation), dikembalikan setelahnya: (1) irisan `student_id` dengan anak sendiri dibuang, (2) cek mengajar kelas-mapel dibuang,
(3) filter mapel pada materi siswa dibuang, (4) cek pengampu sesi pada koreksi dibuang → keempatnya terdeteksi.

Keputusan desain (dikonfirmasi pemilik 2026-12-03):
- Tentor melihat hasil ujian bila ia pembuat ujiannya **atau** pengampu sesi aktivitasnya: **sesuai keinginan**.
- Tentor boleh memasang ujian bermapel sama yang dibuat untuk kelas lain, **dengan syarat sejenjang**. Diterapkan: ujian ber-kelas-sasaran hanya bisa
  dipasang bila kelas sesi termasuk sasaran atau jenjangnya (`education_level_id`) sama dengan salah satu kelas sasaran; tanpa sasaran atau tanpa data
  jenjang tidak diblokir; aktivitas lama tetap bisa diubah judul/jamnya. Berlaku untuk tentor dan admin, dan daftar pilihan tentor disaring sama.
  Test: `tests/Feature/Academic/SessionLevelEligibilityTest.php`.
- Materi belajar mengikuti aturan yang sama (diminta pemilik 2026-12-03): jenjang kurikulum harus sama dengan jenjang kelas sesi (aktivitas `REVIEW` **dikecualikan**, lihat bawah); kelas tanpa jenjang tidak diblokir; aktivitas lama tetap bisa diubah; daftar pilihan tentor disaring.
  Data dev saat diterapkan: 8 kurikulum semuanya berjenjang, 0 aktivitas bermateri yang tidak cocok. Test: `SessionLevelEligibilityTest` 13/13.
- Pengecualian (diminta pemilik): aktivitas `REVIEW` boleh memakai materi jenjang lain (tetap harus mapel sama); mengubah `REVIEW` menjadi `MATERIAL` tetap
  diperiksa. API menambah `review_curriculums`; web dan Android memakainya untuk pilihan review (APK lama tetap berjalan dengan daftar sejenjang). Suite 224/224.
- Akses berkas siswa (disetujui pemilik, perluasan sempit): siswa boleh membuka berkas materi jenjang lain **hanya** bila materi itu dipakai aktivitas `REVIEW` berstatus
  terlihat (`READY`/`IN_PROGRESS`/`COMPLETED`) pada sesi tidak batal milik kelasnya; materi/kurikulum harus aktif dan mapelnya mapel kelas. Daftar materi siswa tidak berubah.
  Catatan: akses ini bertahan selama aktivitas itu ada (tidak kedaluwarsa). Test `ReviewMaterialAccessTest` 6/6; lima syarat pembatas terbukti terdeteksi bila dibuang; suite 230/230.
  Tautan video/eksternal materi sudah tampil di detail sesi sebelum perubahan ini (tidak dijaga per jenjang).

## NOT TESTED (belum dicakup)
- Pembagian `admin` vs `super_admin` di luar backup (endpoint lain memang berperan sama).
- Tentor yang mengajar dua kelas dengan mapel berbeda (kombinasi silang), siswa yang ikut lebih dari satu kelas, orang tua dengan lebih dari satu anak.
- Akses setelah siswa dipindah/dikeluarkan dari kelas (data historis).
- Ujian lewat mode aktivitas sesi (`session_activity_id` milik kelas lain), slip/ekspor PDF-CSV hasil ujian tentor.
- Lokasi absensi tentor/permintaan pindah lokasi untuk sesi orang lain (hanya pembatalan yang diuji sebelumnya).
- Server sungguhan: `NOT TESTED`.

## Temuan
BE-005 (LOW), BE-006 (LOW), BE-007 (INFO). Lihat BACKEND_FINDINGS.md.
