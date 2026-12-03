# API Contract Cross-Audit

Tanggal: 2026-12-03 · Commit: `51ee13a` · Mode: baca saja · Data: dummy di `bimbel_test`.

## Metode
1. **Method + path (otomatis, statis):** 317 panggilan web dan 75 panggilan Android dicocokkan dengan 339 route (359 pasangan method+path).
   Jalur berawalan variabel di Android diselesaikan manual. Tidak cocok hanya tiga fungsi mati di web (INT-005).
2. **Payload dan query (statis):** aturan validasi tiap route tulis dibandingkan dengan kunci form web dan body Android; parameter filter dengan kode controller/service.
3. **Simpan (runtime, API):** 30 permintaan berbentuk payload form web, semuanya berhasil.
4. **Baca (runtime, browser):** Chrome headless, build produksi: 55 halaman publik dan portal admin/orang tua/tentor/siswa, 47 klik tab, 525 respons API:
   tidak ada status ≥400, error JavaScript, atau teks `undefined`/`NaN`/`Invalid Date`.

Status tabel di bawah adalah hasil audit awal pada `51ee13a`; perbaikan sesudahnya tercatat di `CROSS_AUDIT_FINDINGS.md`.

## Batas
- Perayapan memakai data minimal: tanpa siswa tanpa orang tua (karena itu INT-001 tidak muncul di sana), tanpa rapor terbit, honor tertransfer, atau berkas materi.
- Dialog detail/ubah, unggah berkas, dan unduhan PDF tidak diklik.
- **Android tidak dijalankan**: hanya method, path, dan body yang diperiksa statis; pembacaan field respons Android `NOT TESTED`.
- Pesan error per status code tidak diuji ulang di sini (lihat audit backend 02 dan test interceptor).
- 51 pasangan method+path tidak dipanggil klien menurut pemindaian; belum ditinjau satu per satu.

| Modul | Method/path | Payload | Respons (web) | Role | Status | Catatan |
|---|---|---|---|---|---|---|
| Authentication | cocok | cocok | PASS | PASS | PASS | |
| Users | cocok | cocok | PASS (daftar) | PASS | PASS | |
| Students | cocok | cocok | **FAIL** | PASS | FAIL | INT-001 |
| Parents | cocok | cocok | PASS (daftar) | PASS | WARNING | Hapus orang tua memicu INT-001 |
| Tutors | cocok | cocok | PASS (daftar) | PASS | PASS | |
| Subjects & kurikulum | cocok | **FAIL** sebagian | PASS (daftar) | PASS | WARNING | INT-002, INT-003 |
| Classes | cocok | cocok | PASS (daftar) | PASS | PASS | |
| Learning Locations | cocok | cocok | PASS (daftar) | PASS | PASS | |
| Schedules | **FAIL** (kode mati) | cocok | PASS (daftar) | PASS | WARNING | INT-005; wizard jadwal tidak diuji runtime |
| Mapping (kelas–siswa–mapel) | cocok | statis cocok | NOT TESTED | PASS | WARNING | Dialog tidak diklik |
| Website & lead | cocok | cocok kecuali filter | PASS | PASS | WARNING | INT-004 |
| Ujian | cocok | cocok | PASS (daftar) | PASS | PASS | Pengerjaan sampai selesai tidak diuji di browser |
| Keuangan | cocok | cocok | PASS (daftar) | PASS | PASS | Unggah bukti tidak diuji di browser |
| Portal orang tua/tentor/siswa | cocok | cocok | PASS (halaman) | PASS | PASS | Web saja |

Kolom Role `PASS` berarti halaman portal itu memuat datanya tanpa 401/403 dengan akun berperan sesuai; penolakan peran lain diuji di audit backend 03.
