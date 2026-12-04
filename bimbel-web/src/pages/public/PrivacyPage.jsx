import { useEffect, useState } from "react";
import PageMeta from "@/components/layout/PageMeta";
import { getCompanyProfile } from "@/services/public/websiteService";

// Isi mengikuti data yang benar-benar diproses aplikasi. Ubah halaman ini bila itu berubah
// (mis. memasang analytics atau layanan pihak ketiga baru), lalu perbarui tanggalnya.
const BERLAKU = "4 Desember 2026";

const BAGIAN = [
  {
    judul: "Data yang kami kumpulkan",
    butir: [
      "Formulir pendaftaran: nama orang tua, nomor telepon, email, nama calon siswa, jenjang, paket yang dipilih, dan catatan.",
      "Akun: nama, email, nomor telepon, dan kata sandi (disimpan dalam bentuk acak yang tidak dapat dibaca kembali).",
      "Siswa: NIS, nama, jenis kelamin, tanggal lahir, sekolah, kelas, dan foto.",
      "Orang tua: nama, pekerjaan, hubungan dengan siswa, alamat, dan titik lokasi rumah untuk layanan home visit.",
      "Tentor: NIK, jenis kelamin, tanggal lahir, alamat, titik lokasi rumah, pendidikan, dan foto.",
      "Kegiatan belajar: jadwal, absensi, jawaban dan nilai ujian, catatan tentor, dan rapor.",
      "Keuangan: tagihan, pembayaran, bukti transfer yang diunggah, dan honor tentor.",
      "Lokasi tentor saat absen datang dan pulang. Lokasi tidak dipantau terus-menerus.",
      "Catatan teknis: alamat IP dan waktu untuk keamanan serta jejak audit.",
    ],
  },
  {
    judul: "Untuk apa data dipakai",
    butir: [
      "Memproses pendaftaran dan menghubungi pendaftar.",
      "Menjalankan kegiatan belajar, absensi, ujian, dan rapor.",
      "Menghitung tagihan dan honor serta memverifikasi pembayaran.",
      "Menjaga keamanan akun dan mencegah penyalahgunaan.",
    ],
  },
  {
    judul: "Siapa yang dapat melihat",
    butir: [
      "Admin lembaga, untuk mengelola layanan.",
      "Tentor, terbatas pada data yang diperlukan untuk mengajar siswanya.",
      "Orang tua dan siswa, terbatas pada data miliknya sendiri.",
      "Kami tidak menjual data pribadi.",
    ],
  },
  {
    judul: "Layanan pihak ketiga",
    butir: [
      "Cloudflare: koneksi ke situs dan aplikasi melewati jaringan Cloudflare.",
      "Cloudflare Web Analytics: statistik kunjungan situs (alamat halaman, asal kunjungan, jenis perangkat dan browser, kecepatan muat) tanpa cookie, untuk memperbaiki layanan.",
      "Google Fonts dan peta OpenStreetMap: browser mengambil huruf dan gambar peta dari layanan tersebut, sehingga alamat IP Anda terlihat oleh mereka.",
      "Rekomendasi rapor berbantuan AI (bila diaktifkan): data belajar, usia, jenis kelamin, dan jenjang dikirim ke layanan AI Anthropic. NIS dan nama sekolah tidak dikirim, dan nama siswa disamarkan.",
    ],
  },
  {
    judul: "Penyimpanan dan keamanan",
    butir: [
      "Data disimpan di server yang dikelola lembaga dan dicadangkan secara berkala.",
      "Koneksi memakai HTTPS dan akses dibatasi menurut peran.",
      "Browser Anda menyimpan tanda masuk dan pilihan tampilan di perangkat. Kami tidak memakai cookie iklan atau pelacak.",
      "Data disimpan selama diperlukan untuk layanan dan pencatatan keuangan lembaga.",
    ],
  },
  {
    judul: "Hak Anda",
    butir: [
      "Anda dapat meminta melihat, memperbaiki, atau menghapus data Anda atau data anak Anda. Sebagian catatan, misalnya transaksi keuangan, dapat tetap disimpan bila wajib dipertahankan.",
      "Data siswa yang masih di bawah umur dikelola dengan sepengetahuan orang tua atau wali.",
    ],
  },
];

export default function PrivacyPage() {
  const [company, setCompany] = useState(null);

  useEffect(() => {
    getCompanyProfile()
      .then((res) => setCompany(res.data?.data || null))
      .catch(() => {});
  }, []);

  const kontak = [company?.phone, company?.email, company?.address].filter(Boolean);

  return (
    <section className="bg-slate-50 py-14 px-4">
      <PageMeta title="Kebijakan Privasi" description="Data yang dikumpulkan Bimbel Reng Kraksaan, kegunaannya, dan hak Anda." />
      <article className="max-w-3xl mx-auto bg-white rounded-3xl border border-slate-100 shadow-sm p-7 sm:p-10 space-y-7">
        <header>
          <h1 className="text-3xl font-black text-slate-900">Kebijakan Privasi</h1>
          <p className="text-sm text-slate-500 mt-2">
            Berlaku sejak {BERLAKU} untuk situs dan aplikasi Bimbel Reng Kraksaan.
          </p>
        </header>

        {BAGIAN.map((b) => (
          <div key={b.judul}>
            <h2 className="font-bold text-lg text-slate-900 mb-2">{b.judul}</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 leading-relaxed">
              {b.butir.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        ))}

        <div>
          <h2 className="font-bold text-lg text-slate-900 mb-2">Hubungi kami</h2>
          <p className="text-sm text-slate-600">
            {kontak.length > 0 ? kontak.join(" · ") : "Hubungi Admin Bimbel Reng Kraksaan."}
          </p>
        </div>
      </article>
    </section>
  );
}
