import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

const COLORS = { good: "text-emerald-400", bad: "text-rose-400", warn: "text-amber-300", plain: "text-white" };

/** Panel gelap sorotan dashboard, gaya "Arus Kas" milik admin: tiga angka utama lalu isi pendukung. */
export default function HighlightPanel({ title, icon: Icon, link, figures = [], children }) {
  return (
    <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-2xl p-5 sm:p-6 shadow-sm">
      <div className="flex flex-wrap justify-between items-center gap-2 border-b border-white/10 pb-3 mb-5">
        <h3 className="text-sm font-bold tracking-wider uppercase text-slate-200 flex items-center gap-2">{Icon && <Icon className="w-4 h-4 text-brand-400" />} {title}</h3>
        {link && <Link to={link.to} className="text-xs font-bold text-brand-300 hover:text-white transition-colors flex items-center gap-1">{link.label} <ArrowRight size={12} /></Link>}
      </div>
      {figures.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-6">
          {figures.map((f) => (
            <div key={f.label} className="min-w-0">
              <p className="text-xs text-slate-400 font-bold uppercase">{f.label}</p>
              <p className={`text-xl sm:text-2xl font-extrabold font-mono mt-1 break-words ${COLORS[f.color] || COLORS.plain}`}>{f.value}</p>
              {f.hint && <p className="text-[11px] text-slate-400 mt-0.5">{f.hint}</p>}
            </div>
          ))}
        </div>
      )}
      {children}
    </div>
  );
}
