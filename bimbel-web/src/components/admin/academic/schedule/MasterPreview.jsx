import { useEffect, useState } from "react";
import { addScheduleSessions, deleteSchedule, getPatternOverview } from "@/services/academic/scheduleService";
import { X, CalendarClock, Clock, User, MapPin, Edit2, PlayCircle, PauseCircle, CalendarPlus, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/ui/confirmation";
import { getApiErrorMessage } from "@/utils/apiError";
import { deactivatePatternMessage, deletePatternMessage, formatDay } from "@/utils/schedule";
import { DAY_MAP } from "@/components/constants/schedule.constants"; // pastikan path sesuai
import DateField from "@/components/ui/DateField";
import { fromIsoDate } from "@/utils/date";
import { todayDate } from "@/utils/format";

export default function MasterPreview({ open, master, onClose, onEditPattern, onToggleStatus, onActionComplete }) {
  const { confirm } = useConfirm();
  const [stats, setStats] = useState(null);
  const [version, setVersion] = useState(0); // memuat ulang rekap setelah menambah pertemuan
  const [extra, setExtra] = useState({ count: 4, start_date: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setError("");
    setExtra({ count: 4, start_date: "" });
  }, [open, master?.id]);

  // Rekap sesi hasil generate dari pola ini
  useEffect(() => {
    setStats(null);
    if (open && master?.id) getPatternOverview(master.id).then((res) => setStats(res.data.data)).catch(() => setStats(null));
  }, [open, master?.id, master?.is_active, version]);

  if (!open || !master) return null;

  const isActive = master.is_active || master.status === "ACTIVE";

  const run = async (action) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal memproses pola jadwal."));
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async () => {
    if (isActive) {
      const ok = await confirm({
        title: "Nonaktifkan Pola",
        message: deactivatePatternMessage(master, stats?.upcoming ?? 0),
        confirmText: "Ya, Nonaktifkan",
        variant: "danger",
      });
      if (!ok) return;
    }
    setError("");
    onToggleStatus();
  };

  const handleAddSessions = (e) => {
    e.preventDefault();
    run(async () => {
      const res = await addScheduleSessions(master.id, { count: Number(extra.count), start_date: extra.start_date || null });
      setVersion((v) => v + 1);
      onActionComplete?.(res.data?.message);
    });
  };

  const handleDelete = async () => {
    const ok = await confirm({
      title: "Hapus Pola",
      message: deletePatternMessage(master, stats?.upcoming ?? 0),
      confirmText: "Ya, Hapus",
      variant: "danger",
    });
    if (!ok) return;
    run(async () => {
      const res = await deleteSchedule(master.id);
      onClose();
      onActionComplete?.(res.data?.message);
    });
  };

  return (
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/30 backdrop-sm z-40 transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <div className="fixed inset-y-0 right-0 w-full md:w-[400px] bg-white shadow-2xl z-50 flex flex-col transform transition-transform duration-300 ease-in-out">
        
        {/* HEADER */}
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between shrink-0 bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-100 text-amber-600 rounded-lg">
              <CalendarClock size={20} />
            </div>
            <div>
              <h3 className="text-sm font-black text-gray-900">Detail Pola Mingguan</h3>
              <p className="text-xs font-semibold text-gray-500">Dipakai untuk membuat sesi</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-200 rounded-lg transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* BODY CONTENT */}
        <div className="p-6 flex-1 overflow-y-auto space-y-6">
          
          <div className="text-center">
            <span className={`inline-block px-3 py-1 text-[10px] font-black uppercase rounded-full mb-3 ${
              isActive ? "bg-emerald-100 text-emerald-700" : "bg-gray-200 text-gray-600"
            }`}>
              {isActive ? "Status: AKTIF" : "Status: NONAKTIF"}
            </span>
            <h2 className="text-2xl font-black text-gray-900 leading-tight">{master.subject_name}</h2>
            <p className="text-sm font-bold text-amber-600 mt-1">{master.class_name}</p>
          </div>

          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 space-y-4">
            <div className="flex items-start gap-3">
              <Clock size={18} className="text-amber-500 mt-0.5" />
              <div>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Pola Waktu</p>
                <p className="text-sm font-bold text-gray-800">
                  Tiap Hari {DAY_MAP[master.day_of_week] ?? master.session_date}
                </p>
                <p className="text-xs font-semibold text-gray-500">{master.start_time} - {master.end_time} WIB</p>
              </div>
            </div>

            <div className="flex items-start gap-3 pt-3 border-t border-gray-100">
              <User size={18} className="text-amber-500 mt-0.5" />
              <div>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Tentor Pengampu</p>
                <p className="text-sm font-bold text-gray-800">{master.tentor_name}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 pt-3 border-t border-gray-100">
              <MapPin size={18} className="text-amber-500 mt-0.5" />
              <div>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Fasilitas / Lokasi</p>
                <p className="text-sm font-bold text-gray-800">{master.place_label}</p>
                {master.meeting_url && (
                  <a href={master.meeting_url} target="_blank" rel="noreferrer" className="text-xs font-bold text-blue-600 hover:underline break-all mt-1 block">
                    {master.meeting_url}
                  </a>
                )}
              </div>
            </div>
          </div>
          
          {stats && (
            <div className="space-y-2">
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Sesi dari Pola Ini ({stats.total})</p>
              <div className="grid grid-cols-5 gap-1.5 text-center">
                {[
                  ["Terjadwal", stats.by_status.SCHEDULED, "bg-slate-50 border-slate-200 text-slate-700"],
                  ["Dipindah", stats.by_status.RESCHEDULED, "bg-amber-50 border-amber-100 text-amber-700"],
                  ["Berjalan", stats.by_status.IN_PROGRESS, "bg-blue-50 border-blue-100 text-blue-700"],
                  ["Selesai", stats.by_status.COMPLETED, "bg-emerald-50 border-emerald-100 text-emerald-700"],
                  ["Batal", stats.by_status.CANCELLED, "bg-rose-50 border-rose-100 text-rose-700"],
                ].map(([label, value, cls]) => (
                  <div key={label} className={`rounded-lg border py-1.5 ${cls}`}>
                    <p className="text-base font-black">{value}</p>
                    <p className="text-[9px] font-bold uppercase">{label}</p>
                  </div>
                ))}
              </div>
              {stats.total > 0 && (
                <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                  <div className="h-full bg-emerald-500" style={{ width: `${Math.round((stats.by_status.COMPLETED / stats.total) * 100)}%` }} />
                </div>
              )}
              <p className="text-xs text-gray-600">
                {stats.next ? <>Sesi berikutnya: <b>{formatDay(stats.next.session_date)}</b> (pertemuan ke-{stats.next.meeting_no})</> : "Tidak ada sesi mendatang."}
              </p>
            </div>
          )}

          {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700" role="alert">{error}</p>}

          {isActive && (
            <form onSubmit={handleAddSessions} className="rounded-2xl border border-gray-100 p-4 space-y-3">
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Tambah Pertemuan</p>
              <div className="grid grid-cols-[5rem_1fr] gap-2">
                <label className="text-xs font-bold text-gray-600">
                  Jumlah
                  <input type="number" min="1" max="52" required value={extra.count} onChange={(e) => setExtra({ ...extra, count: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-gray-200 px-2.5 py-2 text-sm" />
                </label>
                <label className="text-xs font-bold text-gray-600">
                  Mulai tanggal (opsional)
                  <DateField minDate={fromIsoDate(todayDate())} value={extra.start_date} onChange={(v) => setExtra({ ...extra, start_date: v })}
                    className="mt-1 w-full rounded-xl border border-gray-200 px-2.5 py-2 text-sm" />
                </label>
              </div>
              <p className="text-xs text-gray-500">Mingguan sesuai hari pola. Tanpa tanggal, dilanjutkan setelah sesi terakhir.</p>
              <button type="submit" disabled={busy} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50">
                <CalendarPlus size={16} /> Tambah Pertemuan
              </button>
            </form>
          )}

          <button type="button" onClick={handleDelete} disabled={busy} className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:underline disabled:opacity-50">
            <Trash2 size={14} /> Hapus pola
          </button>

          <div className="p-4 bg-amber-50/50 border border-amber-100 rounded-xl">
             <p className="text-xs font-medium text-amber-800 text-center">
               {isActive
                 ? "Mengubah pola bisa diterapkan ke sesi yang belum berjalan; sesi yang sudah selesai tidak berubah."
                 : "Pola nonaktif: tidak dipakai lagi untuk sesi baru. Aktifkan kembali untuk mengubah pola."}
             </p>
          </div>

        </div>

        {/* FOOTER ACTION BUTTONS */}
        <div className="p-5 border-t border-gray-100 bg-white grid grid-cols-2 gap-3 shrink-0">
          <button 
            onClick={handleToggle}
            className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 font-bold text-xs rounded-xl shadow-sm transition-colors border ${
              isActive 
                ? "bg-white border-gray-200 text-gray-700 hover:bg-gray-50" 
                : "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
            }`}
          >
            {isActive ? <><PauseCircle size={16} /> Nonaktifkan</> : <><PlayCircle size={16} /> Aktifkan Pola</>}
          </button>
          
          <button 
            onClick={onEditPattern}
            disabled={!isActive}
            title={isActive ? "" : "Aktifkan pola terlebih dahulu"}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-xl shadow-sm shadow-amber-500/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Edit2 size={16} /> Ubah Pola
          </button>
        </div>
      </div>
    </>
  );
}