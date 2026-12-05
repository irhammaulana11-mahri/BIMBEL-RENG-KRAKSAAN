import { useState } from "react";
import { MoreHorizontal } from "lucide-react";

/** Tombol "⋯" berisi pilihan tambahan satu sesi. items: [{ label, icon, onClick }] */
export default function RowMenu({ items, label = "Pilihan sesi" }) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;

  // Menutup saat fokus keluar atau Escape
  const onBlur = (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); };

  return (
    <div className="relative" onBlur={onBlur} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen((v) => !v)} className="p-2.5 rounded-xl text-gray-500 hover:bg-gray-100">
        <MoreHorizontal size={18} />
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-60 bg-white border border-gray-200 rounded-xl shadow-lg py-1">
          {items.map(({ label: text, icon: Icon, onClick }) => (
            <button key={text} type="button" onClick={() => { setOpen(false); onClick(); }}
              className="w-full flex items-center gap-2 px-3 py-2.5 text-left text-xs font-bold text-gray-700 hover:bg-gray-50">
              {Icon && <Icon size={14} className="shrink-0" />} {text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
