import { ExternalLink, RefreshCw, Search } from "lucide-react";

/** Bagian yang sama di langkah Mapel, Tentor, dan Siswa. */
export function NeedLevel() {
  return <p className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed text-gray-400 text-sm">Pilih paket dan tingkat kelas dulu di langkah Info Kelas.</p>;
}

export function StepHeading({ title, hint, badge, badgeTone = "bg-blue-50 text-blue-700 border-blue-100" }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h4 className="text-sm font-black text-gray-950">{title}</h4>
        <p className="text-xs text-gray-500 mt-0.5">{hint}</p>
      </div>
      {badge && <span className={`text-xs font-bold px-3 py-1.5 rounded-xl border whitespace-nowrap ${badgeTone}`}>{badge}</span>}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }) {
  return (
    <div className="relative flex-1 min-w-[200px]">
      <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full border border-gray-200 rounded-xl pl-9 pr-4 py-2 text-sm bg-white focus:outline-none focus:border-blue-500"
      />
    </div>
  );
}

export const TEXT_BUTTON = "text-xs font-bold text-blue-600 hover:underline whitespace-nowrap cursor-pointer disabled:text-gray-300 disabled:no-underline disabled:cursor-not-allowed";

/** Tautan dibuka di tab baru agar isian wizard tidak hilang. */
export function FixLink({ href, label, onReload }) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline">
        <ExternalLink size={12} /> {label}
      </a>
      <button type="button" onClick={onReload} className="inline-flex items-center gap-1 text-xs font-bold text-gray-600 hover:underline cursor-pointer">
        <RefreshCw size={12} /> Muat ulang
      </button>
    </div>
  );
}
