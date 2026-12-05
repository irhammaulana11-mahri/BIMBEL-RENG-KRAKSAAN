import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRightLeft, AlertCircle, MapPinned, Video, X } from "lucide-react";
import ModalIcon from "@/components/ui/ModalIcon";
import LocationChangeModal from "../../components/shared/LocationChangeModal";
import Toast from "../../components/ui/Toast";
import { useToast } from "../../hooks/useToast";
import ConfirmationModal from "../../components/ui/confirmation/ConfirmationModal";
import {
  getParentSchedules, getParentSession, requestParentReschedule, getParentRescheduleRequests, cancelParentRescheduleRequest,
  requestParentLocationChange, cancelParentLocationRequest, getParentLocationRequests, ATTENDANCE_LABEL, requestStatus, formatSessionDate, dateOffset,
} from "@/services/parent/parentService";
import { getApiErrorMessage } from "@/utils/apiError";
import { currentPeriod } from "@/utils/format";
import DateField from "@/components/ui/DateField";
import TimeField from "@/components/ui/TimeField";
import { fromIsoDate } from "@/utils/date";
import AttendanceRecap from "@/components/shared/AttendanceRecap";
import { recapByChild } from "@/utils/attendance";
import AgendaHeader from "@/components/shared/agenda/AgendaHeader";
import AgendaList from "@/components/shared/agenda/AgendaList";
import AgendaRow from "@/components/shared/agenda/AgendaRow";
import RowMenu from "@/components/shared/agenda/RowMenu";
import RequestsPanel from "@/components/shared/agenda/RequestsPanel";
import SessionDetailModal from "@/components/shared/agenda/SessionDetailModal";
import { AGENDA_TABS, agendaRange, groupByDay } from "@/utils/agenda";

export default function ParentSchedulePage() {
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get("tab") === "requests" ? "requests" : "upcoming");
  const [month, setMonth] = useState(currentPeriod());
  const [childFilter, setChildFilter] = useState("");
  const [sessions, setSessions] = useState([]);
  const [children, setChildren] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [requesting, setRequesting] = useState(null);
  const [locating, setLocating] = useState(null);
  const [locationRequests, setLocationRequests] = useState([]);
  const [confirm, setConfirm] = useState({ open: false });
  const { toast, showSuccess, showError, hideToast } = useToast();

  const load = async () => {
    try {
      const [sched, reqs, locs] = await Promise.all([
        // Tab Pengajuan tidak menampilkan sesi, tetapi daftar anak tetap dipakai
        getParentSchedules({ ...agendaRange(tab === "requests" ? "upcoming" : tab, month, dateOffset(0)), student_id: childFilter || undefined }),
        getParentRescheduleRequests(),
        getParentLocationRequests(),
      ]);
      setLocationRequests(locs.data.data || []);
      setSessions(sched.data.data || []);
      setChildren(sched.data.children || []);
      setRequests(reqs.data.data || []);
      setError("");
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal memuat jadwal."));
    } finally {
      setLoading(false);
    }
  };

  const reload = () => { setLoading(true); load(); };

  useEffect(() => { reload(); }, [tab, month, childFilter]);

  const pending = [...requests, ...locationRequests].filter((r) => r.status === "PENDING").length;

  const handleCancel = (req) => setConfirm({
    open: true,
    title: "Batalkan Pengajuan?",
    message: `Pengajuan pindah jadwal ${req.session?.subject_name} (${formatSessionDate(req.original_date)}) akan dibatalkan.`,
    variant: "warning",
    onConfirm: async () => {
      setConfirm({ open: false });
      try {
        const res = await cancelParentRescheduleRequest(req.id);
        showSuccess(res.data.message);
        load();
      } catch (err) {
        showError(getApiErrorMessage(err, "Gagal membatalkan pengajuan."));
      }
    },
  });

  // Anak pertama di sesi dipakai sebagai acuan kepemilikan sesi
  const submitLocation = async (form) => {
    const res = await requestParentLocationChange(locating.id, { ...form, student_id: locating.children[0]?.id });
    setLocating(null);
    showSuccess(res.data.message);
    load();
  };

  const handleCancelLocation = (session) => setConfirm({
    open: true,
    title: "Batalkan Pengajuan Lokasi?",
    message: `Pengajuan lokasi "${session.my_location_request.location_name}" untuk sesi ${session.subject_name} akan dibatalkan.`,
    variant: "warning",
    onConfirm: async () => {
      setConfirm({ open: false });
      try {
        const res = await cancelParentLocationRequest(session.my_location_request.id);
        showSuccess(res.data.message);
        load();
      } catch (err) {
        showError(getApiErrorMessage(err, "Gagal membatalkan pengajuan."));
      }
    },
  });

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <Toast show={toast.show} message={toast.message} type={toast.type} onClose={hideToast} />

      <AgendaHeader
        title="Jadwal Belajar"
        subtitle="Sesi kelas anak, kehadiran, dan yang dibahas di tiap sesi."
        tabs={[...AGENDA_TABS, { value: "requests", label: "Pengajuan", badge: pending }]}
        tab={tab} onTab={setTab} month={month} onMonth={setMonth}
        onRefresh={reload} loading={loading}
      >
        {children.length > 1 && tab !== "requests" && (
          <select aria-label="Pilih anak" value={childFilter} onChange={(e) => setChildFilter(e.target.value)} className="rounded-xl border px-3 py-2 text-sm bg-white">
            <option value="">Semua anak</option>
            {children.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
      </AgendaHeader>

      {tab === "requests" ? (
        <RequestsPanel
          reschedules={requests} locations={locationRequests} onCancelReschedule={handleCancel}
          onCancelLocation={(r) => handleCancelLocation({ subject_name: r.session?.subject_name, my_location_request: r })}
        />
      ) : (
        <>
          {!loading && !error && <AttendanceRecap items={recapByChild(sessions)} />}
          <AgendaList
            tab={tab} days={groupByDay(sessions, tab)} loading={loading} error={error} onRetry={reload}
            renderRow={(s) => (
              <ParentSessionRow
                key={s.id} session={s} onOpen={() => setSelected(s.id)}
                onRequest={() => setRequesting(s)} onRequestLocation={() => setLocating(s)} onCancelLocation={() => handleCancelLocation(s)}
              />
            )}
          />
        </>
      )}

      <SessionDetailModal sessionId={selected} fetchSession={getParentSession} onClose={() => setSelected(null)} />
      <RescheduleModal
        session={requesting}
        onClose={() => setRequesting(null)}
        onDone={(message) => { setRequesting(null); showSuccess(message); load(); }}
      />
      <LocationChangeModal open={!!locating} session={locating} onClose={() => setLocating(null)} onSubmit={submitLocation} />
      <ConfirmationModal open={confirm.open} title={confirm.title} message={confirm.message} variant={confirm.variant} onConfirm={confirm.onConfirm} onClose={() => setConfirm({ open: false })} />
    </div>
  );
}

function ParentSessionRow({ session, onOpen, onRequest, onRequestLocation, onCancelLocation }) {
  const pending = session.my_request?.status === "PENDING";
  const locationRequest = session.my_location_request;
  const joinable = session.class_type === "ONLINE" && session.meeting_url && !["COMPLETED", "CANCELLED"].includes(session.status);

  const options = [
    session.can_request && !pending && { label: "Ajukan Pindah Jadwal", icon: ArrowRightLeft, onClick: onRequest },
    session.can_request_location && { label: "Ajukan Lokasi Les Sementara", icon: MapPinned, onClick: onRequestLocation },
    locationRequest?.status === "PENDING" && { label: "Batalkan Pengajuan Lokasi", icon: X, onClick: onCancelLocation },
  ].filter(Boolean);

  return (
    <AgendaRow
      session={session}
      onOpen={onOpen}
      line={`${session.tentor_name || "-"} • ${session.class_name}`}
      menu={options.length > 0 && <RowMenu items={options} />}
      actions={joinable && (
        <a href={session.meeting_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold">
          <Video size={14} /> Link kelas
        </a>
      )}
    >
      <span className="flex flex-wrap gap-1.5 mt-2">
        {session.children.map((c) => (
          <span key={c.id} className="px-2 py-0.5 bg-slate-50 border border-slate-100 rounded-lg text-[11px] font-bold text-gray-700">
            {c.name}
            {c.attendance_status && <span className={`ml-1.5 px-1.5 rounded text-[10px] ${ATTENDANCE_LABEL[c.attendance_status]?.className}`}>{ATTENDANCE_LABEL[c.attendance_status]?.label}</span>}
          </span>
        ))}
      </span>
      {session.note && <span className="block text-xs text-indigo-600 mt-1">Dipindah: {session.note}</span>}
      {pending && (
        <span className="block mt-2 text-xs font-bold text-amber-700 bg-amber-50 rounded-lg px-2 py-1">
          Pengajuan pindah ke {formatSessionDate(session.my_request.proposed_date, { weekday: "short", day: "numeric", month: "short" })} {session.my_request.proposed_start_time} menunggu Admin.
        </span>
      )}
      {locationRequest && (
        <span className="block mt-1 text-xs text-gray-600">
          Lokasi sementara "{locationRequest.location_name}": <span className={`px-1.5 py-0.5 rounded font-bold ${requestStatus(locationRequest)?.className}`}>{requestStatus(locationRequest)?.label}</span>
          {locationRequest.review_note && ` ${locationRequest.review_note}`}
        </span>
      )}
    </AgendaRow>
  );
}

function RescheduleModal({ session, onClose, onDone }) {
  const [form, setForm] = useState({ proposed_date: "", proposed_start_time: "", reason: "", student_id: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!session) return;
    setForm({ proposed_date: "", proposed_start_time: session.start_time, reason: "", student_id: session.children.length === 1 ? session.children[0].id : "" });
    setError("");
  }, [session]);

  if (!session) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await requestParentReschedule(session.id, { ...form, student_id: form.student_id || undefined });
      onDone(res.data.message);
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal mengirim pengajuan."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-[9999] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b pb-3 mb-4">
          <div className="flex items-start gap-3">
            <ModalIcon icon={ArrowRightLeft} />
            <div>
              <h3 className="text-lg font-black text-gray-950 tracking-tight">Ajukan Pindah Jadwal</h3>
              <p className="text-xs text-gray-500">{session.subject_name} • {formatSessionDate(session.session_date, { weekday: "short", day: "numeric", month: "short" })} {session.start_time}-{session.end_time}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-3 bg-amber-50 text-amber-800 border border-amber-100 rounded-xl flex items-start gap-2 text-xs font-medium">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>Sesi ini diikuti seluruh siswa kelas {session.class_name}. Admin akan menyesuaikan dengan jadwal tentor & siswa lain, dan dapat mengusulkan jam berbeda.</span>
          </div>
          {session.children.length > 1 && (
            <div>
              <label className="text-xs font-bold text-gray-400 uppercase">Untuk Anak</label>
              <select value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })} className="w-full border border-gray-200 rounded-xl p-3 mt-1.5 text-sm bg-white">
                <option value="">Semua anak di kelas ini</option>
                {session.children.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-gray-400 uppercase">Tanggal Pengganti</label>
              <DateField minDate={fromIsoDate(dateOffset(0))} required value={form.proposed_date} onChange={(v) => setForm({ ...form, proposed_date: v })} className="w-full border border-gray-200 rounded-xl p-3 mt-1.5 text-sm" />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-400 uppercase">Jam Mulai</label>
              <TimeField required value={form.proposed_start_time} onChange={(v) => setForm({ ...form, proposed_start_time: v })} className="w-full border border-gray-200 rounded-xl p-3 mt-1.5 text-sm font-mono" />
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-gray-400 uppercase">Alasan</label>
            <textarea required minLength={5} maxLength={500} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Contoh: Anak ada ujian sekolah di jam yang sama." className="w-full border border-gray-200 rounded-xl p-3 mt-1.5 text-sm min-h-[70px]" />
          </div>
          {error && <p className="text-sm font-medium text-red-600">{error}</p>}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-gray-200 font-bold text-sm rounded-xl hover:bg-gray-50">Batal</button>
            <button type="submit" disabled={saving} className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-sm rounded-xl">{saving ? "Mengirim..." : "Kirim Pengajuan"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
