# Android Frontend Findings

## Daftar temuan
| ID | Severity | Modul | Ringkasan | Status | Laporan |
|---|---|---|---|---|---|
| AND-001 | MEDIUM | API Client | `ApiClient.download()` belum menangani sesi habis (`401`/`419`) & error jaringan | CLOSED | `lib/api/api_client.dart` |
| AND-002 | LOW | Security / Config | `android:allowBackup` belum diset `false` secara eksplisit | CLOSED | `android/app/src/main/AndroidManifest.xml` |
| AND-003 | LOW | Security / Helpers | `openUrl()` belum memvalidasi skema URL (`http`/`https`) | CLOSED | `lib/widgets/common.dart` |
| AND-004 | INFO | Testing | Belum ada automated test di `bimbel-android/test/` | CLOSED | `bimbel-android/test/` |
| AND-005 | INFO | Verification | `flutter analyze`, `flutter test`, dan runtime test `BLOCKED` (SDK tidak ada di sandbox) | CLOSED | `bimbel-android/` |

---

### AND-001 — `ApiClient.download()` belum menangani sesi habis (`401` / `419`) & error jaringan
- Severity: MEDIUM
- Status: CLOSED
- Modul: API Client
- Lokasi file dan baris: `bimbel-android/lib/api/api_client.dart:81-97`
- Jenis pemeriksaan: STATIC
- Bukti: `download(String path)` telah diperbarui dengan `try/catch` jaringan dan penanganan `401`/`419` (`clearToken()` + `onUnauthorized?.call()`).
- Hasil retest (2026-12-03, `main` @ `1d8d10a`): PASS. `flutter analyze` bersih. Uji perilaku (kini uji tetap `test/api_client_test.dart`, server ditiru): 200 mengembalikan berkas; 401/419 menghapus token dan memanggil `onUnauthorized`; 403/404/500 dan server mati menghasilkan `ApiException` tanpa menghapus sesi. Kontrol: dengan pengaman dilepas, uji 401/419 gagal.

### AND-002 — `android:allowBackup` belum dinonaktifkan secara eksplisit
- Severity: LOW
- Status: CLOSED
- Modul: Security / Config
- Lokasi file dan baris: `bimbel-android/android/app/src/main/AndroidManifest.xml:9`
- Jenis pemeriksaan: STATIC
- Bukti: `android:allowBackup="false"` sudah ditambahkan pada `<application>`.
- Hasil retest (2026-12-03): PASS. Manifest di dalam `app-debug.apk` (dibangun setelah perubahan, diperiksa dengan `aapt2`) memuat `allowBackup=false`; tidak ada override di manifest debug/profile. APK rilis belum dibangun ulang.

### AND-003 — `openUrl()` belum memvalidasi skema URL (`http` / `https`)
- Severity: LOW
- Status: CLOSED
- Modul: Security / Helpers
- Lokasi file dan baris: `bimbel-android/lib/widgets/common.dart:37-43`
- Jenis pemeriksaan: STATIC
- Bukti: `openUrl()` kini memeriksa `uri.scheme == 'https' || uri.scheme == 'http'` sebelum memanggil `launchUrl`.
- Hasil retest (2026-12-03, `main` @ `1d8d10a`): PASS. Uji widget dengan peluncur URL tiruan (kini uji tetap `test/open_url_test.dart`): `http`/`https` diluncurkan; 10 masukan lain (`javascript`, `file`, `intent`, `content`, `tel`, `data`, tanpa skema, kosong, null, rusak) ditolak dengan pesan. Kontrol: dengan pemeriksaan skema dilepas, 9 dari 10 uji penolakan gagal; masukan rusak (`://rusak`) tetap ditolak karena tidak dapat diurai.

### AND-004 — Belum ada automated test di `bimbel-android/test/`
- Severity: INFO
- Status: CLOSED
- Modul: Testing
- Lokasi file dan baris: `bimbel-android/test/`
- Jenis pemeriksaan: STATIC
- Bukti: Direktori `test/` kosong (0 file test).
- Pembaruan 2026-12-03: sudah ada 20 uji (`ApiClient.download()` dan `openUrl()`). Helper format, `AuthState`, dan permintaan JSON `ApiClient` belum diuji, jadi tetap OPEN.
- Rekomendasi: Tambahkan unit test untuk `ApiClient`, helper format, dan `AuthState`.
- Retest 2026-12-03: `flutter test` 30 test (unduh berkas, buka tautan, tautan notifikasi, helper format, AuthState, pesan error API). Belum ada test layar portal.

### AND-005 — `flutter analyze`, `flutter test`, dan runtime test `BLOCKED`
- Severity: INFO
- Status: CLOSED
- Modul: Verification
- Lokasi file dan baris: `bimbel-android/`
- Jenis pemeriksaan: AUTOMATED
- Bukti: Binary `flutter` tidak tersedia di sandbox (`flutter: command not found`).
- Rekomendasi: Jalankan `flutter analyze && flutter test` serta uji runtime pada emulator/perangkat lokal.
- Pembaruan 2026-12-03: Flutter SDK tersedia di mesin lokal; `flutter analyze` PASS. `flutter test` PASS (20 uji; cakupan terbatas, lihat AND-004). Uji runtime pada emulator/perangkat belum dilakukan.
- Retest 2026-12-04 (dilaporkan pemilik, uji manual di emulator): login admin, tentor, orang tua, dan siswa serta absensi tentor dengan GPS berhasil. Build yang dipakai tidak dicatat. Belum diuji di HP asli (pemasangan APK dan GPS sungguhan).
