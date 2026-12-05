import { useCallback, useEffect, useRef, useState } from "react";
import { X, Check, CheckCircle2, Lock, Pencil, AlertTriangle } from "lucide-react";
import {
  getStudentAttendanceForm, saveStudentAttendance, saveTentorAttendance, requestAttendanceCorrection, completeSession,
} from "@/services/academic/attendanceService";
import TimeField from "@/components/ui/TimeField";
import Toast from "@/components/ui/Toast";
import { useToast } from "@/hooks/useToast";
import { getApiErrorMessage } from "@/utils/apiError";
import { formatRupiah } from "@/utils/format";
import { mapsLink } from "@/utils/geo";
import { formatSessionDate } from "@/services/parent/parentService";
import { STUDENT_STATUSES, STATUS_TEXT, statusTone, sessionState, countStatuses, hasUnsaved, mergeDraft } from "@/utils/attendance";

const inputClass = "w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-white outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-400";

const duration = (minutes) => {
  if (!minutes || minutes <= 0) return "-";
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} jam ${minutes % 60} menit` : `${minutes} menit`;
};

/** Panel absensi satu sesi: tentor, siswa, dan penyelesaian sesi. onChanged dipanggil setiap ada data tersimpan. */
export default function SessionAttendanceDrawer({ sessionId, onClose, onChanged }) {
  if (!sessionId) return null;
  // key: isian & form koreksi tidak boleh terbawa ke sesi lain
  return <Panel key={sessionId} sessionId={sessionId} onClose={onClose} onChanged={onChanged} />;
}

function Panel({ sessionId, onClose, onChanged }) {
  const [info, setInfo] = useState(null); // { session, row }
  const [students, setStudents] = useState([]);
  const [draft, setDraft] = useState({ data: {}, notes: {} });
  const [loadError, setLoadError] = useState("");
  const { toast, showSuccess, showError, hideToast } = useToast();
  const savedRef = useRef([]);

  const load = useCallback(async () => {
    try {
      const res = await getStudentAttendanceForm(sessionId);
      const fresh = res.data.students || [];
      const previous = savedRef.current;
      savedRef.current = fresh;
      setStudents(fresh);
      setDraft((current) => mergeDraft(previous, fresh, current.data, current.notes));
      setInfo({ session: res.data.session, row: res.data.row });
      setLoadError("");
    } catch (err) {
      setLoadError(getApiErrorMessage(err, "Gagal memuat absensi sesi."));
    }
  }, [sessionId]);

  useEffect(() => { load(); }, [load]);

  const done = async (message) => {
    showSuccess(message);
    await load();
    onChanged?.();
  };

  const session = info?.session;
  const row = info?.row;
  const state = row ? sessionState(row) : null;
  const refusal = !row ? "" : row.session_status === "CANCELLED" ? "Sesi dibatalkan, absensi tidak dapat diisi."
    : row.is_upcoming && !["IN_PROGRESS", "COMPLETED"].includes(row.session_status) ? "Sesi belum berlangsung, absensi belum dapat diisi." : "";
  const unsaved = hasUnsaved(students, draft.data, draft.notes);

  return (
    <div className="fixed inset-0 z-[90] flex justify-end bg-black/40 backdrop-blur-2xs animate-in fade-in" onClick={onClose}>
      <Toast show={toast.show} message={toast.message} type={toast.type} onClose={hideToast} />
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Absensi sesi"
        className="bg-white w-full sm:w-[600px] h-full shadow-2xl flex flex-col border-l border-slate-100 animate-in slide-in-from-right duration-300">
        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-black text-gray-900">{session ? `${session.subject_name} · ${session.class_name}` : "Absensi Sesi"}</h2>
            {row && (
              <p className="text-xs font-semibold text-gray-500 mt-1">
                {formatSessionDate(row.session_date)} · {row.start_time} - {row.end_time} WIB · Tentor {row.tentor_name}
              </p>
            )}
            {state && <span className={`inline-block mt-2 px-2 py-0.5 rounded-lg text-[11px] font-bold ${state.className}`}>{state.label}</span>}
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="p-2 rounded-xl text-slate-500 hover:bg-slate-200 cursor-pointer"><X size={18} /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {loadError ? <p className="text-sm font-semibold text-rose-600">{loadError}</p> : !row ? (
            <div className="space-y-3 animate-pulse">{[...Array(4)].map((_, i) => <div key={i} className="h-16 rounded-2xl bg-slate-100" />)}</div>
          ) : (
            <>
              {refusal && <p className="p-3 rounded-xl bg-amber-50 text-amber-800 text-xs font-semibold flex gap-2"><AlertTriangle size={14} className="shrink-0" /> {refusal}</p>}
              <TentorSection row={row} disabled={!!refusal} onSaved={done} />
              <StudentSection
                sessionId={sessionId} students={students} draft={draft} setDraft={setDraft} disabled={!!refusal} unsaved={unsaved}
                onSaved={async (message) => { savedRef.current = []; await done(message); }} showError={showError}
              />
              {row.can_complete && <CompleteSection row={row} unsaved={unsaved} onDone={done} />}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function TentorSection({ row, disabled, onSaved }) {
  const [form, setForm] = useState(null); // null = tidak sedang mengedit
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const present = row.attendance_status === "HADIR";

  const edit = () => {
    setError("");
    setForm({
      attendance_status: STUDENT_STATUSES.includes(row.attendance_status) ? row.attendance_status : "HADIR",
      checkin_time: row.checkin_time || row.start_time || "",
      checkout_time: row.checkout_time || "",
      note: row.note || "",
    });
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const isPresent = form.attendance_status === "HADIR";
      const res = await saveTentorAttendance(row.session_id, {
        attendance_status: form.attendance_status,
        checkin_time: isPresent ? form.checkin_time || null : null,
        checkout_time: isPresent ? form.checkout_time || null : null,
        note: form.note || null,
      });
      setForm(null);
      await onSaved(res.data.message);
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal menyimpan absensi tentor."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold text-gray-900 flex items-center gap-2">
          Absensi Tentor
          <span className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${statusTone(row.attendance_status)}`}>{STATUS_TEXT[row.attendance_status]}</span>
        </h3>
        {row.is_payroll_processed ? (
          <span className="text-xs font-bold text-slate-400 flex items-center gap-1"><Lock size={13} /> Sudah payroll</span>
        ) : !form && !disabled && (
          <button type="button" onClick={edit} className="px-3 py-1.5 rounded-lg text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 flex items-center gap-1.5 cursor-pointer">
            <Pencil size={12} /> {row.attendance_status === "BELUM ABSEN" ? "Isi" : "Koreksi"}
          </button>
        )}
      </div>

      {form ? (
        <div className="p-4 rounded-2xl border border-blue-200 bg-blue-50/40 space-y-3">
          <div className="grid grid-cols-4 gap-2">
            {STUDENT_STATUSES.map((status) => (
              <button key={status} type="button" aria-pressed={form.attendance_status === status} onClick={() => setForm({ ...form, attendance_status: status })}
                className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${form.attendance_status === status ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-600 border-slate-200"}`}>
                {STATUS_TEXT[status]}
              </button>
            ))}
          </div>
          {form.attendance_status === "HADIR" && (
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-bold text-gray-600 space-y-1">Jam masuk
                <TimeField value={form.checkin_time} onChange={(v) => setForm({ ...form, checkin_time: v })} className={inputClass} />
              </label>
              <label className="text-xs font-bold text-gray-600 space-y-1">Jam keluar
                <TimeField value={form.checkout_time} onChange={(v) => setForm({ ...form, checkout_time: v })} className={inputClass} />
              </label>
            </div>
          )}
          <textarea rows={2} aria-label="Catatan tentor" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Alasan koreksi / keterangan izin..." className={inputClass} />
          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setForm(null)} className="px-3 py-1.5 text-xs text-gray-500 cursor-pointer">Batal</button>
            <button type="button" onClick={save} disabled={saving} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:opacity-40 cursor-pointer">{saving ? "Menyimpan..." : "Simpan Absensi Tentor"}</button>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-2xl border border-slate-200 space-y-2 text-xs text-gray-600">
          {present ? (
            <>
              <p className="flex flex-wrap gap-x-4 gap-y-1">
                <span>Masuk <b className="text-gray-900">{row.checkin_time || "-"}</b></span>
                <span>Keluar <b className="text-gray-900">{row.checkout_time || "belum"}</b></span>
                <span>Durasi <b className="text-gray-900">{duration(row.teaching_minutes)}</b></span>
                <b className={row.late_minutes > 0 ? "text-rose-700" : "text-emerald-700"}>{row.late_minutes > 0 ? `Terlambat ${duration(row.late_minutes)}` : "Tepat waktu"}</b>
              </p>
              {row.location?.target_label && (
                <div className="space-y-0.5">
                  <p className="font-bold text-gray-800">{row.location.target_label}{row.location.target_radius_meter ? ` · toleransi ${row.location.target_radius_meter} m` : ""}</p>
                  <GpsLine label="Masuk" place={row.location} prefix="checkin" />
                  {row.checkout_time && <GpsLine label="Pulang" place={row.location} prefix="checkout" />}
                </div>
              )}
            </>
          ) : (
            <p>{row.attendance_status === "BELUM ABSEN" ? "Tentor belum tercatat pada sesi ini." : "Tidak ada jam masuk dan keluar."}</p>
          )}
          {row.remarks?.length > 0 && <p className="text-amber-700 font-semibold">{row.remarks.join(" · ")}</p>}
          {row.note && <p>Catatan: {row.note}</p>}
        </div>
      )}
    </section>
  );
}

function GpsLine({ label, place, prefix }) {
  const lat = place[`${prefix}_latitude`];
  const lng = place[`${prefix}_longitude`];
  if (lat == null || lng == null) return <p className="text-gray-400">{label}: tanpa data GPS</p>;
  const distance = place[`${prefix}_distance_meter`];
  const outside = place[`${prefix}_outside_area`];
  const accuracy = place[`${prefix}_accuracy_meter`];
  return (
    <p>
      {label}: <b className={outside ? "text-rose-600" : "text-emerald-700"}>{distance != null ? `±${distance} m${outside ? " (di luar area)" : ""}` : "jarak tidak dihitung"}</b>
      {accuracy != null && <span className="text-gray-400"> · akurasi ±{accuracy} m</span>}
      {" · "}<a href={mapsLink(lat, lng)} target="_blank" rel="noreferrer" className="font-bold text-blue-600 hover:underline">Peta</a>
    </p>
  );
}

function StudentSection({ sessionId, students, draft, setDraft, disabled, unsaved, onSaved, showError }) {
  const [saving, setSaving] = useState(false);
  const [correction, setCorrection] = useState(null); // { id, new_status, reason, parent_request_note }
  const [result, setResult] = useState(null);
  const [requesting, setRequesting] = useState(false);
  const count = countStatuses(students.map((s) => draft.data[s.id]));
  const editable = students.filter((s) => !s.locked_reason);

  const setStatus = (id, status) => setDraft((d) => ({
    data: { ...d.data, [id]: status },
    notes: status === "HADIR" ? { ...d.notes, [id]: "" } : d.notes,
  }));

  const markAllPresent = () => setDraft((d) => ({
    data: { ...d.data, ...Object.fromEntries(editable.map((s) => [s.id, "HADIR"])) },
    notes: { ...d.notes, ...Object.fromEntries(editable.map((s) => [s.id, ""])) },
  }));

  const save = async () => {
    setSaving(true);
    try {
      const res = await saveStudentAttendance(sessionId, {
        attendances: students.map((s) => ({ student_id: s.id, attendance_status: draft.data[s.id] || "BELUM", note: draft.notes[s.id] || null })),
      });
      await onSaved(res.data.message);
    } catch (err) {
      showError(getApiErrorMessage(err, "Gagal menyimpan absensi."));
    } finally {
      setSaving(false);
    }
  };

  const submitCorrection = async (student) => {
    setRequesting(true);
    try {
      const { id, ...data } = correction;
      const res = await requestAttendanceCorrection(sessionId, { ...data, student_id: id });
      setResult({ name: student.student_name, effect: res.data.data.financial_effect });
      setCorrection(null);
    } catch (err) {
      showError(getApiErrorMessage(err, "Koreksi gagal diajukan."));
    } finally {
      setRequesting(false);
    }
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-bold text-gray-900">Absensi Siswa ({count.total}/{students.length} terisi)</h3>
          <p className="text-xs text-gray-500">Hadir {count.HADIR} · Izin {count.IZIN} · Sakit {count.SAKIT} · Alpa {count.ALPA}</p>
        </div>
        {!disabled && editable.length > 0 && (
          <button type="button" onClick={markAllPresent} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 flex items-center gap-1.5 cursor-pointer">
            <CheckCircle2 size={13} /> Tandai Semua Hadir
          </button>
        )}
      </div>

      {students.length === 0 && <p className="text-xs text-gray-500">Belum ada siswa terdaftar di kelas ini.</p>}
      {students.map((s) => {
        const status = draft.data[s.id] || "BELUM";
        const off = disabled || !!s.locked_reason;
        return (
          <div key={s.id} className="p-3 rounded-2xl border border-slate-200 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex-1 min-w-[160px]">
                <p className="text-sm font-bold text-gray-900">{s.student_name}</p>
                <p className="text-[11px] text-gray-500">{s.school_name} · NIS {s.nis}</p>
              </div>
              <select aria-label={`Kehadiran ${s.student_name}`} disabled={off} value={status} onChange={(e) => setStatus(s.id, e.target.value)}
                className={`rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold outline-none disabled:opacity-60 ${statusTone(status)}`}>
                {["BELUM", ...STUDENT_STATUSES].map((v) => <option key={v} value={v}>{STATUS_TEXT[v]}</option>)}
              </select>
            </div>
            {status !== "HADIR" && status !== "BELUM" && (
              <input aria-label={`Keterangan ${s.student_name}`} disabled={off} value={draft.notes[s.id] || ""} placeholder="Keterangan..." className={inputClass}
                onChange={(e) => setDraft((d) => ({ ...d, notes: { ...d.notes, [s.id]: e.target.value } }))} />
            )}
            {s.locked_reason && (
              <p className="text-[11px] font-semibold text-amber-700 flex flex-wrap items-center gap-1">
                <Lock size={12} /> Terkunci: {s.locked_reason}.
                <button type="button" className="font-bold text-blue-700 underline cursor-pointer" onClick={() => { setResult(null); setCorrection({ id: s.id, new_status: "", reason: "", parent_request_note: "" }); }}>Ajukan koreksi</button>
              </p>
            )}
            {correction?.id === s.id && (
              <div className="p-3 rounded-xl border border-blue-200 bg-blue-50/50 space-y-2">
                <select aria-label="Status yang benar" value={correction.new_status} onChange={(e) => setCorrection({ ...correction, new_status: e.target.value })} className={inputClass}>
                  <option value="">Pilih status yang benar</option>
                  {STUDENT_STATUSES.filter((v) => v !== s.attendance_status).map((v) => <option key={v} value={v}>{STATUS_TEXT[v]}</option>)}
                </select>
                <textarea rows={2} value={correction.reason} onChange={(e) => setCorrection({ ...correction, reason: e.target.value })} placeholder="Alasan koreksi (wajib, min. 10 karakter)" className={inputClass} />
                <input value={correction.parent_request_note} onChange={(e) => setCorrection({ ...correction, parent_request_note: e.target.value })} placeholder="Catatan permintaan orang tua (opsional)" className={inputClass} />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setCorrection(null)} className="px-3 py-1.5 text-xs text-gray-500 cursor-pointer">Batal</button>
                  <button type="button" onClick={() => submitCorrection(s)} disabled={requesting || !correction.new_status || correction.reason.trim().length < 10}
                    className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold disabled:opacity-40 cursor-pointer">Ajukan Koreksi</button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {result && (
        <div className="p-3 rounded-2xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-900 space-y-1">
          <p className="font-bold">Koreksi {result.name} diajukan. Setujui di menu Absensi, tab Koreksi.</p>
          {result.effect?.billing && <p>Dampak tagihan {result.effect.billing.invoice_no}: {formatRupiah(result.effect.billing.delta)}</p>}
          {result.effect?.payroll && <p>Dampak honor ({result.effect.payroll.payroll_no}): {formatRupiah(result.effect.payroll.delta)}</p>}
        </div>
      )}

      {!disabled && editable.length > 0 && (
        <div className="flex items-center justify-end gap-3">
          {unsaved && <span className="text-xs font-semibold text-amber-700">Ada perubahan belum disimpan</span>}
          <button type="button" onClick={save} disabled={saving || !unsaved} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer">
            <Check size={14} /> {saving ? "Menyimpan..." : "Simpan Absensi Siswa"}
          </button>
        </div>
      )}
    </section>
  );
}

function CompleteSection({ row, unsaved, onDone }) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const blockers = [...(row.complete_blockers || []), ...(unsaved ? ["simpan dulu absensi siswa"] : [])];

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await completeSession(row.session_id, reason.trim());
      await onDone(res.data.message);
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal menyelesaikan sesi."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="p-4 rounded-2xl border border-amber-200 bg-amber-50/60 space-y-3">
      <div>
        <h3 className="font-bold text-gray-900">Selesaikan sesi</h3>
        <p className="text-xs text-gray-600">Jam sesi sudah lewat tetapi belum diakhiri tentor. Sesi yang belum selesai tidak masuk tagihan maupun honor.</p>
      </div>
      {blockers.length > 0 ? (
        <ul className="text-xs font-semibold text-amber-800 list-disc pl-4">
          {blockers.map((b) => <li key={b}>Belum bisa: {b}.</li>)}
        </ul>
      ) : (
        <>
          <input aria-label="Alasan menyelesaikan sesi" maxLength={150} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Alasan (wajib, min. 5 karakter)" className={inputClass} />
          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
          <div className="flex justify-end">
            <button type="button" onClick={submit} disabled={saving || reason.trim().length < 5} className="px-4 py-2 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-bold disabled:opacity-40 cursor-pointer">
              {saving ? "Memproses..." : "Selesaikan Sesi"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
