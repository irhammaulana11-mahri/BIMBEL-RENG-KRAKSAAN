import { useState, useEffect, useMemo } from "react";
import { X, Search, BookOpen, Check, Plus } from "lucide-react";
import { getAllSubjects } from "../../../../services/admin/subjectService";
import { filterSubjects, groupByLevel } from "@/utils/subject";

export default function SubjectPickerModal({ open, onClose, selectedSubjects = [], onSelect }) {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!open) return;
    setSearch("");
    setLoading(true);
    setFailed(false);
    getAllSubjects()
      .then(setSubjects)
      .catch((err) => {
        console.error("Gagal memuat mata pelajaran:", err);
        setFailed(true);
      })
      .finally(() => setLoading(false));
  }, [open]);

  // Hanya mapel aktif yang bisa dipilih
  const groups = useMemo(
    () => groupByLevel(filterSubjects(subjects, { keyword: search, status: "1" })),
    [subjects, search]
  );

  if (!open) return null;

  const selectedIds = new Set(selectedSubjects.map((s) => s.id));
  const message = loading
    ? "Memuat mata pelajaran..."
    : failed
      ? "Gagal memuat mata pelajaran. Tutup lalu buka lagi."
      : groups.length === 0 && "Mata pelajaran tidak ditemukan.";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xs p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-white rounded-3xl p-6 shadow-2xl flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-50 text-blue-600 rounded-2xl shrink-0">
              <BookOpen size={20} />
            </div>
            <div>
              <h3 className="text-lg font-black text-gray-950 tracking-tight">Pilih Mata Pelajaran</h3>
              <p className="text-xs text-gray-400 mt-0.5">Klik mata pelajaran untuk memilih atau membatalkan pilihan.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer">
            <X size={20} />
          </button>
        </div>

        <div className="relative my-4">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Cari kode, nama mapel, atau tingkat..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full border border-gray-200 rounded-2xl pl-10 pr-4 py-2 text-sm font-medium text-gray-800 bg-white focus:outline-none focus:border-blue-500 shadow-2xs"
          />
        </div>

        <div className="flex-1 overflow-y-auto">
          {message ? (
            <p className="py-10 text-center text-sm text-gray-400">{message}</p>
          ) : (
            groups.map((group) => (
              <div key={group.key} className="mb-3">
                <p className="sticky top-0 bg-slate-100 rounded-lg px-3 py-1.5 text-xs font-extrabold text-slate-700">{group.label}</p>
                {group.items.map((subject) => {
                  const selected = selectedIds.has(subject.id);
                  return (
                    <button
                      key={subject.id}
                      type="button"
                      onClick={() => onSelect(subject)}
                      aria-pressed={selected}
                      className="flex w-full items-center justify-between gap-3 border-b border-gray-100 px-3 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
                    >
                      <span>
                        <span className="block text-sm font-bold text-gray-900">{subject.name}</span>
                        <span className="text-[11px] font-mono text-gray-400">{subject.code}</span>
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1 text-xs font-bold text-white ${
                          selected ? "bg-emerald-500" : "bg-blue-600"
                        }`}
                      >
                        {selected ? <Check size={13} strokeWidth={3} /> : <Plus size={13} />}
                        {selected ? "Terpilih" : "Pilih"}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="pt-4 mt-2 border-t border-gray-100 flex justify-end">
          <button type="button" onClick={onClose} className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-2xs cursor-pointer">
            Selesai Memilih ({selectedSubjects.length})
          </button>
        </div>
      </div>
    </div>
  );
}
