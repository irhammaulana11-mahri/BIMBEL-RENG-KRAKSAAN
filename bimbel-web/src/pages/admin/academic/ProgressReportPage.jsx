import { useEffect, useRef, useState } from "react";
import { Search, CheckCircle, TrendingUp, FileCheck2, Users, Eye } from "lucide-react";
import RecapList from "@/components/admin/academic/rapor/RecapList";
import SemesterList from "@/components/admin/academic/rapor/SemesterList";
import ReportDetailModal from "@/components/admin/academic/rapor/ReportDetailModal";
import ReportModal from "@/components/report/ReportModal";
import RecapView from "@/components/report/RecapView";
import ReportCardView from "@/components/report/ReportCardView";
import ConfirmationModal from "@/components/ui/confirmation/ConfirmationModal";
import Toast from "@/components/ui/Toast";
import RefreshButton from "@/components/ui/RefreshButton";
import MonthField from "@/components/ui/MonthField";
import PremiumStatCard from "@/components/ui/StatCard";
import { useToast } from "@/hooks/useToast";
import {
  getRecaps, getRecapDetail, getSemesterReports, publishSemesterReports, unpublishProgressReport,
  getReportArchive, getArchivedReport, TERMS, currentTerm, academicYearOptions, formatScore, formatPercent,
} from "@/services/academic/progressReportService";
import { getApiErrorMessage } from "@/utils/apiError";
import { formatPeriod, currentPeriod } from "@/utils/format";
import { publishSummary, publishWarning, reportDate, changeFilter, classFilterOptions } from "@/utils/report";

const control = "rounded-xl border border-gray-300 px-3 py-2.5 text-sm bg-white font-medium text-gray-700";

export default function ProgressReportPage() {
  const [mode, setMode] = useState("recap");
  const [period, setPeriod] = useState(currentPeriod());
  const [semester, setSemester] = useState(currentTerm());
  const [filters, setFilters] = useState({ keyword: "", education_level: "", class_id: "", subject_id: "", status: "" });
  const [result, setResult] = useState({ data: [], summary: null, ongoing: false });
  const [classes, setClasses] = useState([]);
  const [archive, setArchive] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewing, setViewing] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailReload, setDetailReload] = useState(0);
  const [confirm, setConfirm] = useState({ open: false });
  const { toast, showSuccess, showError, hideToast } = useToast();
  const latest = useRef(0);

  const refresh = async () => {
    // Jawaban saringan lama tidak boleh menimpa yang sedang dipilih
    const ticket = ++latest.current;
    const { keyword, education_level, class_id, subject_id, status } = filters;
    try {
      if (mode === "archive") {
        const res = await getReportArchive({ keyword, education_level, class_id });
        if (ticket === latest.current) setArchive(res.data.data || []);
      } else {
        const res = mode === "recap"
          ? await getRecaps({ period, keyword, education_level, class_id, subject_id })
          : await getSemesterReports({ ...semester, keyword, education_level, class_id, status });
        if (ticket !== latest.current) return;
        setResult({ data: res.data.data || [], summary: res.data.summary, ongoing: !!res.data.ongoing });
        setClasses(res.data.classes || []);
      }
    } catch (err) {
      if (ticket === latest.current) showError(getApiErrorMessage(err, "Gagal memuat data rapor."));
    } finally {
      if (ticket === latest.current) setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(refresh, 300);
    return () => clearTimeout(timer);
  }, [mode, period, semester, filters]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tab Arsip hanya muncul bila memang ada rapor bulanan lama
  const [hasArchive, setHasArchive] = useState(false);
  useEffect(() => {
    getReportArchive().then((res) => setHasArchive((res.data.data || []).length > 0)).catch(() => {});
  }, []);

  const switchMode = (value) => {
    if (value === mode) return;
    setResult({ data: [], summary: null, ongoing: false });
    setLoading(true);
    setMode(value);
  };

  const termText = `Semester ${semester.term === "GANJIL" ? "Ganjil" : "Genap"} ${semester.academic_year}/${semester.academic_year + 1}`;

  const runConfirmed = (config, action) => {
    setConfirm({
      open: true,
      ...config,
      onConfirm: async () => {
        setConfirm({ open: false });
        try {
          const message = await action();
          showSuccess(message);
          setDetailReload((n) => n + 1);
          refresh();
        } catch (err) {
          showError(getApiErrorMessage(err, "Proses gagal."));
        }
      },
    });
  };

  // extra dari modal detail; dari daftar, kekurangan dibaca dari barisnya
  const handlePublish = (row, extra) => {
    const unsaved = !!extra?.unsaved;
    const missing = extra?.missing ?? [];
    const ongoing = extra ? extra.ongoing : result.ongoing;
    runConfirmed({
      title: "Terbitkan Rapor?",
      message: `Rapor ${termText} untuk ${row.student_name} akan dibekukan dan terlihat oleh orang tua & siswa.`
        + (missing.length ? ` Masih ada ${missing.join(", ")}.` : "")
        + (ongoing ? " Semester belum berakhir, angka akan dibekukan sampai hari ini." : "")
        + publishWarning(unsaved),
      variant: "success",
    }, async () => {
      const res = await publishSemesterReports({ ...semester, class_id: row.class_id, student_ids: [row.student_id] });
      return res.data.message;
    });
  };

  const handlePublishClass = async () => {
    const className = classes.find((c) => c.id === filters.class_id)?.name;
    // Seluruh kelas yang diterbitkan, jadi ringkasannya tidak boleh ikut saringan nama/status
    let all;
    try {
      all = (await getSemesterReports({ ...semester, class_id: filters.class_id })).data;
    } catch (err) {
      showError(getApiErrorMessage(err, "Gagal memeriksa kelengkapan rapor."));
      return;
    }
    runConfirmed({
      title: "Terbitkan Semua Rapor Kelas?",
      message: `${className}, ${termText}: ${publishSummary(all.data || [], all.ongoing)}`,
      variant: "success",
    }, async () => (await publishSemesterReports({ ...semester, class_id: filters.class_id })).data.message);
  };

  const handleUnpublish = (row) => runConfirmed({
    title: "Tarik Rapor ke Draft?",
    message: `Rapor ${row.student_name} tidak lagi terlihat oleh orang tua & siswa sampai diterbitkan ulang. Angka akan dihitung ulang dari data terbaru.`,
    variant: "warning",
  }, async () => (await unpublishProgressReport(row.report_id)).data.message);

  const openRecap = (row) => setViewing({
    title: row.student_name,
    description: `${row.class_name} • Rekap ${formatPeriod(period)}`,
    load: () => getRecapDetail({ period, class_id: row.class_id, student_id: row.student_id }),
    render: (data) => <RecapView recap={data} />,
  });

  const openArchive = (row) => setViewing({
    title: row.student.name,
    description: `${row.class.name} • Rapor ${row.period.label} (arsip)`,
    load: () => getArchivedReport(row.report_id),
    render: (data) => <ReportCardView report={data} />,
  });

  const summary = result.summary;
  const options = classFilterOptions(classes, filters);
  const setFilter = (key, value) => setFilters((current) => changeFilter(current, key, value));
  const subjectName = mode === "recap" ? options.subjects.find((s) => s.id === filters.subject_id)?.name : null;
  const draftCount = result.data.filter((r) => r.status === "DRAFT").length;
  const tabs = [["recap", "Rekap Bulanan"], ["semester", "Rapor Semester"], ...(hasArchive ? [["archive", "Arsip"]] : [])];

  return (
    <div className="page-card animate-in fade-in duration-300">
      <Toast show={toast.show} message={toast.message} type={toast.type} onClose={hideToast} />
      <div className="p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-black text-gray-950 tracking-tight">Rapor Perkembangan Siswa</h1>
            <p className="text-gray-500">Rekap pembelajaran tiap bulan, dan rapor yang diterbitkan tiap semester.</p>
          </div>
          <RefreshButton onClick={() => { setLoading(true); refresh(); }} loading={loading} className="self-start md:self-auto shrink-0" />
        </div>

        <div role="tablist" className="flex bg-gray-100 p-1 rounded-xl mb-5 w-fit max-w-full overflow-x-auto">
          {tabs.map(([value, label]) => (
            <button key={value} type="button" role="tab" aria-selected={mode === value} onClick={() => switchMode(value)}
              className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer ${mode === value ? "bg-white text-blue-700 shadow-xs" : "text-gray-600"}`}>{label}</button>
          ))}
        </div>

        {mode !== "archive" && summary && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <PremiumStatCard title="Rata-rata Kehadiran" value={formatPercent(summary.average_attendance)} desc={mode === "recap" ? [formatPeriod(period), subjectName].filter(Boolean).join(" • ") : termText} icon={CheckCircle} colorClass="bg-green-50 text-green-600" />
            <PremiumStatCard title="Rata-rata Nilai Ujian" value={formatScore(summary.average_exam)} desc={subjectName ? `${subjectName}, skala 0-100` : "Skala 0-100, ujian yang sudah dinilai"} icon={TrendingUp} colorClass="bg-blue-50 text-blue-600" />
            <PremiumStatCard title="Siswa" value={summary.students} desc={mode === "recap" ? `Catatan tentor ${summary.notes_filled}/${summary.notes_expected}` : `${summary.published} terbit • ${summary.draft} draft`} icon={Users} colorClass="bg-purple-50 text-purple-600" />
          </div>
        )}

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-5 border-b border-gray-100 bg-gray-50/30">
            <div className="flex flex-wrap items-center gap-3">
              {mode === "recap" && (
                <div className="w-48"><MonthField aria-label="Bulan" value={period} onChange={setPeriod} className={control} /></div>
              )}
              {mode === "semester" && (
                <>
                  <select aria-label="Tahun ajaran" value={semester.academic_year} onChange={(e) => setSemester({ ...semester, academic_year: Number(e.target.value) })} className={control}>
                    {academicYearOptions().map((y) => <option key={y} value={y}>{y}/{y + 1}</option>)}
                  </select>
                  <select aria-label="Semester" value={semester.term} onChange={(e) => setSemester({ ...semester, term: e.target.value })} className={control}>
                    {TERMS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </>
              )}

              <select aria-label="Jenjang" value={filters.education_level} onChange={(e) => setFilter("education_level", e.target.value)} className={control}>
                <option value="">Semua Jenjang</option>
                {options.levels.map((level) => <option key={level} value={level}>{level}</option>)}
              </select>

              <select aria-label="Kelas" value={filters.class_id} onChange={(e) => setFilter("class_id", e.target.value)} className={control}>
                <option value="">Semua Kelas</option>
                {options.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>

              {mode === "recap" && (
                <select aria-label="Mata pelajaran" value={filters.subject_id} onChange={(e) => setFilter("subject_id", e.target.value)} disabled={!filters.class_id}
                  title={!filters.class_id ? "Pilih kelas terlebih dahulu" : ""} className={`${control} disabled:opacity-50 disabled:cursor-not-allowed`}>
                  <option value="">Semua Mata Pelajaran</option>
                  {options.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              )}

              {mode === "semester" && (
                <select aria-label="Status" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} className={control}>
                  <option value="">Semua Status</option>
                  <option value="DRAFT">Draft</option>
                  <option value="PUBLISHED">Terbit</option>
                </select>
              )}

              <div className="relative w-full sm:w-56">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input aria-label="Cari nama siswa" value={filters.keyword} onChange={(e) => setFilters({ ...filters, keyword: e.target.value })} placeholder="Cari nama siswa..." className={`${control} w-full pl-10`} />
              </div>
            </div>

            {mode === "semester" && (
              <button type="button" onClick={handlePublishClass} disabled={!filters.class_id || draftCount === 0} title={!filters.class_id ? "Pilih kelas terlebih dahulu" : ""}
                className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold disabled:opacity-40 shrink-0 cursor-pointer">
                <FileCheck2 className="w-4 h-4" /> Terbitkan Semua di Kelas
              </button>
            )}
          </div>

          {mode === "recap" && <RecapList data={result.data} loading={loading} onOpen={openRecap} />}
          {mode === "semester" && (
            <SemesterList data={result.data} loading={loading} onPublish={(row) => handlePublish(row)} onUnpublish={handleUnpublish}
              onOpenDetail={(row) => setDetail(row)} />
          )}
          {mode === "archive" && <ArchiveList rows={archive} loading={loading} onOpen={openArchive} />}
        </div>
      </div>

      <ReportModal target={viewing} onClose={() => setViewing(null)} />
      <ReportDetailModal
        target={detail}
        semester={semester}
        reloadKey={detailReload}
        blocked={confirm.open}
        onClose={() => setDetail(null)}
        onPublish={handlePublish}
        onUnpublish={handleUnpublish}
        onSaved={() => { showSuccess("Rapor disimpan."); refresh(); }}
      />
      <ConfirmationModal open={confirm.open} title={confirm.title} message={confirm.message} variant={confirm.variant} onConfirm={confirm.onConfirm} onClose={() => setConfirm({ open: false })} />
    </div>
  );
}

// Rapor bulanan yang pernah terbit sebelum rapor menjadi per semester
function ArchiveList({ rows, loading, onOpen }) {
  if (loading) return <p className="p-8 text-center text-sm text-gray-500">Memuat arsip...</p>;
  if (rows.length === 0) return <p className="p-8 text-center text-sm text-gray-500">Tidak ada arsip pada filter ini.</p>;

  return (
    <ul className="divide-y divide-gray-100">
      {rows.map((row) => (
        <li key={row.report_id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div>
            <p className="font-bold text-gray-900">{row.student.name} <span className="text-xs font-normal text-gray-500">{row.class.name}</span></p>
            <p className="text-xs text-gray-600">Rapor {row.period.label} • terbit {reportDate(row.published_at)}</p>
          </div>
          <button type="button" onClick={() => onOpen(row)} className="px-2.5 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-xs rounded-xl inline-flex items-center gap-1 cursor-pointer">
            <Eye className="w-3.5 h-3.5" /> Lihat
          </button>
        </li>
      ))}
    </ul>
  );
}
