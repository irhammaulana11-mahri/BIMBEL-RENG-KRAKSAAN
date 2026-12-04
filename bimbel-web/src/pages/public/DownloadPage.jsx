import PageMeta from "@/components/layout/PageMeta";
import { useEffect, useState } from "react";
import { Download, Loader2, Smartphone } from "lucide-react";
import { getAppRelease } from "@/services/public/appReleaseService";

const ukuranMB = (byte) => (byte ? `${(byte / 1024 / 1024).toFixed(1)} MB` : "");

const tanggalID = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
};

export default function DownloadPage() {
  // undefined = memuat, null = belum ada rilis
  const [rilis, setRilis] = useState(undefined);
  const [gagal, setGagal] = useState(false);

  useEffect(() => {
    getAppRelease()
      .then(setRilis)
      .catch(() => setGagal(true));
  }, []);

  return (
    <section className="bg-slate-50 min-h-[70vh] py-16 px-4">
      <PageMeta title="Unduh Aplikasi Android" description="Unduh aplikasi Android Bimbel Reng Kraksaan untuk siswa, orang tua, tentor, dan admin." />
      <div className="max-w-xl mx-auto bg-white rounded-3xl border border-slate-100 shadow-xl p-7 sm:p-9 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
            <Smartphone size={32} />
          </div>
          <h1 className="text-2xl font-black text-slate-900">Unduh Aplikasi Android</h1>
          <p className="text-sm text-slate-500">
            Untuk siswa, orang tua, tentor, dan admin Bimbel Reng Kraksaan. Masuk memakai akun yang sama dengan web.
          </p>
        </div>

        {gagal ? (
          <p className="text-center text-sm font-semibold text-red-600">
            Gagal memuat informasi aplikasi. Periksa koneksi lalu muat ulang halaman.
          </p>
        ) : rilis === undefined ? (
          <p className="flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Memuat...
          </p>
        ) : rilis === null ? (
          <p className="text-center text-sm font-semibold text-slate-600">
            Aplikasi belum tersedia untuk diunduh. Silakan hubungi Admin.
          </p>
        ) : (
          <div className="space-y-4">
            <a
              href={rilis.utama.url}
              download
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Download size={18} />
              Unduh APK versi {rilis.versi}
            </a>
            <p className="text-center text-xs text-slate-500">
              {[ukuranMB(rilis.utama.ukuran), tanggalID(rilis.tanggal)].filter(Boolean).join(" · ")}
            </p>

            {rilis.lainnya.map((b) => (
              <p key={b.nama} className="text-center text-xs text-slate-500">
                HP lama dan gagal memasang?{" "}
                <a href={b.url} download className="font-bold text-blue-600 hover:underline">
                  Unduh versi {b.arsitektur} ({ukuranMB(b.ukuran)})
                </a>
              </p>
            ))}

            {rilis.utama.sha256 && (
              <p className="text-[11px] text-slate-400 break-all">SHA-256: {rilis.utama.sha256}</p>
            )}
          </div>
        )}

        <div className="border-t border-slate-100 pt-5">
          <h2 className="font-bold text-slate-900 text-sm mb-2">Cara memasang</h2>
          <ol className="list-decimal pl-5 space-y-1 text-sm text-slate-600">
            <li>Buka halaman ini dari HP Android, lalu ketuk tombol unduh.</li>
            <li>Buka berkas yang terunduh.</li>
            <li>Bila diminta, izinkan pemasangan dari browser yang dipakai.</li>
            <li>Bila pemasangan di atas aplikasi lama ditolak, hapus aplikasi lama lalu pasang lagi.</li>
          </ol>
          <p className="text-xs text-slate-500 mt-3">Belum tersedia untuk iPhone; gunakan versi web.</p>
        </div>
      </div>
    </section>
  );
}
