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

## NOT TESTED (belum dicakup)
- Endpoint admin: semua admin setara; IDOR tidak relevan, tetapi pembagian `admin` vs `super_admin` hanya diuji untuk backup. Endpoint lain berperan `admin,super_admin` sama.
- IDOR pada: rapor (`progress-reports/{id}` orang tua/siswa), koreksi absensi tentor, catatan perkembangan tentor, profil, `student/materials` (filter kelas), `tentor/students`, ekspor hasil ujian tentor.
- Ownership **antar kelas** untuk tentor (tentor mengakses kelas yang bukan miliknya) dan siswa antar-kelas pada materi.
- Mass assignment dan validasi per endpoint (BE-A05).
- Race condition login/token; CSRF/CORS (CORS sudah punya test lama; token bearer tidak memakai cookie).
- Pengujian terhadap server sungguhan: `NOT TESTED`.

## Temuan
BE-005 (LOW), BE-006 (LOW), BE-007 (INFO). Lihat BACKEND_FINDINGS.md.
