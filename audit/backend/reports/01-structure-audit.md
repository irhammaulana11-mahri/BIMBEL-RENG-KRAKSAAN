# Backend Report 01 — Laravel Structure

Jenis pemeriksaan: **STATIC** (membaca struktur) dan **RUNTIME read-only** (`artisan about`, `route:list`). Tidak ada perubahan.

## Hasil
- Status: **PASS (inventaris)**. Evaluasi mutu per modul belum dilakukan (fase 2).
- Branch/commit: `main` @ `fadf27d`. Folder `audit/` belum ter-track di git.
- Tanggal: 2026-12-03

## Versi
| Komponen | Nilai | Sumber |
|---|---|---|
| Laravel | 13.39.0 | `artisan about` |
| PHP | 8.5.4 | `artisan about` |
| Composer | 2.9.5 | `artisan about` |
| PostgreSQL | 18.6 | `select version()` |
| Autentikasi | Laravel Sanctum (bearer token), `auth:sanctum` | `route:list`, `composer.json` |
| Test framework | PHPUnit 12 | `composer.json` |

Lingkungan yang diaudit: `APP_ENV=local`, debug aktif (wajar untuk lokal; produksi wajib `false`, lihat checklist deploy).
Locale aplikasi terbaca `en` dan timezone `UTC` pada `artisan about`, padahal `.env.example` memakai `APP_LOCALE=id`.
Waktu bisnis memakai `LocalTime` (WIB), jadi dampaknya belum dinilai (lihat catatan di bagian temuan, INFO).

## Struktur aplikasi (jumlah berkas PHP)
| Lapisan | Jumlah |
|---|---|
| Controllers (`Http/Controllers`) | 61 |
| Models | 59 |
| Services | 39 |
| Form Requests | 50 |
| API Resources | 38 |
| Middleware kustom | 2 (`RoleMiddleware`, `BlockDuringRestore`) |
| Policies | **0** |
| Jobs / Events / Listeners | 0 / 0 / 0 |
| Notifications | 1 (`PortalNotification`) |
| Seeders | 6 (Admin, CompanyProfile, Database, EducationLevel, Package, Role) |
| Factories | 1 (`UserFactory`) |
| Berkas test | 15 |

Arsitektur: controller tipis → Service per domain (Academic, Account, Admin, Exam, Finance, Lead, Parent, Student,
StudentPortal, System, Tentor). Otorisasi lewat `RoleMiddleware` di route; ownership dicek di Service
(pencarian `Gate::`/`authorize`/`Policy` hanya menemukan 3 Service: AttendanceCorrection, Payroll, PaymentReversal).

## Temuan
- BE-001 (MEDIUM): suite test tidak hijau.
- BE-002 (LOW): 18 migration berekstensi ganda `.php.php`.
- BE-003 (INFO): tidak ada Policy/Gate; otorisasi kepemilikan perlu diverifikasi per endpoint.
