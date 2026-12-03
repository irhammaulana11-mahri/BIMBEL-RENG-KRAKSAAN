import { useState, useEffect, useCallback } from "react";
import { Plus, Search, CalendarDays, Table, LayoutList, RotateCcw, RefreshCw } from "lucide-react";

// 🟢 Reusable Views
import SessionTable from "../../../components/admin/academic/schedule/views/SessionTable";
import SessionTimeline from "../../../components/admin/academic/schedule/views/SessionTimeline";
import SessionWeek from "../../../components/admin/academic/schedule/views/SessionWeek";
import ScheduleWizardModal from "../../../components/admin/academic/schedule/ScheduleWizardModal";

// 🟢 Drawers & Modals (Dipisah berdasarkan entitas)
import SessionPreview from "../../../components/admin/academic/schedule/SessionPreview";
import MasterPreview from "../../../components/admin/academic/schedule/MasterPreview";
import EditPatternModal from "../../../components/admin/academic/schedule/EditPatternModal";
import { getSchedules,getSessions,toggleScheduleStatus } from "@/services/academic/scheduleService";
import Toast from "../../../components/ui/Toast";
import { useToast } from "../../../hooks/useToast";
import PageHeader from "../../../components/ui/PageHeader";
import Button from "../../../components/ui/Button";

export default function SchedulePage() {
  const [dataSource, setDataSource] = useState("session"); 
  const [viewMode, setViewMode] = useState("table"); 
  const { toast, showSuccess, showError, hideToast } = useToast();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  // 🟢 Tambahkan page dan perPage ke default filter
  const [filters, setFilters] = useState({ keyword: "", status: "", page: 1, perPage: 15 });

  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [pagination, setPagination] = useState({ 
      page: 1, 
      perPage: 15,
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
    setLoading(true);
    try {
      const endpoint = dataSource === "session" ? getSessions(filters) : getSchedules(filters);
      const res = await endpoint;
      const metaResponse = res.data?.meta || res.data;
      setPagination((prev) => ({
        ...prev,
        page: metaResponse?.current_page || 1,
        perPage: metaResponse?.per_page || 15,
        from: metaResponse?.from || 0,
        to: metaResponse?.to || 0,
        total: metaResponse?.total || 0,         // 🟢 Sekarang total akan terbaca (misal: 4)
        lastPage: metaResponse?.last_page || 1,
      }));
      
      const rawData = res.data?.data || [];
      // NORMALISASI DATA (Agar bisa dibaca oleh SessionTable/Timeline)
      const normalizedData = rawData.map((item) => ({
        ...item,
        class_name: item.class_name || item.classroom?.class_name || item.classroom?.name || "-",
        class_type: (item.class_type || item.classroom?.class_type)?.toUpperCase() || "REGULER",
        subject_name: item.subject_name || item.subject?.subject_name || item.subject?.name || "-",
        tentor_name: item.tentor_name || item.tentor?.user?.name || item.tentor?.tentor_name || item.tentor?.name || "Belum Diplot",
        // Label lokasi mengikuti jenis kelas: Online / Rumah <siswa> / Gedung bimbel (+ ruang)
        room_name: item.location_label
          || ({ ONLINE: "Online", PRIVATE: "Rumah siswa" }[(item.class_type || item.classroom?.class_type || "").toUpperCase()])
          || [item.location?.location_name || item.location_name, item.room_name].filter(v => v && v !== "-").join(" • ")
          || "Lokasi belum diatur",
        start_time: item.start_time?.substring(0, 5),
        end_time: item.end_time?.substring(0, 5),
        session_date: item.session_date || item.day_of_week, // Fallback day_of_week untuk Master
        status: item.status || (item.is_active ? "ACTIVE" : "INACTIVE"),
        reason: item.reason || item.note || null,
        note: item.note || null,

      }));

      setData(normalizedData);
      
      // Auto-update Preview jika sedang terbuka
      setSelectedSession((prev) => {
        if (!prev) return null;
        return normalizedData.find(item => item.id === prev.id) || prev;
      });
      
      setSelectedMaster((prev) => {
        if (!prev) return null;
        return normalizedData.find(item => item.id === prev.id) || prev;
      });
    } catch (error) {
      showError("Fetch Error:", error);
    } finally {
      setLoading(false);
    }
  }, [dataSource, filters,pagination.page, pagination.perPage]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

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
      await toggleScheduleStatus(id, !currentStatus);
      showSuccess(`Status Master berhasil diubah menjadi ${!currentStatus ? "Aktif" : "Nonaktif"}.`);
      fetchData(); // Refresh tabel seketika
    } catch (error) {
      showError("Gagal mengubah status", error);
    }
  };

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
        <Toast {...toast} onClose={hideToast} />
      {/* HEADER & TOGGLE DATA SOURCE */}
      <PageHeader
        title="Manajemen Jadwal"
        description="Pusat kontrol operasional sesi kelas dan absensi KBM."
        action={
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                onClick={() => { setDataSource("session"); setFilters({ keyword: "", status: "" }); }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  dataSource === "session" ? "bg-white text-brand-600 shadow-xs" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Agenda Session
              </button>
              <button
                onClick={() => { setDataSource("master"); setFilters({ keyword: "", status: "" }); }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  dataSource === "master" ? "bg-white text-brand-600 shadow-xs" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Master Jadwal
              </button>
            </div>

            <Button onClick={() => setIsWizardOpen(true)}>
              <Plus size={16} /> Auto-Generate Jadwal
            </Button>
          </div>
        }
      />

      {/* TOOLBAR: FILTERS & VIEWS */}
      <div className="bg-slate-50/80 border border-slate-200/80 p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative w-full max-w-xs">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari kelas, subject, tentor..."
              value={filters.keyword}
              onChange={(e) => setFilters({ ...filters, keyword: e.target.value })}
              className="w-full border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-sm font-medium text-slate-800 bg-white placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 shadow-2xs"
            />
          </div>
          {dataSource === "session" && (
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="border border-slate-200 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 shadow-2xs cursor-pointer"
            >
              <option value="">Semua Status</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="ONGOING">Ongoing</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="RESCHEDULED">Rescheduled</option>
            </select>
          )}
        </div>

        {/* View Switcher & Utility Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-slate-200/70 p-0.5 rounded-xl border border-slate-200">
            {[
              { id: "timeline", icon: LayoutList, label: "Timeline" },
              { id: "table", icon: Table, label: "Table" },
              { id: "week", icon: CalendarDays, label: "Week" },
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

          <button
            type="button"
            onClick={() => setFilters({ keyword: "", status: "", page: 1, perPage: 15 })}
            className="p-2 text-slate-500 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors shadow-2xs cursor-pointer"
            title="Reset Filter"
          >
            <RotateCcw size={15} />
          </button>

          <Button type="button" size="sm" onClick={fetchData} disabled={loading}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
          </Button>
        </div>
      </div>

      <ScheduleLegend />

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
              onSelectSession={handleSelectRow} 
              pagination={pagination} 
              onPageChange={(newPage, perPage) => setFilters(prev => ({ ...prev, page: newPage, ...(perPage ? { perPage } : {}) }))} />}
        </>
      )}

      {/* 🟢 RENDER MODALS & DRAWERS */}
      <ScheduleWizardModal 
        open={isWizardOpen} 
        onClose={() => setIsWizardOpen(false)} 
        onSuccess={fetchData} 
      />

      {/* Drawer Mode SESSION */}
      <SessionPreview 
        open={!!selectedSession} 
        session={selectedSession} 
        onClose={() => setSelectedSession(null)} 
        onActionComplete={fetchData} 
      />

      {/* Drawer Mode MASTER */}
      <MasterPreview 
        open={!!selectedMaster} 
        master={selectedMaster} 
        onClose={() => setSelectedMaster(null)} 
        onEditPattern={() => setIsEditPatternOpen(true)}
        onToggleStatus={() => handleToggleStatus(selectedMaster.id, selectedMaster.is_active)}
      />

      {/* Modal Edit Pola (Hanya dipanggil dari Master) */}
      <EditPatternModal 
        open={isEditPatternOpen} 
        schedule={selectedMaster} 
        onClose={() => setIsEditPatternOpen(false)} 
        onSuccess={fetchData} 
      />
    </div>
  );
}

// Legenda warna: warna kartu = jenis kelas (lokasi), pita kiri / badge = status sesi
function ScheduleLegend() {
  const types = [
    ["bg-blue-50 border-blue-300", "Reguler", "di gedung bimbel"],
    ["bg-emerald-50 border-emerald-300", "Private", "di rumah siswa"],
    ["bg-purple-50 border-purple-300", "Online", "dari mana saja"],
  ];
  const statuses = [
    ["bg-slate-300", "Terjadwal"], ["bg-blue-500", "Berlangsung"], ["bg-emerald-500", "Selesai"],
    ["bg-amber-500", "Dipindah"], ["bg-rose-500", "Dibatalkan"],
  ];
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-gray-100 bg-slate-50/70 px-4 py-3 text-xs text-gray-600">
      <span className="font-black text-gray-500 uppercase tracking-wider text-[10px]">Jenis kelas</span>
      {types.map(([cls, label, hint]) => (
        <span key={label} className="flex items-center gap-1.5"><span className={`w-4 h-3 rounded border ${cls}`} /> <b className="text-gray-800">{label}</b> <span className="text-gray-400">{hint}</span></span>
      ))}
      <span className="font-black text-gray-500 uppercase tracking-wider text-[10px] ml-2">Status</span>
      {statuses.map(([cls, label]) => (
        <span key={label} className="flex items-center gap-1.5"><span className={`w-1.5 h-3.5 rounded ${cls}`} /> {label}</span>
      ))}
    </div>
  );
}
