import { Link } from "react-router-dom";
import PublishedReportsBrowser from "@/components/report/PublishedReportsBrowser";

export default function ParentGradesPage() {
  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-gray-950 tracking-tight">Perkembangan Nilai</h1>
          <p className="text-base text-gray-500 mt-1">Rapor bulanan dan rekap semester anak: kehadiran, nilai ujian, dan catatan tentor.</p>
        </div>
        <div className="inline-flex bg-slate-100 p-1 rounded-xl">
          <Link to="/parent/exam" className="px-3.5 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 text-xs font-semibold transition-colors">Hasil Ujian</Link>
          <span className="px-3.5 py-1.5 rounded-lg bg-white text-slate-900 shadow-xs text-xs font-bold">Rapor Bulanan</span>
        </div>
      </div>
      <PublishedReportsBrowser role="parent" />
    </div>
  );
}
