# Paket Prompt Visual Redesign — Bimbel Reng Kraksaan

Paket ini adalah revisi dari paket UI/UX sebelumnya. **Audit frontend, backend, dan database telah dilakukan pada tahap terdahulu.** Karena itu, pekerjaan dalam paket ini berfokus pada perbaikan tampilan dan pengalaman pengguna, bukan mengulang audit menyeluruh.

## Konteks aplikasi
- Frontend: React.js, Vite, Tailwind CSS
- Backend: Laravel REST API
- Database: PostgreSQL
- Role: `super_admin`, `admin`, `orang_tua`, `tentor`

## Tujuan
Menghasilkan tampilan Modern Education SaaS yang profesional, bersih, ramah, konsisten, responsif, dan mudah digunakan, tanpa merusak fungsi yang sudah berjalan.

## Isi paket
- `MASTER_PROMPT_UI_UX.md`: instruksi utama visual redesign.
- `DESIGN_DIRECTION.md`: arah visual dan design system.
- `IMPLEMENTATION_RULES.md`: batasan perubahan dan perlindungan fungsi.
- `UI_UX_AUDIT_CHECKLIST.md`: checklist visual terarah, bukan audit sistem ulang.
- `UI_UX_PROGRESS.md`: tracker tahapan redesign.
- `UI_UX_FINDINGS.md`: register temuan visual/UX.
- `prompts/`: prompt implementasi dan review.
- `stages/`: detail tahapan kerja.

## Cara penggunaan
1. Tempatkan folder `uiux/` di root repository frontend atau dokumentasi proyek.
2. Pastikan AI Agent membaca hasil audit terdahulu dan dokumen di folder ini.
3. Jalankan prompt sesuai urutan di `UI_UX_PROGRESS.md`.
4. Mulai dari review hasil audit dan Design Direction. Jangan mengulang audit seluruh aplikasi.
5. Terapkan redesign bertahap, satu kelompok komponen/halaman pada satu waktu.
6. Minta persetujuan pada gate yang ditentukan.
7. Catat file berubah, bukti visual, dan hasil regression test.

## Batasan
Jangan mengubah API contract, autentikasi, otorisasi backend, business logic, validasi backend, database, atau fitur CRUD. Jika menemukan masalah fungsional, catat terpisah dan minta persetujuan.

## Status akhir
Status yang digunakan hanya untuk ruang lingkup visual redesign:
- `NOT READY`
- `READY WITH CONDITIONS`
- `READY`

Status ini bukan sertifikasi keamanan maupun persetujuan Go-Live keseluruhan.
