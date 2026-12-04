import { useEffect, useState } from "react";
import { getTentorsForClass } from "@/services/academic/classService";
import { getApiErrorMessage } from "@/utils/apiError";
import { qualifiedTentors } from "@/utils/classRoom";

/** Satu pilihan tentor per mapel; hanya tentor yang menguasai mapel itu yang ditawarkan. */
export default function StepTentors({ form, set, errors }) {
  const [tentors, setTentors] = useState(null); // null selama belum termuat
  const [error, setError] = useState("");
  const level = form.education_level_id;
  const subjectIds = form.subjects.map((s) => s.subject_id).join(",");

  useEffect(() => {
    if (!level || !subjectIds) return;
    setError("");
    getTentorsForClass({ education_level_id: level, subject_ids: subjectIds.split(",") })
      .then((res) => setTentors(res.data || []))
      .catch((err) => setError(getApiErrorMessage(err, "Gagal memuat tentor.")));
  }, [level, subjectIds]);

  if (form.subjects.length === 0) {
    return <p className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed text-gray-400 text-sm">Belum ada mata pelajaran yang dipilih di langkah Mapel.</p>;
  }

  const choose = (subjectId, tentorId) => {
    const tentor = tentors?.find((t) => String(t.id) === tentorId);
    set((prev) => ({
      subjects: prev.subjects.map((s) =>
        String(s.subject_id) === String(subjectId) ? { ...s, tentor_id: tentorId, tentor_name: tentor?.name ?? "" } : s
      ),
    }));
  };

  return (
    <div className="space-y-2">
      <p className="text-xs text-gray-500">Pilih tentor untuk tiap mapel. Boleh dikosongkan dan diisi belakangan.</p>
      {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
      {form.subjects.map((s, index) => {
        const options = qualifiedTentors(tentors ?? [], s.subject_id);
        // Tentor tersimpan yang tidak lagi memenuhi syarat tetap diperlihatkan agar bisa diganti
        const unlisted = s.tentor_id && !options.some((t) => String(t.id) === String(s.tentor_id));
        const rowError = errors[`subjects.${index}.tentor_id`];

        return (
          <div key={s.subject_id} className="p-3 rounded-2xl border border-gray-100 bg-slate-50/60">
            <label className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
              <span className="text-sm font-bold text-gray-900">{s.subject_name}</span>
              <select
                value={s.tentor_id}
                onChange={(e) => choose(s.subject_id, e.target.value)}
                className={`w-full border rounded-xl px-3 py-2 text-xs font-bold bg-white focus:outline-none focus:border-blue-500 cursor-pointer ${rowError ? "border-rose-400" : "border-gray-200"}`}
              >
                <option value="">{!tentors ? "Memuat tentor..." : options.length ? "Belum ditentukan" : "Belum ada tentor yang menguasai"}</option>
                {unlisted && <option value={s.tentor_id}>{s.tentor_name || "Tentor tersimpan"}{tentors ? " (tidak sesuai)" : ""}</option>}
                {options.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            {rowError && <p className="text-xs font-semibold text-rose-600 mt-1">{rowError}</p>}
          </div>
        );
      })}
    </div>
  );
}
