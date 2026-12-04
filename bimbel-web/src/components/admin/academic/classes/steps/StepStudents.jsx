import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { getStudentsForClass } from "@/services/academic/classService";
import { getApiErrorMessage } from "@/utils/apiError";
import { mergeById, studentLimit } from "@/utils/classRoom";

export default function StepStudents({ form, set, errors, enrolled }) {
  const [students, setStudents] = useState([]);
  const [allGrades, setAllGrades] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const level = form.education_level_id;
  const jenjang = form.education_level;

  useEffect(() => {
    if (!level) return;
    setLoading(true);
    setError("");
    getStudentsForClass({ education_level_id: level, ...(allGrades ? { education_level: jenjang } : {}) })
      .then((res) => setStudents(res.data || []))
      .catch((err) => setError(getApiErrorMessage(err, "Gagal memuat siswa.")))
      .finally(() => setLoading(false));
  }, [level, jenjang, allGrades]);

  if (!level) return <p className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed text-gray-400 text-sm">Pilih paket dan tingkat kelas dulu di langkah Info Kelas.</p>;

  const selected = new Set(form.student_ids);
  const limit = studentLimit(form);
  const full = selected.size >= limit;
  const term = search.trim().toLowerCase();
  // Siswa kelas ini yang di luar daftar (tingkat lain / nonaktif) tetap tampil agar bisa dikeluarkan
  const rows = mergeById(students, enrolled.filter((s) => selected.has(String(s.id))).map((s) => ({ ...s, school_name: s.school })))
    .filter((s) => !term || [s.full_name, s.nis, s.school_name].some((v) => String(v ?? "").toLowerCase().includes(term)));

  const toggle = (id) =>
    set((prev) => ({
      student_ids: prev.student_ids.includes(id) ? prev.student_ids.filter((x) => x !== id) : [...prev.student_ids, id],
    }));

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            placeholder="Cari nama, NIS, atau sekolah..."
            className="w-full border border-gray-200 rounded-xl pl-9 pr-4 py-2 text-sm bg-white focus:outline-none focus:border-blue-500"
          />
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-gray-600 cursor-pointer">
          <input type="checkbox" checked={allGrades} onChange={(e) => setAllGrades(e.target.checked)} className="h-4 w-4 accent-blue-600" />
          Semua tingkat {jenjang}
        </label>
        <span className={`text-xs font-bold px-3 py-1.5 rounded-xl border ${selected.size > limit ? "bg-rose-50 text-rose-700 border-rose-200" : "bg-blue-50 text-blue-700 border-blue-100"}`}>
          Terpilih {selected.size}{Number.isFinite(limit) ? ` / ${limit}` : ""}
        </span>
      </div>

      {(errors.student_ids || error) && <p className="text-xs font-semibold text-rose-600">{errors.student_ids || error}</p>}

      <div className="max-h-[320px] overflow-y-auto rounded-2xl border border-gray-100 divide-y divide-gray-50">
        {loading && <p className="text-center text-sm text-gray-400 py-4">Memuat siswa...</p>}
        {!loading && rows.length === 0 && <p className="text-center text-sm text-gray-400 py-8">Tidak ada siswa yang cocok.</p>}
        {rows.map((s) => {
          const id = String(s.id);
          const checked = selected.has(id);

          return (
            <label key={id} className={`flex items-center gap-3 px-3 py-2.5 ${!checked && full ? "opacity-50" : "cursor-pointer hover:bg-slate-50"}`}>
              <input type="checkbox" checked={checked} disabled={!checked && full} onChange={() => toggle(id)} className="h-4 w-4 accent-blue-600" />
              <span className="min-w-0">
                <span className="block text-sm font-bold text-gray-900 truncate">{s.full_name}</span>
                <span className="block text-[11px] text-gray-500 truncate">{[s.nis, s.display_grade || s.grade, s.school_name].filter((v) => v && v !== "-").join(" · ")}</span>
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
