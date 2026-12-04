import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ExternalLink, RefreshCw, Search, X } from "lucide-react";
import { getSubjectsForClass, getTentorsForClass } from "@/services/academic/classService";
import { getApiErrorMessage } from "@/utils/apiError";
import { addSubjects, filterByName, mergeById, qualifiedTentors, tentorCountLabel } from "@/utils/classRoom";

const SEARCH_FROM = 9; // cari & pilih semua hanya berguna bila daftarnya panjang

/** Centang mata pelajaran kelas; tentornya dipilih di langkah berikutnya. */
export default function StepSubjects({ form, set, errors, levelName }) {
  const [subjects, setSubjects] = useState([]);
  const [tentors, setTentors] = useState(null); // null selama belum termuat
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const level = form.education_level_id;

  const load = useCallback(async () => {
    if (!level) return;
    setLoading(true);
    setError("");
    setTentors(null);
    try {
      const list = (await getSubjectsForClass({ education_level_id: level })).data || [];
      setSubjects(list);
      if (list.length) {
        const res = await getTentorsForClass({ education_level_id: level, subject_ids: list.map((s) => s.id) });
        setTentors(res.data || []);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal memuat mata pelajaran."));
    } finally {
      setLoading(false);
    }
  }, [level]);

  useEffect(() => {
    load();
  }, [load]);

  if (!level) return <p className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed text-gray-400 text-sm">Pilih paket dan tingkat kelas dulu di langkah Info Kelas.</p>;

  const rows = mergeById(subjects, form.subjects.map((s) => ({ id: s.subject_id, name: s.subject_name })));
  const visible = filterByName(rows, search);
  const chosen = new Set(form.subjects.map((s) => String(s.subject_id)));
  const subjectError = Object.entries(errors).find(([key]) => key.startsWith("subjects") && key.endsWith("subject_id"))?.[1];

  const remove = (id) => set((prev) => ({ subjects: prev.subjects.filter((s) => String(s.subject_id) !== String(id)) }));
  const add = (list) => set((prev) => ({ subjects: addSubjects(prev.subjects, list, prev.meeting_per_month) }));

  return (
    <div className="space-y-3">
      <div>
        <h4 className="text-sm font-black text-gray-950">Mata pelajaran untuk {levelName || "tingkat ini"}</h4>
        <p className="text-xs text-gray-500 mt-0.5">Centang mapel yang diajarkan di kelas ini. Tentornya dipilih di langkah berikutnya.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-gray-600">Dipilih ({chosen.size}):</span>
        {chosen.size === 0 && <span className="text-xs text-gray-400">belum ada, boleh dilengkapi belakangan</span>}
        {form.subjects.map((s) => (
          <span key={s.subject_id} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 pl-2.5 pr-1 py-1 text-xs font-bold text-blue-800">
            {s.subject_name}
            <button type="button" onClick={() => remove(s.subject_id)} aria-label={`Batalkan ${s.subject_name}`} className="rounded p-0.5 hover:bg-blue-100 cursor-pointer">
              <X size={12} />
            </button>
          </span>
        ))}
      </div>

      {(error || subjectError) && <p className="text-xs font-semibold text-rose-600">{error || subjectError}</p>}

      {rows.length >= SEARCH_FROM && (
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari mapel..."
              className="w-full border border-gray-200 rounded-xl pl-9 pr-4 py-2 text-sm bg-white focus:outline-none focus:border-blue-500"
            />
          </div>
          <button type="button" onClick={() => add(visible)} className="text-xs font-bold text-blue-600 hover:underline whitespace-nowrap cursor-pointer">Pilih semua</button>
        </div>
      )}

      {loading && rows.length === 0 ? (
        <p className="text-center text-sm text-gray-400 py-8">Memuat mata pelajaran...</p>
      ) : rows.length === 0 ? (
        !error && (
          <div className="p-6 text-center bg-slate-50 rounded-2xl border border-dashed space-y-2">
            <p className="text-sm text-gray-500">Belum ada mata pelajaran untuk {levelName || "tingkat ini"}.</p>
            <div className="flex justify-center gap-4">
              {/* Tab baru agar isian wizard tidak hilang */}
              <a href="/admin/subjects" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline">
                <ExternalLink size={12} /> Tambahkan di menu Mata Pelajaran
              </a>
              <button type="button" onClick={load} className="inline-flex items-center gap-1 text-xs font-bold text-gray-600 hover:underline cursor-pointer">
                <RefreshCw size={12} /> Muat ulang
              </button>
            </div>
          </div>
        )
      ) : (
        <div className="rounded-2xl border border-gray-200 divide-y divide-gray-100 overflow-hidden">
          {visible.length === 0 && <p className="text-center text-sm text-gray-400 py-6">Tidak ada mapel yang cocok.</p>}
          {visible.map((row) => {
            const checked = chosen.has(String(row.id));
            // Mapel dari tingkat lain tidak dihitung: daftar tentor hanya untuk tingkat ini
            const count = tentors && !row.outside ? qualifiedTentors(tentors, row.id).length : null;

            return (
              <label key={row.id} className={`flex items-center gap-3 px-4 py-3 cursor-pointer ${checked ? "bg-blue-50" : "hover:bg-slate-50"}`}>
                <input type="checkbox" checked={checked} onChange={() => (checked ? remove(row.id) : add([row]))} className="h-4 w-4 accent-blue-600" />
                <span className="flex-1 min-w-0 text-sm font-bold text-gray-900">{row.name}</span>
                {row.outside && !loading && <span className="text-xs font-bold text-amber-600">Dari tingkat lain</span>}
                {count !== null && (
                  <span className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${count ? "text-gray-500" : "text-amber-700"}`}>
                    {!count && <AlertTriangle size={12} />}
                    {tentorCountLabel(count)}
                  </span>
                )}
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
