import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { getTentors } from "@/services/admin/tentorService";
import { applyPatternTime, tentorChoices } from "@/utils/schedule";
import TimeField from "@/components/ui/TimeField";
import { FIELD, LABEL } from "./fieldStyles";

export default function StepPattern({ formData, setFormData, conflictError, setConflictError }) {
  const [tentors, setTentors] = useState([]);
  const needsTentor = formData.patterns.some((p) => p.needs_tentor);

  // Daftar tentor hanya diperlukan untuk mapel yang di kelasnya belum punya tentor
  useEffect(() => {
    if (needsTentor) getTentors({ perPage: 100 }).then((res) => setTentors(res.data?.data || res.data || [])).catch(() => setTentors([]));
  }, [needsTentor]);

  const updatePattern = (index, field, value) => {
    if (conflictError && setConflictError) {
      setConflictError(null);
    }

    const newPatterns = [...formData.patterns];
    newPatterns[index] = field === "tentor_id"
      ? { ...newPatterns[index], tentor_id: value, tentor_name: tentorChoices(tentors, newPatterns[index].subject_id).find((t) => t.id === value)?.name }
      : applyPatternTime(newPatterns[index], field, value, formData.duration_minutes);
    setFormData({ ...formData, patterns: newPatterns });
  };

  return (
    <div className="space-y-3 animate-in slide-in-from-right-4">
      <p className="text-xs text-gray-500 font-medium">
        Pilih hari dan jam tiap mata pelajaran; sesinya berulang tiap minggu.
        {formData.duration_minutes ? ` Jam selesai terisi dari durasi kelas (${formData.duration_minutes} menit).` : ""}
      </p>

      {conflictError && (
        <div className="p-4 bg-rose-50 rounded-xl border border-rose-200 flex items-start gap-3 shadow-sm animate-in zoom-in-95" role="alert">
          <AlertTriangle size={18} className="text-rose-600 shrink-0 mt-0.5" />
          <p className="text-xs font-bold text-rose-800 leading-relaxed">{conflictError}</p>
        </div>
      )}

      {formData.patterns.length === 0 && (
        <p className="text-xs font-semibold text-gray-500">Kelas ini belum punya mata pelajaran. Tambahkan lewat menu Kelas.</p>
      )}

      {formData.patterns.map((pat, idx) => (
        <div key={pat.subject_id} className="rounded-2xl border border-gray-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h4 className="font-bold text-sm text-gray-900">{pat.subject_name}</h4>
              <p className="text-xs text-gray-500">
                {!pat.needs_tentor && <>Tentor <strong className="text-gray-700">{pat.tentor_name}</strong> • </>}
                {pat.meeting_target} pertemuan
              </p>
            </div>
            {pat.needs_tentor && (
              <select
                aria-label={`Tentor ${pat.subject_name}`}
                value={pat.tentor_id || ""}
                onChange={(e) => updatePattern(idx, "tentor_id", e.target.value)}
                className="w-full sm:w-56 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold outline-none"
              >
                <option value="">-- Pilih tentor --</option>
                {tentorChoices(tentors, pat.subject_id).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <label className="col-span-2 sm:col-span-1">
              <span className={LABEL}>Hari</span>
              <select value={pat.day_of_week} onChange={(e) => updatePattern(idx, "day_of_week", e.target.value)} className={FIELD}>
                <option value="">-- Hari --</option>
                <option value="1">Senin</option><option value="2">Selasa</option>
                <option value="3">Rabu</option><option value="4">Kamis</option>
                <option value="5">Jumat</option><option value="6">Sabtu</option><option value="0">Minggu</option>
              </select>
            </label>
            <div>
              <span className={LABEL}>Jam mulai</span>
              <TimeField title={`Jam mulai ${pat.subject_name}`} value={pat.start_time} onChange={(v) => updatePattern(idx, "start_time", v)} className={FIELD} />
            </div>
            <div>
              <span className={LABEL}>Jam selesai</span>
              <TimeField title={`Jam selesai ${pat.subject_name}`} value={pat.end_time} onChange={(v) => updatePattern(idx, "end_time", v)} className={FIELD} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
