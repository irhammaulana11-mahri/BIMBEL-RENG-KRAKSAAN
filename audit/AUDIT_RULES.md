# Aturan Bersama Audit AI Agent

## Mode dan keselamatan
1. Tahap audit awal **read-only**. Jangan mengubah source code, konfigurasi, migration, schema, data, dependency, atau permission.
2. Jangan menjalankan operasi destruktif: `migrate:fresh`, `db:wipe`, `DROP`, `TRUNCATE`, reset database, penghapusan massal, atau test yang memodifikasi data penting.
3. Gunakan environment lokal/staging dan data dummy. Jangan menguji pada production.
4. Jangan membaca, menyalin, mencetak, atau menyimpan rahasia dari `.env`, credential, token, private key, atau data pribadi. Catat hanya apakah pengelolaannya aman.
5. Jangan mengirim source code atau data proyek ke layanan eksternal lain tanpa izin.
6. Jangan melakukan penetration test aktif, load test berat, atau fuzzing destruktif tanpa persetujuan eksplisit.

## Bukti dan status
- Setiap temuan harus memiliki ID, lokasi file/route/tabel, bukti yang tidak sensitif, dampak, langkah reproduksi bila aman, dan rekomendasi.
- Jangan mengarang hasil. Jika tidak bisa menjalankan tes, tandai `NOT TESTED` atau `BLOCKED`.
- `PASS` berarti pemeriksaan benar-benar dilakukan dan lulus; bukan sekadar kode terlihat benar.
- Pisahkan static review, automated test, dan runtime test.
- Hindari klaim “aman sepenuhnya”. Jelaskan cakupan dan keterbatasan audit.

## Prioritas
- `CRITICAL`: risiko langsung kebocoran data, pengambilalihan akun, kehilangan/korupsi data, atau bypass akses luas.
- `HIGH`: kerentanan serius atau kegagalan fungsi inti.
- `MEDIUM`: masalah berdampak terbatas atau reliabilitas/performa penting.
- `LOW`: masalah minor, maintainability, atau peningkatan.
- `INFO`: catatan tanpa tindakan wajib.

## Alur kerja
1. Inventarisasi proyek.
2. Susun cakupan dan daftar pemeriksaan.
3. Audit per modul tanpa mengulang pembacaan yang tidak perlu.
4. Catat hasil segera ke file progres dan temuan.
5. Jangan memperbaiki saat audit awal.
6. Setelah laporan awal disetujui, buat remediation plan.
7. Perbaikan dilakukan melalui branch Git dan perubahan kecil.
8. Jalankan regression test setelah perubahan.
9. Tutup temuan hanya dengan bukti retest.

## Privasi laporan
- Gunakan UUID/ID dummy atau samarkan data.
- Jangan masukkan nama, nomor telepon, alamat, tanggal lahir, password, token, atau informasi pribadi nyata.
- Jangan menyertakan dump database atau response yang berisi data pribadi.

## Konvensi status
`NOT STARTED`, `IN PROGRESS`, `PASS`, `FAIL`, `WARNING`, `BLOCKED`, `RETEST`, `CLOSED`.

## Format temuan
Gunakan template di `frontend/*_FINDINGS.md` atau `backend/*_FINDINGS.md`.
