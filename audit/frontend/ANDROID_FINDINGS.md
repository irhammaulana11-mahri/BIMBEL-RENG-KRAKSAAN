# Android Frontend Findings

## Daftar temuan
| ID | Severity | Modul | Ringkasan | Status | Laporan |
|---|---|---|---|---|---|
| AND-001 | MEDIUM | API Client | `ApiClient.download()` belum menangani sesi habis (`401`/`419`) & error jaringan | RETEST | `lib/api/api_client.dart` |
| AND-002 | LOW | Security / Config | `android:allowBackup` belum diset `false` secara eksplisit | RETEST | `android/app/src/main/AndroidManifest.xml` |
| AND-003 | LOW | Security / Helpers | `openUrl()` belum memvalidasi skema URL (`http`/`https`) | RETEST | `lib/widgets/common.dart` |
| AND-004 | INFO | Testing | Belum ada automated test di `bimbel-android/test/` | OPEN | `bimbel-android/test/` |
| AND-005 | INFO | Verification | `flutter analyze`, `flutter test`, dan runtime test `BLOCKED` (SDK tidak ada di sandbox) | OPEN | `bimbel-android/` |

---

### AND-001 — `ApiClient.download()` belum menangani sesi habis (`401` / `419`) & error jaringan
- Severity: MEDIUM
- Status: RETEST
- Modul: API Client
- Lokasi file dan baris: `bimbel-android/lib/api/api_client.dart:81-97`
- Jenis pemeriksaan: STATIC
- Bukti: `download(String path)` telah diperbarui dengan `try/catch` jaringan dan penanganan `401`/`419` (`clearToken()` + `onUnauthorized?.call()`).
- Hasil retest: Menunggu `flutter analyze && flutter test` di mesin lokal yang memiliki Flutter SDK.

### AND-002 — `android:allowBackup` belum dinonaktifkan secara eksplisit
- Severity: LOW
- Status: RETEST
- Modul: Security / Config
- Lokasi file dan baris: `bimbel-android/android/app/src/main/AndroidManifest.xml:9`
- Jenis pemeriksaan: STATIC
- Bukti: `android:allowBackup="false"` sudah ditambahkan pada `<application>`.
- Hasil retest: Menunggu build/analyze lokal.

### AND-003 — `openUrl()` belum memvalidasi skema URL (`http` / `https`)
- Severity: LOW
- Status: RETEST
- Modul: Security / Helpers
- Lokasi file dan baris: `bimbel-android/lib/widgets/common.dart:37-43`
- Jenis pemeriksaan: STATIC
- Bukti: `openUrl()` kini memeriksa `uri.scheme == 'https' || uri.scheme == 'http'` sebelum memanggil `launchUrl`.
- Hasil retest: Menunggu `flutter analyze && flutter test` di mesin lokal.

### AND-004 — Belum ada automated test di `bimbel-android/test/`
- Severity: INFO
- Status: OPEN
- Modul: Testing
- Lokasi file dan baris: `bimbel-android/test/`
- Jenis pemeriksaan: STATIC
- Bukti: Direktori `test/` kosong (0 file test).
- Rekomendasi: Tambahkan unit test untuk `ApiClient`, helper format, dan `AuthState`.

### AND-005 — `flutter analyze`, `flutter test`, dan runtime test `BLOCKED`
- Severity: INFO
- Status: OPEN
- Modul: Verification
- Lokasi file dan baris: `bimbel-android/`
- Jenis pemeriksaan: AUTOMATED
- Bukti: Binary `flutter` tidak tersedia di sandbox (`flutter: command not found`).
- Rekomendasi: Jalankan `flutter analyze && flutter test` serta uji runtime pada emulator/perangkat lokal.
