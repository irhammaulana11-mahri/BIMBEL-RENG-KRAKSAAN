import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  Clock,
  Hourglass,
  MessageSquare,
  ClipboardList,
  Award,
  CheckCircle2,
} from "lucide-react";
import { PredicateBadge } from "@/components/report/ReportCardView";
import { getParentExamResults } from "@/services/parent/parentService";
import { formatScore } from "@/services/academic/progressReportService";
import { getApiErrorMessage } from "@/utils/apiError";
import PremiumStatCard from "../../components/ui/StatCard";
import RefreshButton from "../../components/ui/RefreshButton";

export default function ExamPage() {
  const [results, setResults] = useState([]);
  const [children, setChildren] = useState([]);
  const [childFilter, setChildFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadResults = () => {
    setLoading(true);
    getParentExamResults({ student_id: childFilter || undefined })
      .then((res) => {
        setResults(res.data.data || []);
        setChildren(res.data.children || []);
      })
      .catch((err) => setError(getApiErrorMessage(err, "Gagal memuat hasil ujian.")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadResults();
  }, [childFilter]);

  const gradedResults = useMemo(
    () => results.filter((r) => r.status === "GRADED"),
    [results]
  );
  const pendingCount = results.length - gradedResults.length;
  const avgScore = useMemo(() => {
    if (gradedResults.length === 0) return null;
    const sum = gradedResults.reduce(
      (acc, r) => acc + Number(r.normalized_score ?? r.score ?? 0),
      0
    );
    return sum / gradedResults.length;
  }, [gradedResults]);

  const filteredResults = useMemo(() => {
    if (statusFilter === "ALL") return results;
    if (statusFilter === "GRADED") return gradedResults;
    return results.filter((r) => r.status !== "GRADED");
  }, [results, gradedResults, statusFilter]);

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-gray-950 tracking-tight">Hasil Ujian</h1>
          <p className="text-base text-gray-500 mt-1">Ujian yang sudah dikerjakan anak. Nilai tampil setelah seluruh jawaban selesai dinilai.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-slate-100 p-1 rounded-xl">
            <span className="px-3.5 py-1.5 rounded-lg bg-white text-slate-900 shadow-xs text-xs font-bold">Hasil Ujian</span>
            <Link to="/parent/grades" className="px-3.5 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 text-xs font-semibold transition-colors">Rapor Bulanan</Link>
          </div>
          {children.length > 1 && (
            <select value={childFilter} onChange={(e) => setChildFilter(e.target.value)} className="rounded-xl border px-3 py-2 text-sm bg-white">
              <option value="">Semua anak</option>
              {children.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          )}
          <RefreshButton onClick={loadResults} loading={loading} />
        </div>
      </div>

      {!loading && results.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <PremiumStatCard title="Total Ujian" value={results.length} desc="Ujian yang sudah dikerjakan" icon={ClipboardList} colorClass="bg-blue-50 text-blue-600" />
          <PremiumStatCard title="Rata-rata Nilai" value={avgScore !== null ? formatScore(avgScore) : "-"} desc={`Dari ${gradedResults.length} ujian dinilai`} icon={Award} colorClass="bg-emerald-50 text-emerald-600" />
          <PremiumStatCard title="Menunggu Penilaian" value={pendingCount} desc={pendingCount > 0 ? "Essay sedang diperiksa tentor" : "Semua ujian sudah dinilai"} icon={pendingCount > 0 ? Hourglass : CheckCircle2} colorClass={pendingCount > 0 ? "bg-amber-50 text-amber-600" : "bg-slate-100 text-slate-600"} />
        </div>
      )}

      {!loading && results.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {[
            { key: "ALL", label: "Semua" },
            { key: "GRADED", label: "Sudah Dinilai" },
            { key: "PENDING", label: "Menunggu Penilaian" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                statusFilter === tab.key
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {error && <p className="text-sm font-medium text-red-600">{error}</p>}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
          {[...Array(4)].map((_, i) => <div key={i} className="h-48 rounded-2xl bg-slate-100" />)}
        </div>
      ) : filteredResults.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center text-gray-400 text-sm">
          <ClipboardList className="w-8 h-8 mx-auto mb-2 text-gray-300" />
          {results.length === 0 ? "Belum ada ujian yang dikerjakan." : "Tidak ada ujian pada kategori ini."}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredResults.map((r) => (
            <div key={r.id} className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 bg-slate-100 text-slate-700 font-bold rounded-lg text-xs uppercase">{r.subject_name || "Mata Pelajaran"}</span>
                  {r.status === "GRADED"
                    ? <PredicateBadge score={r.normalized_score} />
                    : <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold text-amber-700 bg-amber-50"><Hourglass size={12} /> Menunggu penilaian</span>}
                </div>
                <div>
                  <h3 className="text-base font-black text-gray-950 tracking-tight">{r.exam_title}</h3>
                  <p className="text-sm font-semibold text-blue-600">{r.student_name}{r.class_name && <span className="text-gray-400 font-medium"> • {r.class_name}</span>}</p>
                </div>
                {r.status === "GRADED" ? (
                  <div className="grid grid-cols-3 gap-2 bg-slate-50/70 border rounded-xl p-3 text-center">
                    <div><p className="text-[10px] font-bold uppercase text-gray-400">Nilai</p><p className="text-xl font-black text-gray-950">{formatScore(r.score)}<span className="text-xs text-gray-400">/{r.total_score}</span></p></div>
                    <div><p className="text-[10px] font-bold uppercase text-gray-400">Benar</p><p className="text-xl font-black text-emerald-700">{r.total_correct ?? "-"}</p></div>
                    <div><p className="text-[10px] font-bold uppercase text-gray-400">Salah/Kosong</p><p className="text-xl font-black text-rose-700">{(r.total_wrong ?? 0) + (r.total_unanswered ?? 0)}</p></div>
                  </div>
                ) : (
                  <p className="text-xs text-gray-500 bg-slate-50 rounded-xl p-3">Jawaban essay sedang dinilai tentor. Nilai akan tampil setelah selesai.</p>
                )}
                {r.feedback && <p className="text-xs text-gray-600 italic flex gap-1.5"><MessageSquare size={14} className="shrink-0 text-purple-500" /> &ldquo;{r.feedback}&rdquo;</p>}
              </div>
              <div className="mt-4 pt-3 border-t border-gray-50 flex items-center justify-between text-xs text-gray-400 font-bold">
                <span className="flex items-center gap-1"><Calendar size={14} /> {r.submitted_at}</span>
                {r.duration_minutes && <span className="flex items-center gap-1"><Clock size={14} /> {r.duration_minutes} menit</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
