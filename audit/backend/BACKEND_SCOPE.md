# Backend and Database Audit Scope

## Teknologi yang perlu diverifikasi
- Laravel/PHP dan versi.
- PostgreSQL dan versi.
- Authentication package dan konfigurasi.
- Schema/database aktual.
- Test framework dan dependency audit tooling.

## Backend
- Struktur aplikasi dan arsitektur.
- Route, controller, model, request, resource, middleware, policy.
- Authentication dan token/session lifecycle.
- Authorization per role dan ownership.
- Validasi, transaksi, error handling, logging.
- Upload dan penyimpanan file.
- API contract dan HTTP status.

## Database
- Schema/tabel/kolom/type.
- PK/FK/unique/check constraints.
- Index dan query plans.
- Relasi dan orphan records.
- Migration/seeder.
- Schema permissions dan least privilege.
- Backup/restore.

## Batasan
Gunakan development/staging dan data dummy. Jangan melakukan perubahan database saat audit awal. Jangan menganggap semua tabel atau role yang disebut dalam dokumentasi pasti ada; verifikasi dari database dan source aktual.
