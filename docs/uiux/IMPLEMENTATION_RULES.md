# Implementation Rules — UI/UX

## Mode kerja
- Audit awal wajib read-only.
- Implementasi bertahap dan terukur.
- Perubahan besar perlu persetujuan setelah rencana disampaikan.
- Gunakan branch/commit terpisah jika workflow Git tersedia.
- Jangan menimpa perubahan lokal pengguna.

## Lindungi fungsi
Jangan mengubah API endpoint/method/payload/response, auth/token lifecycle, backend authorization, business rules, database schema/migrations, atau alur CRUD sebagai bagian redesign.

## Keamanan
- Jangan membaca/menampilkan `.env`, secret, token, private key, atau kredensial.
- Jangan menyalin data pribadi ke laporan.
- Gunakan data sintetis untuk screenshot bila data asli mengandung informasi pribadi.
- Jangan mengirim data aplikasi ke layanan eksternal tanpa izin.

## Perintah berisiko
Jangan jalankan tanpa persetujuan eksplisit: `migrate:fresh`, `db:wipe`, `DROP TABLE`, `TRUNCATE`, reset database, penghapusan massal data/file.

## Kualitas kode
Ikuti konvensi project. Reuse komponen secara proporsional. Hindari duplikasi styling, refactor tidak terkait, dan dependency baru tanpa alasan. Jelaskan alasan dan alternatif jika dependency baru diperlukan.

## Pengujian
Jalankan lint/test/build yang tersedia dan aman. Uji runtime jika memungkinkan, per role dan viewport. Catat pengujian yang tidak dapat dilakukan. Build sukses bukan bukti semua alur bisnis berfungsi.
