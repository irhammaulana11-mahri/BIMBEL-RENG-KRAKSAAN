import { useState, useEffect, useCallback } from "react";
import { Search, PlayCircle, X, CalendarClock, ArrowRightCircle, AlertTriangle, Users } from "lucide-react";
import ModalIcon from "@/components/ui/ModalIcon";
import { useNavigate } from "react-router-dom";
import { getTentorSchedules, requestReschedule, getTentorRescheduleRequests, cancelTentorRescheduleRequest, requestLocationChange, getTentorLocationRequests, cancelTentorLocationRequest } from "@/services/tentor/scheduleService";
import LocationChangeModal from "../../components/shared/LocationChangeModal";
import { APP_ROUTES } from "../../components/constants/routes";
import SessionDetailDrawer from "../../components/tentor/SessionDetailDrawer"; // Komponen terpisah
import ConfirmationModal from "../../components/ui/confirmation/ConfirmationModal";
import Toast from "../../components/ui/Toast";
import { useToast } from "../../hooks/useToast";
import { formatSessionDate, dateOffset } from "@/services/parent/parentService";
import { getApiErrorMessage } from "@/utils/apiError";
import { currentPeriod } from "@/utils/format";
import DateField from "@/components/ui/DateField";
import TimeField from "@/components/ui/TimeField";
import { fromIsoDate } from "@/utils/date";
import AgendaHeader from "@/components/shared/agenda/AgendaHeader";
import AgendaList from "@/components/shared/agenda/AgendaList";
import AgendaRow from "@/components/shared/agenda/AgendaRow";
import RequestsPanel from "@/components/shared/agenda/RequestsPanel";
import { AGENDA_TABS, groupByDay } from "@/utils/agenda";

const FILTER_MODE = { upcoming: "mendatang", history: "riwayat", month: "bulanan" };

export default function TentorSchedulePage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [schedules, setSchedules] = useState([]);
  const [tab, setTab] = useState("upcoming");
  const [month, setMonth] = useState(currentPeriod()); // YYYY-MM (waktu lokal)
  const [keyword, setKeyword] = useState("");
  const [selectedSession, setSelectedSession] = useState(null);
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [requests, setRequests] = useState([]);
  const [locationRequests, setLocationRequests] = useState([]);
  const [isLocationOpen, setIsLocationOpen] = useState(false);
  const [confirm, setConfirm] = useState({ open: false });
  const { toast, showSuccess, showError, hideToast } = useToast();
  

  const fetchSchedules = useCallback(async () => {
    if (tab === "requests") { setLoading(false); return; }
    setLoading(true);
    try {
      const res = await getTentorSchedules({ filter_mode: FILTER_MODE[tab], month, keyword });
      setSchedules(res.data?.data || []);
      setError("");
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal memuat jadwal."));
    } finally {
      setLoading(false);
    }
  }, [tab, month, keyword]);

  // Jeda singkat agar tidak memuat di setiap ketikan pencarian
  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => fetchSchedules(), 300);
    return () => clearTimeout(timer);
  }, [fetchSchedules]);

  const fetchRequests = () => {
    getTentorRescheduleRequests().then((res) => setRequests(res.data.data || [])).catch(() => {});
    getTentorLocationRequests().then((res) => setLocationRequests(res.data.data || [])).catch(() => {});
  };

  // Dipanggil LocationChangeModal; error dilempar kembali agar tampil di modal
  const submitLocation = async (form) => {
    const res = await requestLocationChange(selectedSession.id, form);
    showSuccess(res.data.message);
    setIsLocationOpen(false);
    setSelectedSession(null);
    fetchRequests();
  };

  const handleCancelLocation = (req) => setConfirm({
    open: true,
    title: "Batalkan Pengajuan Lokasi?",
    message: `Pengajuan lokasi "${req.location_name}" untuk ${req.session?.subject_name} akan dibatalkan.`,
    variant: "warning",
    onConfirm: async () => {
      setConfirm({ open: false });
      try {
        const res = await cancelTentorLocationRequest(req.id);
        showSuccess(res.data.message);
        fetchRequests();
      } catch (error) {
        showError(getApiErrorMessage(error, "Gagal membatalkan pengajuan."));
      }
    },
  });

  useEffect(() => { fetchRequests(); }, []);

  // --- ACTIONS ---
  const handleContinueSession = (sessionId) => {
    setSelectedSession(null);
    navigate(APP_ROUTES.TENTOR.WORKSPACE(sessionId));
  };

  // Dipanggil RescheduleModal; error dilempar kembali agar tampil di modal
  const submitReschedule = async (formData) => {
    const res = await requestReschedule(selectedSession.id, formData);
    showSuccess(res.data.message);
    setIsRescheduleOpen(false);
    setSelectedSession(null);
    fetchSchedules();
    fetchRequests();
  };

  const handleCancelRequest = (req) => setConfirm({
    open: true,
    title: "Batalkan Pengajuan?",
    message: `Pengajuan reschedule ${req.session?.subject_name} (${formatSessionDate(req.original_date)}) akan dibatalkan.`,
    variant: "warning",
    onConfirm: async () => {
      setConfirm({ open: false });
      try {
        const res = await cancelTentorRescheduleRequest(req.id);
        showSuccess(res.data.message);
        fetchRequests();
      } catch (error) {
        showError(getApiErrorMessage(error, "Gagal membatalkan pengajuan."));
      }
    },
  });

  const refresh = () => { fetchSchedules(); fetchRequests(); };
  const pending = [...requests, ...locationRequests].filter((r) => r.status === "PENDING").length;

  return (
    <div className="page-card space-y-6 animate-in fade-in">
      <Toast show={toast.show} message={toast.message} type={toast.type} onClose={hideToast} />

      <AgendaHeader
        title="Jadwal Mengajar"
        subtitle="Sesi mengajar Anda dan absensi yang masih perlu dilengkapi."
        tabs={[...AGENDA_TABS, { value: "requests", label: "Pengajuan", badge: pending }]}
        tab={tab} onTab={setTab} month={month} onMonth={setMonth}
        onRefresh={refresh} loading={loading}
      >
        {tab !== "requests" && (
          <div className="relative w-full sm:w-64 sm:ml-auto">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" aria-label="Cari kelas atau mapel" placeholder="Cari kelas, mapel..." value={keyword} onChange={(e) => setKeyword(e.target.value)} className="w-full pl-9 pr-3 py-2 text-xs font-bold border border-gray-300 rounded-xl outline-none focus:border-blue-500" />
          </div>
        )}
      </AgendaHeader>

      {tab === "requests" ? (
        <RequestsPanel reschedules={requests} locations={locationRequests} onCancelReschedule={handleCancelRequest} onCancelLocation={handleCancelLocation} />
      ) : (
        <AgendaList
          tab={tab} days={groupByDay(schedules, tab)} loading={loading} error={error} onRetry={fetchSchedules}
          emptyTitle="Belum ada sesi mengajar"
          renderRow={(item) => (
            <TentorSessionRow key={item.id} session={item} onOpen={() => setSelectedSession(item)} onWorkspace={() => handleContinueSession(item.id)} />
          )}
        />
      )}

      {/* Komponen Eksternal */}
      <SessionDetailDrawer 
        isOpen={!!selectedSession} 
        session={selectedSession} 
        onClose={() => setSelectedSession(null)}
        onContinueSession={handleContinueSession}
        onOpenReschedule={() => setIsRescheduleOpen(true)}
        onOpenLocation={() => setIsLocationOpen(true)}
      />
      <RescheduleModal open={isRescheduleOpen} session={selectedSession} onClose={() => setIsRescheduleOpen(false)} onSubmit={submitReschedule} />
      <LocationChangeModal open={isLocationOpen} session={selectedSession} onClose={() => setIsLocationOpen(false)} onSubmit={submitLocation} />
      <ConfirmationModal open={confirm.open} title={confirm.title} message={confirm.message} variant={confirm.variant} onConfirm={confirm.onConfirm} onClose={() => setConfirm({ open: false })} />
    </div>
  );
}

function TentorSessionRow({ session, onOpen, onWorkspace }) {
  const running = session.status === "IN_PROGRESS";
  const openable = running || ["SCHEDULED", "RESCHEDULED", "PREPARING"].includes(session.status);
  const missing = session.attendance_missing > 0;
  const button = "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold";

  return (
    <AgendaRow
      session={session}
      onOpen={onOpen}
      line={session.class_name}
      actions={(openable || missing) && (
        <>
          {missing && (
            <button type="button" onClick={onWorkspace} className={`${button} bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100`}>
              <AlertTriangle size={14} /> Absensi belum lengkap ({session.attendance_missing})
            </button>
          )}
          {openable && (
            <button type="button" onClick={onOpen} className={`${button} text-white ${running ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700"}`}>
              {running ? <><ArrowRightCircle size={14} /> Lanjutkan Sesi</> : <><PlayCircle size={14} /> Buka Sesi</>}
            </button>
          )}
        </>
      )}
    >
      <span className="flex items-center gap-1 text-xs text-gray-500 mt-0.5"><Users size={12} className="shrink-0" /> {session.total_students} siswa • Pertemuan {session.meeting_no}</span>
    </AgendaRow>
  );
}

function RescheduleModal({ open, session, onClose, onSubmit }) {
  const [formData, setFormData] = useState({ proposed_date: "", proposed_time: "", reason: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setFormData({ proposed_date: "", proposed_time: session?.start_time?.slice(0, 5) || "", reason: "" });
      setError("");
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSubmit(formData);
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal mengirim pengajuan reschedule."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-gray-100 flex justify-between items-center">
          <div className="flex items-start gap-3">
            <ModalIcon icon={CalendarClock} />
            <div>
              <h3 className="font-black text-gray-900 text-sm">Ajukan Reschedule</h3>
              {session && <p className="text-[11px] text-gray-500">{session.subject_name} • {session.class_name} • {session.start_time}</p>}
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700"><X size={18}/></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1 block">Usulan Tanggal Baru</label>
            <DateField required minDate={fromIsoDate(dateOffset(0))} value={formData.proposed_date} onChange={(v) => setFormData({...formData, proposed_date: v})} className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm font-semibold outline-none focus:border-indigo-500" />
          </div>
          <div>
            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1 block">Usulan Jam Mulai</label>
            <TimeField required value={formData.proposed_time} onChange={(v) => setFormData({...formData, proposed_time: v})} className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm font-semibold outline-none focus:border-indigo-500" />
            <p className="text-[10px] text-gray-400 mt-1">Durasi mengikuti sesi semula.</p>
          </div>
          <div>
            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1 block">Alasan</label>
            <textarea required minLength={5} maxLength={255} value={formData.reason} onChange={e => setFormData({...formData, reason: e.target.value})} rows="3" placeholder="Sebutkan alasan..." className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm font-semibold outline-none focus:border-indigo-500 resize-none"></textarea>
          </div>
          {error && <p className="text-sm font-medium text-red-600">{error}</p>}
          <div className="pt-2">
            <button type="submit" disabled={saving} className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-sm font-black shadow-sm">{saving ? "Mengirim..." : "Kirim Pengajuan"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
