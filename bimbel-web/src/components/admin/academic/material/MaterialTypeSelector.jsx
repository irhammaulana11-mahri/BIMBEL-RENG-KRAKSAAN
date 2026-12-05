import { ArrowLeft, Check } from "lucide-react";
import { MATERIAL_TYPES } from "@/components/constants/material.constants";

/** Pilihan jenis materi. onBack diisi bila dipakai berdiri sendiri (menu Mata Pelajaran). */
export default function MaterialTypeSelector({ curriculum, selected, onBack, onSelectType }) {
  return (
    <div className="space-y-4">
      {onBack && (
        <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
          <button type="button" onClick={onBack} aria-label="Kembali" className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer">
            <ArrowLeft size={18} />
          </button>
          <div>
            <h3 className="text-sm font-black text-gray-950">{curriculum.title}</h3>
            <p className="text-xs text-gray-500">Pilih jenis materi</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {Object.values(MATERIAL_TYPES).map(({ key, label, desc, icon: Icon, badgeBg }) => {
          const active = selected === key;

          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectType(key)}
              aria-pressed={active}
              className={`p-3.5 rounded-2xl border-2 flex items-center gap-3 text-left cursor-pointer ${active ? "border-blue-600 bg-blue-50" : "border-gray-200 hover:border-blue-300"}`}
            >
              <span className={`p-2.5 rounded-xl border shrink-0 ${badgeBg}`}><Icon size={20} /></span>
              <span className="flex-1">
                <span className="block text-sm font-bold text-gray-900">{label}</span>
                <span className="block text-xs text-gray-500">{desc}</span>
              </span>
              {active && <Check size={16} className="text-blue-600 shrink-0" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
