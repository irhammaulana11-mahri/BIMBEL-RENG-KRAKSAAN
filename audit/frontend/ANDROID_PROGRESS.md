# Android Frontend Audit Progress

Tanggal mulai: 2026-12-03
Agent: Gemini
Status keseluruhan: AND-001 s.d. AND-005 CLOSED (retest terakhir 2026-12-04); uji di HP asli belum dilakukan
Branch/commit yang diaudit: `main` @ `ddb9d6a` (ditambah perbaikan lokal)

| ID | Area | Status | Bukti/laporan | Catatan |
|---|---|---|---|---|
| AND-A01 | Struktur & dependency | PASS | `bimbel-android/pubspec.yaml`, `lib/` | Struktur rapi, dependency minimal (`http`, `flutter_secure_storage`, `geolocator`, dll.). |
| AND-A02 | Auth & token lifecycle | PASS | `api_client.dart`, `auth_state.dart` | `FlutterSecureStorage`, reset token saat login, logout API bila role tidak didukung. |
| AND-A03 | API client & error handling | PASS | `lib/api/api_client.dart` | `AND-001` CLOSED setelah retest perilaku (2026-12-03). |
| AND-A04 | Build & rilis security | PASS | `config.dart`, `build.gradle.kts`, `AndroidManifest.xml` | `AND-002` CLOSED (manifest APK debug). APK rilis perlu dibangun ulang. |
| AND-A05 | Validasi upload & URL | PASS | `parent_billing.dart`, `admin_corrections.dart`, `common.dart` | `AND-003` CLOSED setelah retest perilaku. |
| AND-A06 | UI/UX & portal role | PASS | `main.dart`, `portal_shell.dart`, `screens/` | Material 3 konsisten, `AsyncView` mendukung pull-to-refresh & retry. |
| AND-A07 | Analyze & tests | WARNING | `bimbel-android/` | `flutter analyze` PASS; `flutter test` PASS 30 uji, belum ada uji layar portal; uji manual di emulator berhasil (`AND-005`), HP asli belum. |

## Remediation Plan
1. `AND-001` (`MEDIUM`): Perbarui `ApiClient.download()` agar menangani timeout/jaringan dan status `401`/`419` (`clearToken()` + `onUnauthorized`).
2. `AND-002` (`LOW`): Tambahkan `android:allowBackup="false"` di `AndroidManifest.xml`.
3. `AND-003` (`LOW`): Validasi skema `http`/`https` di `openUrl()` (`lib/widgets/common.dart`).
4. Retest lokal: Jalankan `flutter analyze && flutter test` pada mesin dengan Flutter SDK sebelum build rilis APK.
