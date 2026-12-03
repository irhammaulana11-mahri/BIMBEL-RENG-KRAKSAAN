# Backend Report 02 — API Audit

Jenis pemeriksaan: **RUNTIME read-only** (`php artisan route:list --json`) untuk inventaris; **STATIC** untuk klasifikasi.
Uji negatif (unauthorized, forbidden, IDOR, invalid UUID, validasi) **belum dilakukan** → `NOT TESTED` (fase 2).

## Hasil
- Status: **IN PROGRESS** (inventaris selesai, pengujian belum).
- Jumlah route: 346 total, **341 di bawah `/api`**.
- Temuan BE-: lihat BACKEND_FINDINGS.md.

## Matriks endpoint — per perlindungan
| Perlindungan | Jumlah | Catatan |
|---|---|---|
| `auth:sanctum` + `role:admin,super_admin` | 230 | 207 di `/api/admin/*`, 22 CMS `/api/website/*` (tulis), 1 `/api/uploads/image` |
| `auth:sanctum` + `role:admin,super_admin` + `role:super_admin` | 9 | seluruh `/api/admin/backups/*` |
| `auth:sanctum` + `role:tentor` | 36 | `/api/tentor/*` |
| `auth:sanctum` + `role:orang_tua` | 26 | `/api/parent/*` |
| `auth:sanctum` + `role:siswa` | 15 | `/api/student/*` |
| `auth:sanctum` saja (tanpa role) | 6 | `logout`, `profile`, `notifications` ×3, `materials/{material}/file` |
| **Publik** | **19** | di bawah |

Nama role yang benar-benar dipakai route: `admin`, `super_admin`, `tentor`, `orang_tua`, `siswa`.
Role yang ada di tabel `master.roles`: 5 (sama).

## Endpoint publik (19)
- `POST /api/login` (tanpa throttle di level route; pembatasan 5 gagal/menit diklaim di controller → **verifikasi fase 2**).
- 17 × `GET /api/website/*` (activities, article-categories, articles, banners, company-profiles, faqs, packages, testimonials, slug artikel).
- `POST /api/website/leads` dengan `throttle:10,1`.

## Matriks per kelompok (status pengujian)
| Kelompok | Route | Inventaris | Authz diuji | Validasi diuji | Status |
|---|---|---|---|---|---|
| admin | 207 | ✓ | NOT TESTED | NOT TESTED | NOT TESTED |
| website (publik + CMS) | 49 | ✓ | NOT TESTED | NOT TESTED | NOT TESTED |
| tentor | 36 | ✓ | NOT TESTED | NOT TESTED | NOT TESTED |
| parent | 26 | ✓ | NOT TESTED | NOT TESTED | NOT TESTED |
| student | 15 | ✓ | NOT TESTED | NOT TESTED | NOT TESTED |
| umum (login, logout, profile, notifications, materials, uploads) | 8 | ✓ | NOT TESTED | NOT TESTED | NOT TESTED |

Catatan: suite test yang ada (15 berkas) memuat banyak pengujian akses/IDOR; hasilnya baru dinilai sebagai bukti pada
fase 2 setelah BE-001 diperbaiki, karena 25 test sedang gagal.
