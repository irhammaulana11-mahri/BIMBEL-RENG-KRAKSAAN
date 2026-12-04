# Skenario UAT (uji terima pengguna)

Daftar uji yang dijalankan **sambil operasional**, dengan data nyata. Isi kolom **Hasil** dengan `OK`, `GAGAL`,
atau `LEWAT` saat kejadiannya benar-benar berlangsung.

> Disusun dari rute dan aturan di kode; belum pernah dijalankan sebagai skenario utuh. Bila nama tombol atau
> urutan di layar berbeda, catat sebagai temuan.

Kolom **Di**: `W` = web, `A` = aplikasi Android. Bila keduanya, coba dua-duanya.

## Aturan saat menguji dengan data nyata

> **Jangan memulihkan backup untuk membersihkan data uji.** Pemulihan menghapus semua yang masuk sesudah backup,
> termasuk tagihan, pembayaran, dan absensi asli.

1. Tagihan, pembayaran, honor, dan pengeluaran **hanya dari transaksi asli**. Jangan membuat data karangan di
   keuangan: tidak dirancang untuk dihapus.
2. Skenario bertanda **†** hanya dicentang bila kejadiannya memang ada (misalnya benar-benar ada salah catat).
   Jangan direka. Bila belum terjadi, isi `LEWAT`.
3. Skenario penolakan (kata "ditolak" pada hasil) boleh dicoba kapan saja. Bila ternyata **diterima**, hentikan,
   catat apa yang berubah, dan jangan lanjutkan di data itu.
4. Untuk login salah, nonaktif akun, dan reset password, pakai **akun uji sendiri** (tanpa kelas, agar tidak ikut
   ditagih), bukan akun orang tua, siswa, atau tentor asli. Nonaktifkan akun uji setelah selesai.
5. Pada siklus pertama, **cocokkan tagihan dan honor dengan hitungan manual** sebelum diumumkan atau ditransfer.
6. Pastikan backup terjadwal berjalan (menu **Backup & Pemulihan**) sebelum mulai.
7. Catat versi yang dipakai: `git log --oneline -1` di server, dan nomor versi APK.

## Urutan pengerjaan

Skenario saling bergantung. Kerjakan dengan urutan ini:

| Tahap | Skenario |
|---|---|
| 1. Data dasar dan akun | UM-01 s.d. UM-06, ADM-01 s.d. ADM-06 |
| 2. Belajar-mengajar | TEN-01 s.d. TEN-08, SIS-01 s.d. SIS-03, ORT-01 s.d. ORT-04, ADM-07 |
| 3. Ujian | ADM-08, SIS-04 s.d. SIS-07, TEN-09, ORT-05 |
| 4. Tagihan dan pembayaran | ADM-09, ORT-06 s.d. ORT-09, ADM-10 s.d. ADM-12 |
| 5. Koreksi, honor, rapor | TEN-10 s.d. TEN-13, ADM-13 s.d. ADM-18, SIS-08, ORT-10 |
| 6. Sisanya | ADM-19 s.d. ADM-23, UM-07 s.d. UM-09, bagian Hak akses |

Bagian Hak akses dan UM-02 aman dikerjakan paling awal. Pada tahap 5, TEN-12 dan TEN-13 dikerjakan sesudah ADM-15.

Tahap mengikuti jalannya operasional: tahap 4 pada penagihan pertama, tahap 5 pada akhir bulan pertama.

## Umum dan situs publik

| ID | Di | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| UM-01 | W | Buka beranda di HP dan komputer | Tampil rapi, tombol "Daftar Sekarang" terlihat tanpa menggulir | |
| UM-02 | W A | Login tiap peran dengan password benar, lalu logout | Masuk ke portal sesuai peran; setelah logout halaman portal tidak bisa dibuka | OK (4 Des 2026; lihat catatan) |
| UM-03 | W A | Login 6 kali dengan password salah | Setelah 5 kali gagal ditolak sementara; bisa lagi sekitar 1 menit kemudian | |
| UM-04 | W | Isi formulir pendaftaran calon siswa di `/register` | Terkirim; muncul di menu **Calon Siswa** admin | |
| UM-05 | W | Buka daftar dan detail artikel serta kegiatan, `/privasi`, dan alamat yang tidak ada | Isi tampil dengan gambar; alamat salah menampilkan halaman 404 | |
| UM-06 | W | Buka `/unduh` di HP, unduh dan pasang APK | APK terpasang dan bisa login | OK (4 Des 2026) |
| UM-07 | W A | Ganti password sendiri, logout, login lagi | Password lama ditolak, yang baru diterima | |
| UM-08 | W A | Biarkan login lebih dari 12 jam, lalu buka halaman | Diminta login ulang | |
| UM-09 | A | Matikan internet, buka beberapa halaman, nyalakan lagi | Ada pesan gagal yang jelas, tidak keluar paksa; setelah tersambung data tampil | |

Catatan UM-02 (dilaporkan pemilik): login empat peran di Android dan pengalihan setelah logout di web berhasil.
Logout lalu tombol kembali di Android diuji dengan admin pada APK 0.2.1+3: tetap di halaman login. Pada 0.2.0+2
sempat dilaporkan portal muncul lagi; tidak bisa direproduksi, penyebabnya belum diketahui.

## Admin

### Data dasar

| ID | Di | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| ADM-01 | W | Isi jenjang, mata pelajaran, dan lokasi (dengan titik koordinat) | Tersimpan dan bisa dipilih di formulir lain | |
| ADM-02 | W | Tambah tentor beserta mapel dan tarifnya | Tentor muncul; akunnya bisa login | |
| ADM-03 | W | Ubah status calon siswa **asli** menjadi *Contacted*, lalu konversi (kiriman uji UM-04 dihapus saja) | Akun orang tua dan data siswa dibuat; password sementara tampil. Konversi sebelum *Contacted* ditolak | |
| ADM-04 | W | Buat akun orang tua kedua dan akun login siswa dari menu **Akun Pengguna** / **Siswa** | Akun bisa login | |
| ADM-05 | W | Buat kelas: mapel, tentor, siswa, lalu jadwal lewat wizard | Sesi terbentuk sesuai pola; bentrok jadwal tentor ditolak atau diperingatkan | |
| ADM-06 | W | Tambah modul/materi berupa berkas, dan atur paket atau aturan tarif | Materi tersimpan; tarif berlaku untuk kelas yang dimaksud | |

### Operasional

| ID | Di | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| ADM-07 | W A | Setujui satu pengajuan pindah jadwal dan tolak satu pengajuan lokasi | Jadwal berubah sesuai persetujuan; pengaju mendapat notifikasi | |
| ADM-08 | W | Buat ujian dengan soal pilihan ganda dan essay, terbitkan. Coba juga terbitkan ujian tanpa soal | Ujian terbit; yang tanpa soal ditolak | |
| ADM-09 | W | Pratinjau lalu terbitkan tagihan bulan berjalan; terbitkan sekali lagi | Satu tagihan per siswa per kelas per bulan; nominal sesuai tarif; tidak ada tagihan ganda | |
| ADM-10 | W A | Verifikasi bukti bayar dari ORT-07: setujui satu, tolak satu | Status tagihan berubah benar; orang tua melihat hasilnya | |
| ADM-11 † | W A | Catat pembayaran tunai sebagian, lalu sisanya | Status menjadi sebagian lalu lunas; PDF tagihan menunjukkan angka yang sama | |
| ADM-12 † | W | Batalkan (reversal) satu pembayaran yang sudah disetujui | Wajib alasan; persetujuan meminta password ulang; tagihan kembali belum lunas; orang tua diberi tahu | |
| ADM-13 | W | Ubah absensi siswa pada sesi yang tagihannya sudah terbit | Ditolak dan diarahkan ke pengajuan koreksi | |
| ADM-14 † | W A | Setujui koreksi absensi dari TEN-10 | Meminta password dan alasan; dampak ke tagihan/honor tampil sebelum disetujui; tagihan lama tidak diubah, penyesuaian dicatat terpisah | |
| ADM-15 | W | Susun honor bulan berjalan, setujui, lalu catat transfer. Coba transfer tanpa nomor referensi atau bukti | Tiga langkah terpisah; persetujuan meminta password dan alasan; transfer tanpa referensi/bukti ditolak | |
| ADM-16 | W | Catat pengeluaran operasional, buka **Arus Kas** | Pemasukan, pengeluaran, dan saldo cocok dengan hitungan manual | |
| ADM-17 | W | Isi catatan umum rapor, lalu terbitkan | Sebelum terbit tidak terlihat orang tua/siswa; sesudah terbit terlihat | |
| ADM-18 † | W | Setelah rapor terbit, ubah data yang memengaruhinya | Angka rapor terbit tidak berubah | |

### Pengaturan dan website

| ID | Di | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| ADM-19 | W | Ubah profil lembaga, banner, artikel (dengan gambar), FAQ, testimoni | Perubahan tampil di situs publik | |
| ADM-20 | W | Nonaktifkan satu akun uji yang sedang login, lalu aktifkan lagi | Akses langsung terputus; login ditolak selama nonaktif | |
| ADM-21 | W | Reset password akun uji | Password sementara tampil; sesi lama pengguna keluar | |
| ADM-22 | W | Buat backup, unduh, jalankan verifikasi | Berkas terunduh; verifikasi lulus; penjadwal tercatat aktif | |
| ADM-23 | W A | Cocokkan angka dashboard dengan hitungan manual | Jumlah siswa, sesi, pemasukan, dan piutang cocok | |

## Tentor

| ID | Di | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| TEN-01 | W A | Buka dashboard dan jadwal | Hanya sesi milik sendiri | |
| TEN-02 | A W | Mulai sesi dengan izin lokasi **ditolak** | Ditolak dengan pesan untuk mengaktifkan GPS | |
| TEN-03 | A W | Mulai sesi di lokasi yang benar | Absen masuk tercatat beserta lokasi | |
| TEN-04 † | A | Sesi yang dimulai dari luar lokasi | Tetap tercatat, dengan keterangan di luar lokasi; admin melihat keterangan itu | |
| TEN-05 | W A | Isi absensi siswa dan aktivitas sesi (materi, latihan, ujian) | Tersimpan; siswa melihat aktivitasnya | |
| TEN-06 | A W | Akhiri sesi | Absen pulang tercatat; sesi selesai dan tidak bisa dibuka lagi | |
| TEN-07 | W A | Ajukan pindah jadwal untuk sesi mendatang, lalu batalkan; ajukan lagi | Pengajuan tampil di admin; yang dibatalkan tidak bisa disetujui | |
| TEN-08 | W A | Ajukan lokasi les sementara | Tampil di admin untuk diputuskan | |
| TEN-09 | W A | Nilai jawaban essay; coba isi nilai di atas maksimum | Nilai tersimpan; di atas maksimum ditolak | |
| TEN-10 † | W A | Ajukan koreksi absensi untuk sesi yang sudah terkunci, tanpa lalu dengan alasan | Tanpa alasan ditolak; dengan alasan berstatus menunggu | |
| TEN-11 | W A | Isi catatan perkembangan siswa | Muncul di rapor setelah diterbitkan | |
| TEN-12 | W A | Buka **Honor Saya**, unduh slip, lihat bukti transfer | Sesi dan nominal sesuai sesi yang diajar | |
| TEN-13 † | W A | Laporkan satu transfer tidak sesuai; konfirmasi diterima pada transfer lain (atau sesudah masalahnya beres) | Tercatat; admin diberi tahu bila dilaporkan tidak sesuai | |

## Orang tua

| ID | Di | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| ORT-01 | W A | Buka dashboard dan jadwal | Hanya anak sendiri | |
| ORT-02 | W A | Daftarkan anak baru; admin menyetujui | Password sementara anak muncul di notifikasi orang tua; setelah anak login, password itu hilang dari notifikasi | |
| ORT-03 | W A | Ajukan pindah jadwal, lalu batalkan; ajukan lagi | Status pengajuan terlihat dan berubah setelah diputuskan admin | |
| ORT-04 | W A | Ajukan lokasi les sementara dengan titik lokasi | Terkirim dan tampil di admin | |
| ORT-05 | W A | Lihat hasil ujian anak | Nilai tampil hanya setelah semua essay dinilai | |
| ORT-06 | W A | Lihat tagihan dan unduh PDF | Rincian dan total benar | |
| ORT-07 | W A | Unggah bukti transfer (JPG/PNG/WEBP/PDF, maks. 5 MB). Coba juga berkas besar atau jenis lain | Yang sesuai berstatus menunggu verifikasi; yang tidak sesuai ditolak dengan pesan jelas | |
| ORT-08 | W A | Unggah bukti kedua untuk tagihan yang masih menunggu | Ditolak | |
| ORT-09 | W A | Setelah ADM-10 dan ADM-11, lihat riwayat | Status, nominal, dan alasan penolakan terlihat | |
| ORT-10 | W A | Buka rapor anak sebelum dan sesudah diterbitkan | Hanya tampil setelah terbit | |

## Siswa

| ID | Di | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| SIS-01 | W A | Login pertama dengan password sementara, ganti password | Berhasil | |
| SIS-02 | W A | Buka dashboard, pembelajaran, dan detail sesi | Hanya kelas sendiri; kehadiran sesuai isian tentor | |
| SIS-03 | W A | Buka materi belajar dan berkasnya | Berkas terbuka | |
| SIS-04 | W A | Kerjakan ujian: jawab sebagian, tutup, buka lagi | Jawaban tersimpan; waktu terus berjalan | |
| SIS-05 | W A | Kumpulkan, lalu coba mengerjakan ulang | Ditolak; nilai belum tampil bila essay belum dinilai | |
| SIS-06 † | W A | Ada siswa yang waktu ujiannya habis sebelum mengumpulkan | Dikumpulkan otomatis | |
| SIS-07 | W A | Coba buka ujian terjadwal sebelum dibuka dan sesudah ditutup | Tidak bisa dikerjakan | |
| SIS-08 | W A | Buka **Rapor Saya** sesudah terbit | Angka sama dengan yang dilihat orang tua | |

## Hak akses

Semua harus ditolak atau dialihkan.

| ID | Di | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| AKS-01 | W | Siswa, orang tua, dan tentor mengetik alamat `/admin/dashboard` | Tidak bisa membuka | Ditutup pemilik (4 Des 2026) |
| AKS-02 | W | Buat satu akun admin biasa, buka `/admin/backups` | Tidak bisa membuka; menu tidak tampil | Ditutup pemilik (4 Des 2026) |
| AKS-03 | W | Orang tua kedua menyalin alamat PDF atau detail milik orang tua pertama, bila tersedia | Tidak ada data keluarga lain yang tampil | Ditutup pemilik (4 Des 2026) |
| AKS-04 | W A | Orang tua dan siswa kedua memeriksa daftar tagihan, nilai, rapor, materi | Tidak ada data siswa pertama | Ditutup pemilik (4 Des 2026) |
| AKS-05 | W | Tanpa login, buka alamat portal mana pun | Dialihkan ke halaman login | Ditutup pemilik (4 Des 2026) |

Catatan hak akses: AKS-01 s.d. AKS-05 ditutup atas keputusan pemilik; langkah uji manualnya tidak dirinci.
Bukti pendukung di tingkat API: `php artisan test tests/Feature/Security` di database uji, 93/93 lulus (4 Des 2026).
Pengalihan halaman di web tidak dicakup test tersebut.

## Catatan temuan

| ID skenario | Peran dan perangkat | Yang terjadi | Yang diharapkan | Tingkat |
|---|---|---|---|---|
| | | | | |

Tingkat: **Penghambat** (uang, absensi, atau nilai salah; data orang lain terlihat; tidak bisa login),
**Penting** (fitur gagal tetapi ada cara lain), **Ringan** (tampilan atau teks).

## Syarat lulus

- Pada siklus pertama: UM-02, ADM-09 s.d. ADM-15, dan bagian Hak akses berstatus `OK` (yang bertanda † boleh `LEWAT`).
- Tidak ada temuan **Penghambat** yang masih terbuka.
- Temuan **Penting** punya jadwal perbaikan atau cara sementara yang disepakati.

| | |
|---|---|
| Penguji | |
| Tanggal | |
| Versi web/API | |
| Versi APK | |
| Keputusan | Diterima / Ditolak |
