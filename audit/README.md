# Bimbel Reng Kraksaan — Pre-Production Audit

Paket dokumentasi untuk audit terpisah:
- **Gemini:** frontend React + Vite.
- **Claude:** backend Laravel + database PostgreSQL.
- **Integrasi:** pemeriksaan kontrak API dan kesiapan produksi.

## Cara menggunakan
1. Letakkan folder `audit/` ini di root repository proyek.
2. Pastikan agent bekerja pada salinan development/staging, bukan server produksi.
3. Berikan `audit/AUDIT_RULES.md` dan prompt agent yang sesuai kepada masing-masing agent.
4. Jalankan audit per modul. Agent harus memperbarui file `*_PROGRESS.md`, `*_FINDINGS.md`, dan laporan terkait.
5. Setelah audit terpisah selesai, lakukan audit integrasi.
6. Buat rencana perbaikan, lakukan perubahan melalui Git, lalu retest.
7. Isi `integration/PRODUCTION_READINESS.md` hanya berdasarkan bukti pengujian.

## Prinsip
- Audit awal bersifat read-only.
- Jangan masukkan `.env`, token, password, data pribadi siswa/orang tua, atau backup database ke laporan.
- Jangan menjalankan perintah destruktif pada database yang berisi data penting.
- Status PASS hanya boleh diberikan jika ada bukti pemeriksaan yang dapat diulang.
- Bedakan `NOT TESTED`, `PASS`, `FAIL`, `WARNING`, dan `BLOCKED`.

## Struktur
- `AUDIT_RULES.md`: aturan bersama.
- `AUDIT_CHECKLIST.md`: checklist lintas proyek.
- `frontend/`: audit Gemini.
- `backend/`: audit Claude.
- `integration/`: pencocokan hasil kedua agent dan keputusan produksi.
