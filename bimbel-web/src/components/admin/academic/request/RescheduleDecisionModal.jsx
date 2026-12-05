import { useEffect, useState } from "react";
import { ArrowRight, CalendarClock } from "lucide-react";
import ModalShell from "@/components/ui/ModalShell";
import DateField from "@/components/ui/DateField";
import TimeField from "@/components/ui/TimeField";
import { approveRescheduleRequest, rejectRescheduleRequest } from "@/services/academic/requestService";
import { validateRescheduleSession } from "@/services/academic/scheduleService";
import { getTentors } from "@/services/admin/tentorService";
import { formatSessionDate } from "@/services/parent/parentService";
import { getApiErrorMessage } from "@/utils/apiError";
import { applyPatternTime, tentorChoices } from "@/utils/schedule";
import { fromIsoDate } from "@/utils/date";
import { todayDate } from "@/utils/format";

const FIELD = "w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-blue-500";
const LABEL = "mb-1.5 block text-xs font-bold text-gray-700";

const minutes = (start, end) => {
  const value = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  return value(end) - value(start);
};

const slot = (date, start) => `${formatSessionDate(date, { weekday: "short", day: "numeric", month: "short" })} ${start}`;

/** Setujui (dengan penyesuaian) atau tolak satu pengajuan pindah jadwal. Dipasang ulang per pengajuan (key). */
export default function RescheduleDecisionModal({ decision, onClose, onDone }) {
  const item = decision?.item;
  const isApprove = decision?.mode === "approve";
  const [form, setForm] = useState(() => ({
    session_date: item && item.proposed_date >= todayDate() ? item.proposed_date : "",
    start_time: item?.proposed_start_time || "",
    end_time: item?.proposed_end_time || "",
    tentor_id: item?.session?.tentor_id || "",
    review_note: "",
  }));
  const [tentors, setTentors] = useState([]);
  const [check, setCheck] = useState(null); // { ok, message }
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const sessionId = item?.session?.id;
  const complete = isApprove && sessionId && form.session_date && form.start_time && form.end_time && form.tentor_id;

  useEffect(() => {
    if (!isApprove) return;
    getTentors({ perPage: 100 })
      .then((res) => setTentors(res.data?.data || res.data || []))
      .catch((err) => setError(getApiErrorMessage(err, "Gagal memuat daftar tentor.")));
  }, [isApprove]);

  // Bentrok diperiksa ulang tiap tanggal, jam, atau tentor diganti
  useEffect(() => {
    setCheck(null);
    if (!complete) return;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        await validateRescheduleSession({ schedule_session_id: sessionId, session_date: form.session_date, start_time: form.start_time, end_time: form.end_time, tentor_id: form.tentor_id });
        if (current) setCheck({ ok: true, message: "Jadwal kosong" });
      } catch (err) {
        if (current) setCheck({ ok: false, message: getApiErrorMessage(err, "Gagal memeriksa bentrok.") });
      }
    }, 400);
    return () => { current = false; clearTimeout(timer); };
  }, [complete, sessionId, form.session_date, form.start_time, form.end_time, form.tentor_id]);

  if (!decision) return null;

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));
  // Jam selesai mengikuti durasi usulan selama belum diubah sendiri
  const setStart = (value) => setForm((prev) => applyPatternTime(prev, "start_time", value, minutes(item.proposed_start_time, item.proposed_end_time)));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = isApprove
        ? await approveRescheduleRequest(item.id, form)
        : await rejectRescheduleRequest(item.id, form.review_note);
      onDone(res.data.message);
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal memproses pengajuan."));
    } finally {
      setSaving(false);
    }
  };

  const choices = tentorChoices(tentors, item.session?.subject_id);
  if (item.session?.tentor_id && !choices.some((t) => t.id === item.session.tentor_id)) {
    choices.unshift({ id: item.session.tentor_id, name: item.session.tentor_name || "Tentor saat ini" });
  }

  return (
    <ModalShell
      open
      onClose={onClose}
      icon={CalendarClock}
      iconClass={isApprove ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"}
      title={isApprove ? "Setujui & Pindahkan Sesi" : "Tolak Pengajuan"}
      description={`${item.session?.subject_name} · ${item.session?.class_name} · diajukan ${item.requester_name}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl border border-gray-200 p-3 text-sm">
          <p className="flex flex-wrap items-center gap-2">
            <span className="text-gray-500">{slot(item.original_date, item.original_start_time)}</span>
            <ArrowRight size={14} className="text-gray-400" />
            <b className="text-gray-900">{slot(item.proposed_date, item.proposed_start_time)}–{item.proposed_end_time}</b>
          </p>
          <p className="mt-1 text-xs text-gray-500">“{item.reason}”</p>
        </div>

        {isApprove && (
          <>
            <div>
              <span className={LABEL}>Tanggal baru</span>
              <DateField required title="Tanggal baru" minDate={fromIsoDate(todayDate())} value={form.session_date} onChange={(v) => set("session_date", v)} className={FIELD} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className={LABEL}>Jam mulai</span>
                <TimeField required title="Jam mulai" value={form.start_time} onChange={setStart} className={FIELD} />
              </div>
              <div>
                <span className={LABEL}>Jam selesai</span>
                <TimeField required title="Jam selesai" value={form.end_time} onChange={(v) => set("end_time", v)} className={FIELD} />
              </div>
            </div>
            <label className="block">
              <span className={LABEL}>Tentor</span>
              <select required value={form.tentor_id} onChange={(e) => set("tentor_id", e.target.value)} className={FIELD}>
                {choices.map((t) => <option key={t.id} value={t.id}>{t.name}{t.id === item.session?.tentor_id ? " (saat ini)" : ""}</option>)}
              </select>
            </label>
            {complete && (
              <p role="status" className={`text-xs font-bold ${!check ? "text-gray-500" : check.ok ? "text-emerald-700" : "text-rose-700"}`}>
                {!check ? "Memeriksa bentrok..." : `${check.ok ? "✓" : "⚠"} ${check.message.replace(/^⚠️\s*/, "")}`}
              </p>
            )}
          </>
        )}

        <label className="block">
          <span className={LABEL}>{isApprove ? "Catatan untuk pengaju (opsional)" : "Alasan penolakan"}</span>
          <textarea required={!isApprove} minLength={isApprove ? undefined : 3} maxLength={500} value={form.review_note} onChange={(e) => set("review_note", e.target.value)} className={`${FIELD} min-h-[70px]`} />
        </label>
        {error && <p className="text-sm font-medium text-red-600" role="alert">{error}</p>}
        <button type="submit" disabled={saving || check?.ok === false} className={`w-full py-2.5 text-white font-bold text-sm rounded-xl enabled:cursor-pointer disabled:opacity-50 ${isApprove ? "bg-emerald-600 enabled:hover:bg-emerald-700" : "bg-rose-600 enabled:hover:bg-rose-700"}`}>
          {saving ? "Memproses..." : isApprove ? "Setujui & Pindahkan" : "Tolak Pengajuan"}
        </button>
      </form>
    </ModalShell>
  );
}
