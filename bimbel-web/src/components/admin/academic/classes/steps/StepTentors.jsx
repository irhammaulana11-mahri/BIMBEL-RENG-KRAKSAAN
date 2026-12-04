import { useEffect, useState } from "react";
import { getTentorsForClass } from "@/services/academic/classService";
import { assignTentor, qualifiedTentors } from "@/utils/classRoom";
import { getApiErrorMessage } from "@/utils/apiError";

/** Satu pilihan tentor per mapel; hanya tentor yang menguasai mapel itu yang ditawarkan. */
export default function StepTentors({ formData, setFormData }) {
  const [tentors, setTentors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const subjects = formData.subjects || [];
  // Muat ulang hanya bila daftar mapelnya berubah, bukan setiap kali tentor dipilih
  const subjectIds = subjects.map((s) => s.subject_id).filter(Boolean).join(",");

  useEffect(() => {
    if (!subjectIds) return;
    setLoading(true);
    setError("");
    getTentorsForClass({ education_level_id: formData.education_level_id, subject_ids: subjectIds.split(",") })
      .then((res) => setTentors(res.data || []))
      .catch((err) => setError(getApiErrorMessage(err, "Gagal memuat tentor.")))
      .finally(() => setLoading(false));
  }, [formData.education_level_id, subjectIds]);

  if (subjects.length === 0) {
    return <p className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed text-gray-400 text-xs">Belum ada mata pelajaran yang dipilih di langkah 2.</p>;
  }

  const choose = (subjectId, tentorId) =>
    setFormData((prev) => ({
      ...prev,
      subjects: assignTentor(prev.subjects, subjectId, tentors.find((t) => String(t.id) === tentorId)),
    }));

  return (
    <div className="space-y-3 animate-in fade-in duration-200">
      <p className="text-xs text-gray-500">Pilih tentor untuk tiap mapel. Boleh dikosongkan dan diisi belakangan.</p>
      {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
      {subjects.map((s) => {
        const options = qualifiedTentors(tentors, s.subject_id);
        // Tentor tersimpan yang tidak lagi memenuhi syarat tetap diperlihatkan agar bisa diganti
        const unlisted = s.tentor_id && !loading && !options.some((t) => String(t.id) === String(s.tentor_id));

        return (
          <label key={s.subject_id} className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center p-3 rounded-2xl border border-gray-100 bg-slate-50/60">
            <span className="text-sm font-bold text-gray-900">{s.subject_name}</span>
            <select
              value={s.tentor_id || ""}
              disabled={loading}
              onChange={(e) => choose(s.subject_id, e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold bg-white focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="">
                {loading ? "Memuat tentor..." : options.length ? "Belum ditentukan" : "Belum ada tentor yang menguasai"}
              </option>
              {unlisted && <option value={s.tentor_id}>{s.tentor_name || "Tentor tersimpan"} (tidak sesuai)</option>}
              {options.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
        );
      })}
    </div>
  );
}
