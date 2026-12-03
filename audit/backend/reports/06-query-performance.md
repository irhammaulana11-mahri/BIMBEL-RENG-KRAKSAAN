# Database Report 06 — Query and Index Performance

Identifikasi query penting, pagination, N+1, scan, index yang hilang/berlebihan, dan query plan. Gunakan EXPLAIN; gunakan EXPLAIN ANALYZE hanya pada query aman di staging/test.

## Hasil
- Status: SEBAGIAN (hanya pencarian per kolom FK tanpa indeks, DB-001; N+1, join, pagination, dan query berat lain belum diperiksa)
- Tanggal: 2026-12-03. PostgreSQL 18.6 lokal, database `bimbel_test`.
- Cara: `06-fk-index-bench.php`. Tiap tabel disalin menjadi tabel sementara (beserta indeksnya), diisi data dummy dengan perkiraan
  longgar untuk ±5 tahun, lalu `EXPLAIN ANALYZE` `SELECT * ... WHERE kolom = nilai` (median 5 kali) tanpa dan dengan indeks. Tidak ada data permanen.
- Keterbatasan: sebaran seragam, data di cache memori, satu pencarian sederhana (bukan join atau `DELETE` induk), angka bergantung mesin.
- Jumlah FK tanpa indeks kolom awal sekarang 51 (sebelumnya 55 pada audit awal; skema berubah sejak itu, antara lain constraint unik DB-006).

Yang tanpa indeks memakan 1 ms atau lebih (sisanya di bawah 1 ms):

| Kolom | Baris dummy | Tanpa indeks | Dengan indeks | Pemakaian di aplikasi |
|---|---|---|---|---|
| `logs.activity_logs.user_id` | 500.000 | 33,6 ms | 0,06 ms | Tabel hanya ditulis (2 tempat), tidak pernah dibaca |
| `academic.attendances.student_id`, `.schedule_id` | 200.000 | ±21 ms | <0,2 ms | Tabel lama; tidak ada model atau query (absensi memakai `student_attendances`) |
| `finance.invoice_items.fee_rule_id` | 60.000 | 9,8 ms | 0,05 ms | Pemeriksaan FK saat aturan tarif dihapus (jarang) |
| `finance.payments.received_by` | 35.000 | 7,4 ms | 0,02 ms | Tidak dicari per kolom ini; pemeriksaan FK saat akun dihapus |
| `finance.invoices.adjusts_invoice_id` | 30.000 | 5,3 ms | 0,02 ms | Tidak dicari per kolom ini |
| `academic.progress_report_notes.subject_id`, `.tentor_id` | 40.000 | ±3-4 ms | ±0,3 ms | Rapor difilter per kelas, periode, dan siswa |
| `finance.payroll_details.adjustment_id`, `.fee_rule_id` | 25.000 | ±2 ms | <0,1 ms | Jarang |
| `academic.progress_reports.class_id` | 20.000 | 1,0 ms | 0,02 ms | Dipakai bersama periode dan daftar siswa |

**Kesimpulan:** pada ukuran ini tidak ada pencarian yang memerlukan indeks tambahan. Usulan auditor: tutup DB-001 tanpa migration,
dan ukur ulang bila ada tabel yang jauh melampaui perkiraan atau halaman terasa lambat. Disetujui pemilik 2026-12-04: DB-001 CLOSED.
- Catatan terpisah: `academic.attendances` tampaknya sisa skema lama yang tidak dipakai (belum dibuktikan kosong di server).
