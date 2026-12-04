import PageMeta from "@/components/layout/PageMeta";
import { Link } from "react-router-dom";
import { ArrowLeft, FileQuestion } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <PageMeta title="Halaman tidak ditemukan" noindex />
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-100 shadow-xl p-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
          <FileQuestion size={32} />
        </div>
        <h1 className="text-3xl font-black text-slate-900">404</h1>
        <p className="text-base font-bold text-slate-800">Halaman tidak ditemukan</p>
        <p className="text-sm text-slate-500 leading-relaxed">
          Tautan yang Anda buka mungkin salah atau sudah dipindahkan.
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl text-sm font-bold transition-colors"
          >
            <ArrowLeft size={16} />
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
