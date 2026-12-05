import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { getStudentsForClass } from "@/services/academic/classService";
import { getApiErrorMessage } from "@/utils/apiError";
import { filterStudents, mergeById, selectUpTo, studentFlag, studentLimit } from "@/utils/classRoom";
import { FixLink, NeedLevel, SearchBox, StepHeading, TEXT_BUTTON } from "./StepParts";

const byId = (list) => Object.fromEntries(list.map((s) => [String(s.id), s]));

export default function StepStudents({ form, set, errors, enrolled, levelName }) {
  const [students, setStudents] = useState([]);
  // Semua siswa yang pernah termuat, agar yang terpilih tidak hilang saat saringan tingkat berubah
  const [known, setKnown] = useState(() => byId(enrolled.map((s) => ({ ...s, school_name: s.school }))));
  const [allGrades, setAllGrades] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const level = form.education_level_id;
  const jenjang = form.education_level;

  const load = useCallback(() => {
    if (!level) return;
    setLoading(true);
    setError("");
    getStudentsForClass({ education_level_id: level, ...(allGrades ? { education_level: jenjang } : {}) })
      .then((res) => {
        const list = res.data || [];
        setStudents(list);
        setKnown((prev) => ({ ...prev, ...byId(list) }));
      })
      .catch((err) => setError(getApiErrorMessage(err, "Gagal memuat siswa.")))
      .finally(() => setLoading(false));
  }, [level, jenjang, allGrades]);

  useEffect(() => {
    load();
  }, [load]);

  if (!level) return <NeedLevel />;

  const selected = form.student_ids;
  const limit = studentLimit(form);
  const full = selected.length >= limit;
  const chosen = selected.map((id) => known[id] ?? { id, full_name: "Siswa tersimpan" });
  // Yang terpilih tetapi di luar daftar (tingkat lain / nonaktif) tetap tampil agar bisa dikeluarkan
  const rows = filterStudents(mergeById(students, chosen), search);

  const otherLevel = chosen.filter((s) => studentFlag(s, level) === "Beda tingkat").length;

  const remove = (id) => set((prev) => ({ student_ids: prev.student_ids.filter((x) => x !== id) }));
  const toggle = (id) => (selected.includes(id) ? remove(id) : set((prev) => ({ student_ids: [...prev.student_ids, id] })));

  return (
    <div className="space-y-3">
      <StepHeading
        title={`Siswa untuk ${levelName || "tingkat ini"}`}
        hint="Centang siswa yang mengikuti kelas ini. Boleh dilengkapi belakangan."
        badge={`Terpilih ${selected.length}${Number.isFinite(limit) ? ` / ${limit}` : ""}`}
        badgeTone={selected.length > limit ? "bg-rose-50 text-rose-700 border-rose-200" : undefined}
      />

      {chosen.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 max-h-24 overflow-y-auto">
          <span className="text-xs font-bold text-gray-600">Dipilih:</span>
          {chosen.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 pl-2.5 pr-1 py-1 text-xs font-bold text-blue-800">
              {s.full_name}
              <button type="button" onClick={() => remove(String(s.id))} aria-label={`Keluarkan ${s.full_name}`} className="rounded p-0.5 hover:bg-blue-100 cursor-pointer">
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      {otherLevel > 0 && <p className="text-xs font-semibold text-amber-700">{otherLevel} siswa terpilih berbeda tingkat dengan kelas ini. Keluarkan bila tidak disengaja.</p>}

      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Cari nama, NIS, atau sekolah..." />
        <label className="flex items-center gap-2 text-xs font-semibold text-gray-600 cursor-pointer">
          <input type="checkbox" checked={allGrades} onChange={(e) => setAllGrades(e.target.checked)} className="h-4 w-4 accent-blue-600" />
          Semua tingkat {jenjang}
        </label>
        <button type="button" disabled={full || rows.length === 0} onClick={() => set((prev) => ({ student_ids: selectUpTo(prev.student_ids, rows, limit) }))} className={TEXT_BUTTON}>
          Pilih semua
        </button>
      </div>

      {(errors.student_ids || error) && <p className="text-xs font-semibold text-rose-600">{errors.student_ids || error}</p>}
      {full && <p className="text-xs font-semibold text-amber-700">Kapasitas sudah penuh ({limit} siswa).</p>}

      {loading && rows.length === 0 ? (
        <p className="text-center text-sm text-gray-400 py-8">Memuat siswa...</p>
      ) : rows.length === 0 ? (
        <div className="p-6 flex flex-col items-center gap-2 bg-slate-50 rounded-2xl border border-dashed">
          <p className="text-sm text-gray-500">{search.trim() ? "Tidak ada siswa yang cocok." : `Belum ada siswa untuk ${levelName || "tingkat ini"}.`}</p>
          {!search.trim() && <FixLink href="/admin/students/new" label="Daftarkan Murid Baru" onReload={load} />}
        </div>
      ) : (
        <div className="max-h-[300px] overflow-y-auto rounded-2xl border border-gray-200 divide-y divide-gray-100">
          {rows.map((s) => {
            const id = String(s.id);
            const checked = selected.includes(id);
            const flag = studentFlag(s, level);

            return (
              <label key={id} className={`flex items-center gap-3 px-4 py-2.5 ${checked ? "bg-blue-50 cursor-pointer" : full ? "opacity-50" : "cursor-pointer hover:bg-slate-50"}`}>
                <input type="checkbox" checked={checked} disabled={!checked && full} onChange={() => toggle(id)} className="h-4 w-4 accent-blue-600" />
                <span className="flex-1 min-w-0 text-sm font-bold text-gray-900 truncate">{s.full_name}</span>
                {flag && !loading && <span className="text-xs font-bold text-amber-600 whitespace-nowrap">{flag}</span>}
                <span className="text-xs text-gray-500 truncate max-w-[55%]">{[s.nis, s.display_grade || s.grade, s.school_name].filter((v) => v && v !== "-").join(" · ")}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
