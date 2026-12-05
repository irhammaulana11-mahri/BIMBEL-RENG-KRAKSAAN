import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronRight, CalendarDays } from "lucide-react";
import ReportCardView, { TrendBadge, PredicateBadge } from "./ReportCardView";
import RecapView from "./RecapView";
import ReportModal from "./ReportModal";
import {
  getPortalRecaps, getPortalRecapDetail, getPortalSemesterReports, getPortalArchive, getPublishedReport,
  formatScore, formatPercent,
} from "@/services/academic/progressReportService";
import { getApiErrorMessage } from "@/utils/apiError";
import { currentPeriod, formatPeriod } from "@/utils/format";
import { portalTab, reportDate } from "@/utils/report";
import MonthField from "@/components/ui/MonthField";
import { EmptyState } from "@/components/ui/StateViews";

const control = "rounded-xl border border-gray-300 px-3 py-2 text-sm bg-white font-medium text-gray-700";

/**
 * Perkembangan untuk orang tua (role "parent", bisa filter anak) dan siswa (role "student"):
 * rekap bulanan, rapor semester yang sudah terbit, dan arsip rapor bulanan lama.
 */
export default function PublishedReportsBrowser({ role }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [period, setPeriod] = useState(currentPeriod());
  const [childFilter, setChildFilter] = useState("");
  const [children, setChildren] = useState([]);
  // Jawaban disimpan bersama periodenya, agar angka bulan lain tidak tampil saat memuat
  const [recap, setRecap] = useState({});
  const [published, setPublished] = useState(null);
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState(null);

  const archive = published?.archive ?? [];
  const tab = portalTab(searchParams.get("tab"), archive.length > 0);
  const isParent = role === "parent";

  useEffect(() => {
    let current = true;
    getPortalRecaps(role, { period })
      .then((res) => {
        if (!current) return;
        setRecap({ period, rows: res.data.data || [] });
        if (res.data.children) setChildren(res.data.children);
        setError("");
      })
      .catch((err) => {
        if (!current) return;
        setRecap({ period, rows: [] });
        setError(getApiErrorMessage(err, "Gagal memuat rekap."));
      });
    return () => { current = false; };
  }, [role, period]);

  // Dimuat ulang tiap ganti tab: rapor bisa terbit saat halaman sedang dibuka (mis. dari notifikasi)
  useEffect(() => {
    let current = true;
    Promise.all([getPortalSemesterReports(role), getPortalArchive(role)])
      .then(([semester, old]) => current && setPublished({ semester: semester.data.data || [], archive: old.data.data || [] }))
      .catch((err) => {
        if (!current) return;
        setPublished({ semester: [], archive: [] });
        setError(getApiErrorMessage(err, "Gagal memuat rapor."));
      });
    return () => { current = false; };
  }, [role, searchParams]);

  const mine = (studentId) => !childFilter || studentId === childFilter;
  const loading = tab === "recap" ? recap.period !== period : published === null;
  const rows = tab === "recap"
    ? (recap.rows ?? []).filter((r) => mine(r.student_id))
    : (published?.[tab] ?? []).filter((r) => mine(r.student.id));

  const openRecap = (row) => setViewing({
    title: isParent ? row.student_name : row.class_name,
    description: [isParent && row.class_name, `Rekap ${formatPeriod(period)}`].filter(Boolean).join(" • "),
    // Siswa tidak mengirim student_id (rekap dirinya sendiri)
    load: () => getPortalRecapDetail(role, { period, class_id: row.class_id, ...(isParent && { student_id: row.student_id }) }),
    render: (data) => <RecapView recap={data} />,
  });

  const openReport = (row) => setViewing({
    title: isParent ? row.student.name : row.class.name,
    description: [isParent && row.class.name, `Rapor ${row.period.label}`, `terbit ${reportDate(row.published_at)}`].filter(Boolean).join(" • "),
    load: () => getPublishedReport(role, row.report_id),
    render: (data) => <ReportCardView report={data} />,
  });

  const tabs = [["recap", "Rekap Bulanan"], ["semester", "Rapor Semester"], ...(archive.length > 0 ? [["archive", "Arsip"]] : [])];
  const empty = {
    recap: ["Belum ada rekap", `Belum ada data belajar pada ${formatPeriod(period)}.`],
    semester: ["Belum ada rapor", "Rapor muncul di sini setelah diterbitkan pihak bimbel."],
    archive: ["Arsip kosong", "Tidak ada rapor lama."],
  }[tab];

  return (
    <div className="space-y-5">
      <div role="tablist" className="flex bg-gray-100 p-1 rounded-xl w-fit max-w-full overflow-x-auto">
        {tabs.map(([value, label]) => (
          <button key={value} type="button" role="tab" aria-selected={tab === value}
            onClick={() => { setError(""); setSearchParams(value === "recap" ? {} : { tab: value }, { replace: true }); }}
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer ${tab === value ? "bg-white text-blue-700 shadow-xs" : "text-gray-600"}`}>{label}</button>
        ))}
      </div>

      {(tab === "recap" || (isParent && children.length > 1)) && (
        <div className="flex flex-wrap items-center gap-3">
          {tab === "recap" && <div className="w-48"><MonthField aria-label="Bulan" value={period} onChange={setPeriod} className={control} /></div>}
          {isParent && children.length > 1 && (
            <select aria-label="Anak" value={childFilter} onChange={(e) => setChildFilter(e.target.value)} className={control}>
              <option value="">Semua anak</option>
              {children.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          )}
          {tab === "recap" && period === currentPeriod() && <span className="px-2 py-1 rounded-lg bg-amber-50 text-amber-800 text-xs font-bold">Sementara: bulan masih berjalan</span>}
        </div>
      )}

      {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}

      {loading ? (
        <p className="p-10 text-center text-sm text-gray-500">Memuat...</p>
      ) : rows.length === 0 ? (
        !error && <EmptyState card title={empty[0]} description={empty[1]} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tab === "recap" ? rows.map((r) => (
            <SummaryCard key={`${r.class_id}-${r.student_id}`} eyebrow={formatPeriod(period)} onClick={() => openRecap(r)}
              title={isParent ? r.student_name : r.class_name}
              subtitle={[isParent && r.class_name, r.has_data ? `${r.held_sessions} sesi, catatan tentor ${r.notes_filled}/${r.subjects_count}` : "Belum ada data bulan ini"].filter(Boolean).join(" • ")}
              attendance={r.attendance_percentage} score={r.exam_average} trend={r.exam_trend} />
          )) : rows.map((r) => (
            <SummaryCard key={r.report_id} eyebrow={r.period.label} onClick={() => openReport(r)}
              title={isParent ? r.student.name : r.class.name}
              subtitle={[isParent && r.class.name, `Terbit ${reportDate(r.published_at)}`].filter(Boolean).join(" • ")}
              attendance={r.attendance_percentage} score={r.exam_average} trend={r.exam_trend} />
          ))}
        </div>
      )}

      <ReportModal target={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}

function SummaryCard({ eyebrow, title, subtitle, attendance, score, trend, onClick }) {
  return (
    <button type="button" onClick={onClick} className="flex flex-col text-left bg-white rounded-2xl border border-gray-200 p-5 shadow-xs hover:border-blue-400 transition-colors cursor-pointer">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5" /> {eyebrow}</p>
          <p className="font-black text-gray-900 mt-0.5">{title}</p>
          <p className="text-xs text-gray-500">{subtitle}</p>
        </div>
        <ChevronRight className="w-5 h-5 text-gray-400 shrink-0" />
      </div>
      <div className={`grid ${trend ? "grid-cols-3" : "grid-cols-2"} gap-2 mt-4 bg-slate-50 rounded-xl p-3 text-center`}>
        <div><p className="text-[10px] font-bold text-gray-500 uppercase">Kehadiran</p><p className="font-black text-gray-900">{formatPercent(attendance)}</p></div>
        <div><p className="text-[10px] font-bold text-gray-500 uppercase">Rata-rata Nilai</p><p className="font-black text-gray-900">{formatScore(score)}</p></div>
        {trend && <div><p className="text-[10px] font-bold text-gray-500 uppercase">Tren</p><div className="mt-0.5"><TrendBadge trend={trend} /></div></div>}
      </div>
      <div className="mt-2"><PredicateBadge score={score} /></div>
    </button>
  );
}
