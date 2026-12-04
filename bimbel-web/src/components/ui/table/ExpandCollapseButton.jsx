import { Minus, Plus } from "lucide-react";

/**
 * Satu tombol di header tabel berkelompok.
 * Semua tertutup: "+" (buka semua). Ada yang terbuka: "−" (tutup semua).
 */
export default function ExpandCollapseButton({ anyOpen, onExpandAll, onCollapseAll }) {
  const label = anyOpen ? "Tutup semua" : "Buka semua";
  const Icon = anyOpen ? Minus : Plus;

  return (
    <button
      type="button"
      onClick={anyOpen ? onCollapseAll : onExpandAll}
      title={label}
      aria-label={label}
      className="mr-3 inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-300 bg-white align-middle text-slate-600 hover:bg-slate-100 cursor-pointer"
    >
      <Icon size={14} />
    </button>
  );
}
