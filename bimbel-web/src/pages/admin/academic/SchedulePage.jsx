import { useState, useEffect, useCallback, useRef } from "react";
import { Plus, Search, CalendarDays, Table, LayoutList, ChevronLeft, ChevronRight, CalendarClock, CalendarRange, Inbox, Repeat } from "lucide-react";
import { Link } from "react-router-dom";
import PremiumStatCard from "../../../components/ui/StatCard";
import RefreshButton from "../../../components/ui/RefreshButton";

// 🟢 Reusable Views
import SessionTable from "../../../components/admin/academic/schedule/views/SessionTable";
import SessionTimeline from "../../../components/admin/academic/schedule/views/SessionTimeline";
import SessionWeek from "../../../components/admin/academic/schedule/views/SessionWeek";
import ScheduleWizardModal from "../../../components/admin/academic/schedule/ScheduleWizardModal";

// 🟢 Drawers & Modals (Dipisah berdasarkan entitas)
import SessionPreview from "../../../components/admin/academic/schedule/SessionPreview";
import MasterPreview from "../../../components/admin/academic/schedule/MasterPreview";
import EditPatternModal from "../../../components/admin/academic/schedule/EditPatternModal";
import { getSchedules, getSessions, getScheduleSummary, toggleScheduleStatus } from "@/services/academic/scheduleService";
import Toast from "../../../components/ui/Toast";
import { useToast } from "../../../hooks/useToast";
import PageHeader from "../../../components/ui/PageHeader";
import Button from "../../../components/ui/Button";
import { getApiErrorMessage } from "@/utils/apiError";
import { addDays, formatDay, periodParams, statusInfo, toScheduleRow, weekDays } from "@/utils/schedule";
import { todayDate } from "@/utils/format";

const PERIODS = [["today", "Hari ini"], ["week", "Minggu ini"], ["upcoming", "Mendatang"], ["history", "Riwayat"], ["all", "Semua"]];
const SESSION_STATUSES = ["SCHEDULED", "PREPARING", "IN_PROGRESS", "COMPLETED", "RESCHEDULED", "CANCELLED"];
const EMPTY_FILTERS = { keyword: "", status: "", page: 1, perPage: 10 };

export default function SchedulePage() {
  const [dataSource, setDataSource] = useState("session"); 
  const [viewMode, setViewMode] = useState("table"); 
  const { toast, showSuccess, showError, hideToast } = useToast();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [period, setPeriod] = useState("upcoming");
  const [weekAnchor, setWeekAnchor] = useState(todayDate);
  const [summary, setSummary] = useState(null);
  const latestRequest = useRef(0);
  const isWeek = viewMode === "week";
  const weekDates = weekDays(weekAnchor);
  const weekStart = weekDates[0];

  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [pagination, setPagination] = useState({ 
      page: 1, 
      perPage: 10,
      from: 0,
      to: 0,
      total: 0,
      lastPage: 1,
    });

  // 🟢 State terpisah untuk menampung data yang sedang di-klik
  const [selectedSession, setSelectedSession] = useState(null); 
  const [selectedMaster, setSelectedMaster] = useState(null); 
  const [isEditPatternOpen, setIsEditPatternOpen] = useState(false);

  const fetchData = useCallback(async () => {
    const request = ++latestRequest.current;
    setLoading(true);
    try {
      // Tampilan minggu memuat satu minggu penuh, bukan satu halaman tabel
      const scope = isWeek ? { page: 1, perPage: 200 } : {};
      const dates = isWeek ? { date_from: weekStart, date_to: addDays(weekStart, 6) } : periodParams(period, todayDate());
      const res = await (dataSource === "session" ? getSessions({ ...filters, ...dates, ...scope }) : getSchedules({ ...filters, ...scope }));
      if (request !== latestRequest.current) return; // jawaban lama tidak menimpa pilihan terbaru

      const meta = res.data?.meta || res.data;
      setPagination({
        page: meta?.current_page || 1,
        perPage: meta?.per_page || 10,
        from: meta?.from || 0,
        to: meta?.to || 0,
        total: meta?.total || 0,
        lastPage: meta?.last_page || 1,
      });

      const rows = (res.data?.data || []).map(toScheduleRow);
      setData(rows);

      // Drawer yang sedang terbuka ikut diperbarui
      const refresh = (prev) => (prev ? rows.find((item) => item.id === prev.id) || prev : null);
      setSelectedSession(refresh);
      setSelectedMaster(refresh);
    } catch (error) {
      if (request === latestRequest.current) showError(getApiErrorMessage(error, "Gagal memuat jadwal."));
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [dataSource, filters, period, isWeek, weekStart]);

  const fetchSummary = useCallback(() => {
    getScheduleSummary().then((res) => setSummary(res.data.data)).catch(() => setSummary(null));
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const refreshAll = () => {
    fetchData();
    fetchSummary();
  };

  // Modal & drawer menutup dirinya setelah berhasil, jadi pesannya ditampilkan di halaman
  const handleDone = (message) => {
    if (message) showSuccess(message);
    refreshAll();
  };

  // 🟢 Fungsi Penyalur (Router) saat baris/item di-klik
  const handleSelectRow = (item) => {
    if (dataSource === "session") {
      setSelectedSession(item);
    } else {
      setSelectedMaster(item);
    }
  };

  // Fungsi Toggle Status Master
  const handleToggleStatus = async (id, currentStatus) => {
    try {
      const res = await toggleScheduleStatus(id, !currentStatus);
      handleDone(res.data?.message); // Refresh tabel seketika
    } catch (error) {
      showError(getApiErrorMessage(error, "Gagal mengubah status."));
    }
  };

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <Toast {...toast} onClose={hideToast} />
      {/* HEADER & TOGGLE DATA SOURCE */}
      <PageHeader
        title="Manajemen Jadwal"
        description="Agenda sesi, pola mingguan, dan perubahan jadwal."
        action={
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                onClick={() => { setDataSource("session"); setFilters(EMPTY_FILTERS); }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  dataSource === "session" ? "bg-white text-brand-600 shadow-xs" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Agenda Sesi
              </button>
              <button
                onClick={() => { setDataSource("master"); setFilters(EMPTY_FILTERS); }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  dataSource === "master" ? "bg-white text-brand-600 shadow-xs" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Pola Mingguan
              </button>
            </div>

            <Button onClick={() => setIsWizardOpen(true)}>
              <Plus size={16} /> Buat Jadwal
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <PremiumStatCard compact title="Sesi Hari Ini" value={summary?.today ?? "-"} desc={formatDay(todayDate())} icon={CalendarClock} tone="blue" />
        <PremiumStatCard compact title="Minggu Ini" value={summary?.week ?? "-"} desc="Senin–Minggu" icon={CalendarRange} tone="indigo" />
        <PremiumStatCard compact title="Pola Aktif" value={summary?.active_patterns ?? "-"} desc="Pola mingguan" icon={Repeat} tone="emerald" />
        <PremiumStatCard compact title="Pengajuan" value={summary?.pending_requests ?? "-"} desc="Belum diputus" icon={Inbox} tone="amber" />
      </div>
      {summary?.pending_requests > 0 && (
        <p className="text-xs font-semibold text-amber-700">
          Tinjau pengajuan di <Link to="/admin/reschedule-requests" className="underline">pindah jadwal</Link> atau <Link to="/admin/location-requests" className="underline">pindah lokasi</Link>.
        </p>
      )}

      {dataSource === "session" && !isWeek && (
        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 w-fit">
          {PERIODS.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={period === value}
              onClick={() => { setPeriod(value); setFilters((f) => ({ ...f, page: 1 })); }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold cursor-pointer ${period === value ? "bg-white text-brand-600 shadow-xs" : "text-slate-500 hover:text-slate-900"}`}>
              {label}
            </button>
          ))}
        </div>
      )}

      {isWeek && dataSource === "session" && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" aria-label="Minggu sebelumnya" onClick={() => setWeekAnchor(addDays(weekStart, -7))} className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 cursor-pointer"><ChevronLeft size={16} /></button>
          <button type="button" aria-label="Minggu berikutnya" onClick={() => setWeekAnchor(addDays(weekStart, 7))} className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 cursor-pointer"><ChevronRight size={16} /></button>
          <button type="button" onClick={() => setWeekAnchor(todayDate())} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer">Minggu ini</button>
          <p className="text-sm font-bold text-slate-800">{formatDay(weekStart, { day: "numeric", month: "short" })} – {formatDay(weekDates[6], { day: "numeric", month: "short", year: "numeric" })}</p>
        </div>
      )}

      {/* TOOLBAR: FILTERS & VIEWS */}
      <div className="bg-slate-50/80 border border-slate-200/80 p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative w-full max-w-xs">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari kelas, mapel, tentor..."
              value={filters.keyword}
              onChange={(e) => setFilters({ ...filters, keyword: e.target.value, page: 1 })}
              className="w-full border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-sm font-medium text-slate-800 bg-white placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 shadow-2xs"
            />
          </div>
          {dataSource === "session" && (
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
              className="border border-slate-200 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 shadow-2xs cursor-pointer"
            >
              <option value="">Semua Status</option>
              {SESSION_STATUSES.map((value) => <option key={value} value={value}>{statusInfo(value).label}</option>)}
            </select>
          )}
        </div>

        {/* View Switcher & Utility Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200">
            {[
              { id: "timeline", icon: LayoutList, label: "Timeline" },
              { id: "table", icon: Table, label: "Tabel" },
              { id: "week", icon: CalendarDays, label: "Minggu" },
            ].map((v) => (
              <button
                key={v.id}
                onClick={() => setViewMode(v.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  viewMode === v.id ? "bg-white text-brand-600 shadow-xs" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <v.icon size={14} /> <span className="hidden sm:inline">{v.label}</span>
              </button>
            ))}
          </div>

          <RefreshButton onClick={refreshAll} loading={loading} />
        </div>
      </div>

      <ScheduleLegend showStatus={dataSource === "session"} />

      {/* RENDER VIEWS (Menggunakan Component yang sama dengan handler handleSelectRow) */}
      {loading ? (
        <div className="p-12 flex flex-col items-center justify-center text-slate-500 font-semibold text-sm">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-brand-500 border-t-transparent mb-3"></div>
          Memuat data operasional...
        </div>
      ) : (
        <>
          {viewMode === "table" && 
            <SessionTable 
              data={data} 
              dataSource={dataSource} 
              onSelectSession={handleSelectRow} 
              pagination={pagination} // 🟢 Teruskan state pagination
              onPageChange={(newPage, perPage) => setFilters(prev => ({ ...prev, page: newPage, ...(perPage ? { perPage } : {}) }))}
           />}
          {viewMode === "timeline" && 
            <SessionTimeline 
              data={data} 
              dataSource={dataSource} 
              onSelectSession={handleSelectRow} 
              pagination={pagination} 
              onPageChange={(newPage, perPage) => setFilters(prev => ({ ...prev, page: newPage, ...(perPage ? { perPage } : {}) }))} />}
          {viewMode === "week" && 
            <SessionWeek
              data={data}
              dataSource={dataSource}
              weekDates={weekDates}
              today={todayDate()}
              total={pagination.total}
              onSelectSession={handleSelectRow} />}
        </>
      )}

      {/* 🟢 RENDER MODALS & DRAWERS */}
      <ScheduleWizardModal 
        open={isWizardOpen} 
        onClose={() => setIsWizardOpen(false)} 
        onSuccess={handleDone}
      />

      {/* Drawer Mode SESSION */}
      <SessionPreview 
        open={!!selectedSession} 
        session={selectedSession} 
        onClose={() => setSelectedSession(null)} 
        onActionComplete={handleDone}
      />

      {/* Drawer Mode MASTER */}
      <MasterPreview 
        open={!!selectedMaster} 
        master={selectedMaster} 
        onClose={() => setSelectedMaster(null)} 
        onEditPattern={() => setIsEditPatternOpen(true)}
        onToggleStatus={() => handleToggleStatus(selectedMaster.id, selectedMaster.is_active)}
        onActionComplete={handleDone}
      />

      {/* Modal Edit Pola (Hanya dipanggil dari Master) */}
      <EditPatternModal 
        open={isEditPatternOpen} 
        schedule={selectedMaster} 
        onClose={() => setIsEditPatternOpen(false)}
        onSuccess={handleDone}
      />
    </div>
  );
}

// Legenda warna: warna kartu = jenis kelas (lokasi), pita kiri / badge = status sesi
function ScheduleLegend({ showStatus }) {
  const types = [
    ["bg-blue-50 border-blue-300", "Reguler", "di gedung bimbel"],
    ["bg-emerald-50 border-emerald-300", "Private", "di rumah siswa"],
    ["bg-purple-50 border-purple-300", "Online", "dari mana saja"],
  ];
  const statuses = ["SCHEDULED", "IN_PROGRESS", "COMPLETED", "RESCHEDULED", "CANCELLED"].map((value) => statusInfo(value));
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-gray-100 bg-slate-50/70 px-4 py-3 text-xs text-gray-600">
      <span className="font-black text-gray-500 uppercase tracking-wider text-[10px]">Jenis kelas</span>
      {types.map(([cls, label, hint]) => (
        <span key={label} className="flex items-center gap-1.5"><span className={`w-4 h-3 rounded border ${cls}`} /> <b className="text-gray-800">{label}</b> <span className="text-gray-400">{hint}</span></span>
      ))}
      {showStatus && <span className="font-black text-gray-500 uppercase tracking-wider text-[10px] ml-2">Status</span>}
      {showStatus && statuses.map(({ label, ribbon }) => (
        <span key={label} className="flex items-center gap-1.5"><span className={`w-1.5 h-3.5 rounded ${ribbon}`} /> {label}</span>
      ))}
    </div>
  );
}
