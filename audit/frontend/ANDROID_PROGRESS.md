# Android Frontend Audit Progress

Tanggal mulai: 2026-12-03
Agent: Gemini
Status keseluruhan: RETEST PENDING (FLUTTER SDK NOT IN SANDBOX)
Branch/commit yang diaudit: `main` @ `ddb9d6a` (ditambah perbaikan lokal)

| ID | Area | Status | Bukti/laporan | Catatan |
|---|---|---|---|---|
| AND-A01 | Struktur & dependency | PASS | `bimbel-android/pubspec.yaml`, `lib/` | Struktur rapi, dependency minimal (`http`, `flutter_secure_storage`, `geolocator`, dll.). |
| AND-A02 | Auth & token lifecycle | PASS | `api_client.dart`, `auth_state.dart` | `FlutterSecureStorage`, reset token saat login, logout API bila role tidak didukung. |
| AND-A03 | API client & error handling | RETEST | `lib/api/api_client.dart` | `AND-001` sudah diperbaiki; menunggu `flutter analyze`. |
| AND-A04 | Build & rilis security | RETEST | `config.dart`, `build.gradle.kts`, `AndroidManifest.xml` | `AND-002` (`allowBackup="false"`) sudah ditambahkan; menunggu build lokal. |
| AND-A05 | Validasi upload & URL | RETEST | `parent_billing.dart`, `admin_corrections.dart`, `common.dart` | `AND-003` (`openUrl` validasi `http`/`https`) sudah ditambahkan. |
| AND-A06 | UI/UX & portal role | PASS | `main.dart`, `portal_shell.dart`, `screens/` | Material 3 konsisten, `AsyncView` mendukung pull-to-refresh & retry. |
| AND-A07 | Analyze & tests | BLOCKED | `bimbel-android/test/` | `flutter` CLI tidak tersedia di sandbox; 0 file test (`AND-004`, `AND-005`). |

## Remediation Plan
1. `AND-001` (`MEDIUM`): Perbarui `ApiClient.download()` agar menangani timeout/jaringan dan status `401`/`419` (`clearToken()` + `onUnauthorized`).
2. `AND-002` (`LOW`): Tambahkan `android:allowBackup="false"` di `AndroidManifest.xml`.
3. `AND-003` (`LOW`): Validasi skema `http`/`https` di `openUrl()` (`lib/widgets/common.dart`).
4. Retest lokal: Jalankan `flutter analyze && flutter test` pada mesin dengan Flutter SDK sebelum build rilis APK.
