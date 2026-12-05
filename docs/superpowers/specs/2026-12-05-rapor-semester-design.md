# Rekap Bulanan dan Rapor Semester

Tanggal: 5 Desember 2026. Status: **menunggu persetujuan**.

## Tujuan

- **Rapor** hanya terbit tiap semester.
- Tiap bulan ada **rekap pembelajaran**: kehadiran, materi, penilaian ujian/quiz bila ada, dan catatan tentor.
- Rekomendasi AI dihapus karena tidak berjalan, diganti **template tumbuh kembang**.

Rancangan ini menggantikan keputusan "rapor bulanan per siswa per kelas" di `CLAUDE.md`.

## Di luar lingkup

- Tugas (rumah) dan penilaiannya. Menyusul.
- Penanda jenis "Ujian" atau "Quiz". Keduanya tetap satu jenis dan dikenali dari judulnya.
- Layar pengubah template di web.
- Portal Admin di Android.
- PDF atau cetak rapor.

## Pendekatan

| | Cara | Untung | Rugi |
|---|---|---|---|
| **A (dipilih)** | Tabel `academic.progress_reports` diberi penanda bulanan/semester | Terbit, tarik, notifikasi, dan pembekuan angka yang sudah diuji dipakai ulang | Migrasi menyentuh tabel yang sudah berisi data |
| B | Tabel baru khusus rapor semester | Data lama tidak tersentuh | Logika terbit dan notifikasi menjadi dua salinan |

## Rekap bulanan

- Dihitung langsung, tanpa draft dan tanpa terbit.
- Per siswa per kelas per bulan: kehadiran; per mapel daftar pertemuan dan materi/aktivitasnya;
  nilai ujian/quiz yang sudah dinilai; catatan tentor.
- Admin, orang tua, dan siswa dapat melihatnya. Bulan berjalan diberi keterangan "Sementara".
- Essay yang belum dinilai ditandai "menunggu penilaian", nilainya belum dihitung.
- Tidak ada rekomendasi maupun catatan bimbel di rekap bulanan.
- Tidak ada notifikasi.

## Rapor semester

- Semester Ganjil: Juli sampai Desember. Genap: Januari sampai Juni.
- Per siswa per kelas per semester. Status Draft atau Terbit.
- Draft dihitung langsung dari absensi dan nilai enam bulan; saat terbit dibekukan.
- Isi: kehadiran, nilai per mapel, daftar ujian/quiz, ringkasan per bulan, catatan tentor tiap bulan
  yang dikelompokkan per mapel, rekomendasi perkembangan, dan catatan bimbel.
- Boleh diterbitkan sebelum semester berakhir, dengan peringatan.
- Aturan yang sudah ada tetap berlaku: rapor tanpa data dilewati, siswa yang keluar kelas tetap masuk
  bila punya data, kelengkapan ditandai, orang tua dan siswa diberi notifikasi, bisa ditarik ke draft.
- Orang tua dan siswa hanya melihat rapor yang terbit.

## Catatan tentor

Tetap diisi per bulan per mapel. Terkunci hanya bila rapor semester yang mencakup bulan itu sudah terbit
(atau rapor bulanan lama bulan itu pernah terbit).

## Template tumbuh kembang (pengganti AI)

- Lima kelompok: TK, SD 1–3, SD 4–6, SMP, SMA, dipilih dari jenjang siswa (bila kosong, jenjang kelas).
- Template mengisi **saran belajar**, **saran pendampingan di rumah**, dan **catatan tumbuh kembang**.
- **Ringkasan**, **kekuatan**, dan **area yang dikembangkan** ditulis Admin sendiri, karena bergantung
  pada anaknya, bukan pada usianya.
- Tombol "Isi dari template" tidak menimpa isian yang sudah ada tanpa konfirmasi. Tidak ada yang
  tersimpan atau terbit sebelum Admin menyimpan.
- Bila jenjang tidak diketahui, rekomendasi diisi manual.
- Isi awal diambil dari [`docs/PANDUAN-TUMBUH-KEMBANG.md`](../../PANDUAN-TUMBUH-KEMBANG.md) dan disimpan
  di satu berkas konfigurasi API. Perubahan teks dilakukan lewat berkas itu.
- Keterangan di rapor: disusun oleh bimbel.

**Perhatian:** panduan tersebut masih draf yang belum diperiksa psikolog atau guru BK. Dengan rancangan
ini, teksnya akan dibaca orang tua. Disarankan diperiksa sebelum rapor semester pertama diterbitkan.

## Penghapusan AI

Layanan dan rute pembuatan rekomendasi, paket `anthropic-ai/sdk`, pengaturan `ANTHROPIC_API_KEY`,
tombol di web, kalimat tentang AI di Kebijakan Privasi, serta penyebutannya di dokumen.
Rekomendasi yang sudah tersimpan tidak dihapus.

## Data lama

- Rapor bulanan yang pernah terbit tetap bisa dibuka sebagai **arsip** oleh Admin, orang tua, dan siswa.
  Angkanya tidak berubah.
- Draft bulanan lama tidak dipakai lagi dan tidak dihapus.
- Catatan tentor tidak berubah.

## Tampilan

**Admin, menu Rapor** menjadi dua tab: *Rekap Bulanan* (daftar dan detail, hanya baca) dan
*Rapor Semester* (daftar, terbitkan, detail).

**Detail rapor semester** memakai dua tab:

```
 Nama · Kelas · Semester Ganjil 2026/2027        [Draft]  ✕
 [ Lengkapi (2) ]  [ Pratinjau untuk orang tua ]
 ──────────────────────────────────────────────────────────
 Perlu dicek
 Rekomendasi perkembangan        [Isi dari template]
 Catatan bimbel
 ──────────────────────────────────────────────────────────
 2 hal belum lengkap          [Simpan]  [Terbitkan Rapor]
```

**Saringan Admin** bertingkat: jenjang, lalu kelas, lalu mata pelajaran. Mata pelajaran hanya di *Rekap Bulanan*
(aktif setelah kelas dipilih) dan angka di tabel serta kartu dihitung untuk mapel itu; detail tetap seluruh mapel.
*Rapor Semester* cukup jenjang dan kelas karena rapor mencakup semua mapel. (Tambahan, disetujui 5 Desember.)

Sekaligus memperbaiki temuan peninjauan tampilan: konfirmasi sebelum menutup bila belum disimpan; dialog
yang bisa dipakai dengan keyboard dan pembaca layar; teks abu-abu dipertegas; tanggal "2 Des 2026";
grafik batang tanpa nama dihapus; mata pelajaran diringkas; satu tombol Simpan; kotak rekomendasi hanya
terbuka saat disunting.

**Orang tua dan siswa** (web dan Android): *Rekap Bulanan*, *Rapor Semester*, dan *Arsip* bila ada.

## Batasan teknis

- Test API hanya di database `bimbel_test`.
- Migrasi harus bisa dijalankan di database berisi data tanpa menghapus baris.
- Aplikasi Android lama masih memanggil alamat rapor yang ada; APK perlu dibangun ulang bersama
  pembaruan server.
- Bahasa Indonesia untuk kode domain, komentar, dan teks.

## Urutan pengerjaan

Tiap tahap diuji dan dilaporkan sebelum lanjut, di cabang kerja, commit hanya bila diminta.

1. API: migrasi, rekap bulanan, rapor semester, template, penghapusan AI.
2. Web Admin.
3. Web orang tua dan siswa.
4. Android, lalu pembaruan `CLAUDE.md` dan dokumen pemasangan.

Server dipasang setelah keempat tahap selesai, karena tahap 1 mengubah API yang dipakai web dan Android lama.

## Diserahkan ke pelaksana

Bentuk kolom penanda semester beserta kunci uniknya, bentuk alamat API baru, dan pembagian komponen.
