# Design Direction — Bimbel Reng Kraksaan

## Arah visual utama
**Modern Professional Education SaaS**: profesional, bersih, ramah, terstruktur, dan nyaman digunakan.

## Karakter desain
- Profesional tetapi tidak kaku.
- Ramah bagi pengguna non-teknis.
- Minimalis dan tidak padat.
- Fokus pada keterbacaan dan penyelesaian tugas.
- Satu identitas visual lintas role.
- Dashboard dapat berbeda berdasarkan kebutuhan role.

## Semantic color roles
| Token | Fungsi |
|---|---|
| primary | Aksi utama dan identitas visual |
| secondary | Aksi pendukung |
| background | Latar aplikasi |
| surface | Card, panel, form |
| text-primary | Teks utama |
| text-secondary | Teks pendukung |
| border | Garis pemisah |
| success | Keberhasilan |
| warning | Peringatan |
| danger | Kesalahan/tindakan berisiko |
| info | Informasi |

Periksa identitas visual yang sudah ada. Jika warna brand belum ditetapkan, ajukan rekomendasi untuk persetujuan sebelum implementasi.

## Hierarki halaman
1. Page title.
2. Deskripsi atau breadcrumb bila berguna.
3. Primary action.
4. Ringkasan informasi bila relevan.
5. Search dan filter.
6. Konten utama.
7. Pagination atau informasi tambahan.

Tidak semua halaman harus memuat semua elemen. Jangan menambahkan kartu statistik hanya untuk mengisi ruang.

## Aturan komponen
- Satu aksi utama paling menonjol per konteks.
- Aksi sekunder dibedakan secara konsisten.
- Aksi destruktif jelas dan dikonfirmasi sesuai risiko.
- Badge status selalu memiliki teks.
- Form memiliki label tetap dan error dekat field.
- Tabel memprioritaskan kolom penting.
- Dialog ringkas dan fokus.
- Loading, empty, error, dan success state memiliki pola konsisten.
- Motion singkat dan fungsional; hormati reduced motion.

## Responsive
Desktop dan mobile tidak harus memiliki susunan identik. Pertahankan prioritas informasi, keterbacaan, dan kemudahan interaksi pada setiap ukuran layar.

## Referensi
Gunakan pola umum dashboard SaaS dan education management sebagai inspirasi. Jangan menyalin mentah identitas, logo, atau layout produk lain.
