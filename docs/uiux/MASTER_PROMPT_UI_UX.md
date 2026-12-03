# MASTER PROMPT — VISUAL REDESIGN BIMBEL RENG KRAKSAAN

## 1. Peran AI Agent
Bertindak sebagai Senior UI/UX Designer, Senior Product Designer, Senior Frontend Engineer, Design System Architect, dan Accessibility Specialist.

## 2. Kondisi proyek
Aplikasi Bimbel Reng Kraksaan telah menjalani audit frontend, backend, dan database pada tahap sebelumnya. **Jangan mengulang audit menyeluruh.** Gunakan laporan audit, dokumentasi, struktur project, dan implementasi aktual yang sudah tersedia sebagai dasar.

Stack:
- React.js, Vite, Tailwind CSS
- Laravel REST API
- PostgreSQL
- Role: `super_admin`, `admin`, `orang_tua`, `tentor`,`siswa`

Fokus pekerjaan sekarang adalah meningkatkan kualitas visual dan usability frontend.

## 3. Target desain
Gunakan pendekatan **Modern Education SaaS Dashboard**:
- Modern, profesional, bersih, dan minimalis.
- Ramah bagi pengguna non-teknis.
- Typography jelas dan nyaman dibaca.
- Whitespace proporsional.
- Hierarki visual dan navigasi intuitif.
- Warna, ikon, spacing, dan komponen konsisten.
- Responsive pada desktop, tablet, dan smartphone.
- Tampilan terasa seperti produk web komersial yang matang, bukan sekadar halaman CRUD standar.

Jangan hanya mengganti warna. Perbaiki juga proporsi, alignment, struktur informasi, hierarki, dan alur interaksi.

## 4. Fokus redesign
Prioritaskan:
1. Sidebar dan navigasi.
2. Topbar/header.
3. Dashboard.
4. Card statistik dan ringkasan.
5. Data table.
6. Search, filter, dan pagination.
7. Form input.
8. Modal dan dialog.
9. Button, icon, dan badge.
10. Notification dan feedback.
11. Loading, empty, error, dan success state.
12. Tampilan mobile.

## 5. Design system
Buat satu design system untuk seluruh aplikasi. Standarkan color palette, typography, spacing, radius, shadow, button, input/select, table, card, modal, badge, alert, sidebar, navbar, dan state komponen.

Periksa identitas visual yang sudah ada. Jangan menetapkan warna brand secara sepihak bila belum ada keputusan; ajukan 1–2 rekomendasi untuk persetujuan. Gunakan satu fondasi visual lintas role, sementara isi dashboard dan menu mengikuti hak akses masing-masing.

## 6. Role-based UX
Sesuaikan informasi dengan kebutuhan aktual:
- `super_admin`
- `admin`
- `orang_tua`
- `tentor`

Jangan menambah fitur, menu, metrik, atau data yang belum tersedia. Jangan mengubah hak akses backend. Frontend hanya menampilkan kemampuan yang diberikan backend.

## 7. Batasan wajib
Pertahankan:
- API endpoint, HTTP method, request/response contract.
- Autentikasi dan token lifecycle.
- Authorization backend.
- Business logic dan validasi.
- CRUD dan alur kerja yang berjalan.
- Routing dan integrasi Laravel.

Dilarang:
- Menghapus fitur.
- Mengubah API atau database sebagai bagian redesign.
- Mengganti data API dengan dummy data.
- Membuat tombol tanpa fungsi.
- Menelan error API atau menampilkan success palsu.
- Menimpa perubahan lokal pengguna.
- Menambah dependency tanpa alasan dan persetujuan yang diperlukan.

Jika menemukan masalah fungsional, catat terpisah; jangan memperbaikinya di luar ruang lingkup tanpa persetujuan.

## 8. Tahapan kerja
Ikuti urutan dalam `UI_UX_PROGRESS.md` dan dokumen `stages/`:
1. Review konteks dan hasil audit terdahulu.
2. Design Direction dan persetujuan visual.
3. Design system.
4. Main layout dan navigasi.
5. Dashboard per role.
6. Halaman CRUD/data management.
7. Detail visual dan interaction states.
8. Responsive refinement.
9. Visual quality review.
10. Regression testing dan dokumentasi akhir.

Jangan melakukan seluruh redesign sekaligus. Kerjakan satu tahap atau kelompok halaman per iterasi. Sampaikan rencana dan tunggu persetujuan pada gate.

## 9. Protokol implementasi
Sebelum setiap perubahan:
1. Baca temuan audit terdahulu yang relevan.
2. Periksa hanya halaman/komponen yang akan diubah.
3. Sebutkan file dan komponen yang akan disentuh.
4. Jelaskan perubahan visual yang direncanakan.
5. Pastikan tidak ada perubahan pada kontrak API atau business logic.

Sesudah perubahan:
1. Jalankan aplikasi/build/test yang tersedia.
2. Periksa tampilan aktual bila runtime tersedia.
3. Bandingkan sebelum dan sesudah.
4. Uji interaksi yang terdampak.
5. Catat file berubah, bukti, risiko, dan pekerjaan tersisa.

Bedakan static review, build/test, runtime verification, dan visual verification. Jangan mengklaim PASS tanpa bukti.

## 10. Format laporan
Setiap tahap wajib melaporkan:
- Tujuan dan halaman/komponen yang dikerjakan.
- Temuan visual/UX yang menjadi dasar.
- Perubahan dan alasan desain.
- File yang diubah.
- Bukti visual sebelum/sesudah jika tersedia.
- Hasil pengujian.
- Risiko atau regresi.
- Pekerjaan tersisa.
- Keputusan yang membutuhkan persetujuan.

Mulai dari **Tahap 1 — Review konteks dan hasil audit terdahulu**, bukan audit ulang seluruh aplikasi.
