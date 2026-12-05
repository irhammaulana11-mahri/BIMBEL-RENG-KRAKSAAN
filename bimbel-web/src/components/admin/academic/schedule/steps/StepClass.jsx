import { useMemo, useState } from "react";
import { Search, Users, BookOpen, CheckCircle2, Circle } from "lucide-react";
import { classTree, wizardClassForm } from "@/utils/schedule";
import { FIELD, LABEL } from "./fieldStyles";

// Bila hanya ada satu pilihan, langsung dianggap terpilih
const only = (rows) => (rows?.length === 1 ? rows[0] : null);

// Kotak cari baru berguna bila daftarnya panjang
const SEARCH_FROM = 6;

function Choices({ label, items, selected, onSelect }) {
  return (
    <div>
      <span className={LABEL}>{label}</span>
      <div className="flex flex-wrap gap-2">
        {items.map(({ key, name, count }) => (
          <button
            key={key}
            type="button"
            aria-pressed={selected === key}
            onClick={() => onSelect(key)}
            className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
              selected === key ? "border-blue-600 bg-blue-600 text-white" : "border-gray-200 bg-white text-gray-700 hover:border-blue-300"
            }`}
          >
            {name} <span className="font-semibold opacity-70">({count})</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function StepClass({ formData, setFormData, classList, levels = [] }) {
  const tree = useMemo(() => classTree(classList, levels), [classList, levels]);
  // Saat kembali ke langkah ini, jenjang & tingkat mengikuti kelas yang sudah dipilih
  const chosen = tree.flatMap((j) => j.levels.flatMap((l) => l.classes.map((cls) => ({ jenjang: j.name, level: l.id, id: cls.id })))).find((r) => r.id === formData.class_id);
  const [picked, setPicked] = useState({ jenjang: chosen?.jenjang ?? null, level: chosen?.level ?? null });
  const [search, setSearch] = useState("");

  const jenjang = tree.find((j) => j.name === picked.jenjang) ?? only(tree);
  const level = jenjang?.levels.find((l) => l.id === picked.level) ?? only(jenjang?.levels);
  const keyword = search.toLowerCase();
  const classes = (level?.classes ?? []).filter((c) => c.name?.toLowerCase().includes(keyword) || c.code?.toLowerCase().includes(keyword));

  const pick = (next) => {
    setPicked(next);
    setSearch("");
    if (formData.class_id) setFormData({ ...formData, class_id: "", patterns: [] });
  };

  if (!classList.length) {
    return <p className="rounded-2xl border border-dashed border-gray-200 p-8 text-center text-sm font-semibold text-gray-500">Tidak ada kelas yang perlu dijadwalkan.</p>;
  }

  return (
    <div className="space-y-4 animate-in fade-in">
      <Choices label="Jenjang" selected={jenjang?.name} onSelect={(name) => pick({ jenjang: name, level: null })}
        items={tree.map((j) => ({ key: j.name, name: j.name, count: j.count }))} />

      {jenjang && (
        <Choices label="Tingkat" selected={level?.id} onSelect={(id) => pick({ jenjang: jenjang.name, level: id })}
          items={jenjang.levels.map((l) => ({ key: l.id, name: l.name.replace(`${jenjang.name} `, ""), count: l.classes.length }))} />
      )}

      <p className="text-xs text-gray-500">Tingkat yang semua kelasnya sudah berjadwal tidak ditampilkan.</p>

      {!level ? (
        <p className="rounded-2xl border border-dashed border-gray-200 p-6 text-center text-xs font-semibold text-gray-500">
          Pilih {jenjang ? "tingkat" : "jenjang"} untuk menampilkan kelas.
        </p>
      ) : (
        <div>
          <span className={LABEL}>Kelas</span>
          {level.classes.length >= SEARCH_FROM && (
            <div className="relative mb-2">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input type="text" aria-label="Cari kelas" placeholder="Cari nama atau kode kelas..." value={search} onChange={(e) => setSearch(e.target.value)} className={`${FIELD} pl-9`} />
            </div>
          )}

          <div className="space-y-2 max-h-60 overflow-y-auto p-0.5">
            {classes.map((cls) => {
              const isSelected = formData.class_id === cls.id;
              const Mark = isSelected ? CheckCircle2 : Circle;
              return (
                <button
                  key={cls.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setFormData({ ...formData, ...wizardClassForm(cls) })}
                  className={`flex w-full items-center gap-3 text-left px-4 py-3 rounded-xl border cursor-pointer transition-all ${
                    isSelected ? "border-blue-500 bg-blue-50/50 ring-2 ring-blue-100" : "border-gray-200 hover:border-blue-300 bg-white"
                  }`}
                >
                  <Mark size={18} className={`shrink-0 ${isSelected ? "text-blue-600" : "text-gray-300"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-bold text-sm text-gray-900">{cls.name}</span>
                      <span className="text-[10px] font-mono text-gray-500">{cls.code}</span>
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[10px] font-black rounded uppercase">{cls.class_type}</span>
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-gray-600">
                      <span className="flex items-center gap-1"><Users size={12} className="text-blue-500" /> {cls.students_count || 0}/{cls.max_students} siswa</span>
                      <span className="flex items-center gap-1"><BookOpen size={12} className="text-purple-500" /> {cls.scheduled_subject_ids?.length ? `${wizardClassForm(cls).patterns.length} mapel belum berjadwal` : `${cls.subject_count || 0} mapel`}</span>
                    </span>
                  </span>
                </button>
              );
            })}
            {!classes.length && <p className="p-4 text-center text-xs font-semibold text-gray-500">Tidak ada kelas yang cocok.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
