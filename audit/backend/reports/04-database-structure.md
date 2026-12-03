# Database Report 04 — PostgreSQL Structure

Jenis pemeriksaan: **RUNTIME read-only** (hanya `SELECT` pada katalog `pg_*` dan `information_schema`, plus `count(*)`
pada tabel inti). Tidak ada perubahan skema atau data. Credential tidak dibaca atau dicetak.

## Hasil
- Status: **PASS (inventaris)**. Evaluasi constraint/FK/indeks: **IN PROGRESS**.
- Versi PostgreSQL: 18.6 (lingkungan lokal pengembangan).
- Database: `bimbel_kraksaan_db` (development, data dummy).
- Peran koneksi aplikasi: bukan superuser, **memiliki CREATEDB**, pemilik seluruh 75 tabel (lihat DB-005).

## Schema aktual dan tabel (75 tabel)
| Schema | Tabel |
|---|---|
| academic | 18 |
| exam | 5 |
| finance | 15 |
| logs | 3 |
| master | 10 |
| public | 13 (tabel framework: cache, jobs, sessions, tokens, migrations, backups, dsb.) |
| website | 11 |

Ekstensi: `plpgsql`, `uuid-ossp`. Views: 0. Triggers: 0. Fungsi non-sistem: 10 (semua di `public`; kemungkinan berasal dari
`uuid-ossp`, **belum diverifikasi**).

## Constraint (di luar schema sistem)
| Jenis | Jumlah |
|---|---|
| PRIMARY KEY | 75 (tidak ada tabel tanpa PK) |
| FOREIGN KEY | 108 |
| UNIQUE | 31 |
| CHECK | 40 |
| NOT NULL (tercatat PG 18) | 384 |

Tipe PK: `uuid` 64, `bigint` 5, `varchar(255)` 5, `integer` 1 (tabel framework). PK tabel aplikasi konsisten UUID.

Aksi `ON DELETE` pada 108 FK: `CASCADE` 42, `RESTRICT` 41, `SET NULL` 17, `NO ACTION` 8.

Tabel tanpa `created_at` (6): `public.cache`, `public.cache_locks`, `public.failed_jobs`, `public.migrations`, `public.sessions`,
`website.article_category_relations`. Lima pertama tabel framework; yang terakhir adalah tabel pivot.

## Perbandingan dengan migration
- Berkas migration: 46. Tercatat di tabel `migrations`: 50.
- 18 berkas bernama `*.php.php`; Laravel menormalkan nama sehingga cocok dengan catatan (lihat BE-002).
- 4 catatan tanpa berkas: `2026_07_30_1042xx_2026_xx_xx_00000N_refactor_*` (jejak migration lama yang sudah dilebur ke baseline). Lihat DB-002.
- Migration pada database kosong: terbukti berjalan setiap kali suite test dimulai (`bimbel_test` dikosongkan lalu migrate + seed),
  tetapi 25 test gagal pada run ini (BE-001), jadi bukti ini hanya untuk "migrate berhasil", bukan "perilaku benar".
- Perbandingan kolom model Eloquent ↔ skema aktual: **NOT TESTED** (fase 2).

## Volume data dev (jumlah baris saja)
`master.users` 5 (satu per role), students/parents/tentors/classes/schedules/exams/leads masing-masing 1, invoices 0, payments 0,
payrolls 0, attendances 0, `personal_access_tokens` 235, `public.backups` 1.
Statistik `pg_stat_user_tables.n_live_tup` bernilai 0 untuk semua tabel (belum ada ANALYZE); jangan dipakai sebagai ukuran.
Karena data nyaris kosong, evaluasi performa/EXPLAIN pada data ini **tidak bermakna**.

## Temuan DB-
DB-001 (LOW), DB-002 (INFO), DB-003 (INFO), DB-004 (INFO), DB-005 (INFO). Lihat BACKEND_FINDINGS.md.
