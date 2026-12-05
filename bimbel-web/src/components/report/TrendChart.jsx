import { barHeight } from "@/utils/progress";

const shortMonth = (period) => {
  const [year, month] = period.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("id-ID", { month: "short" });
};

/**
 * Batang enam bulan untuk satu angka berskala 0–100. Bulan terpilih ditebalkan dan diberi angka;
 * mengklik batang berpindah ke bulan itu.
 */
export default function TrendChart({ months, field, format, label, selected, onSelect }) {
  return (
    <div role="group" aria-label={`${label} enam bulan`} className="grid grid-cols-6 gap-1">
      {months.map((m) => {
        const value = m[field];
        const active = m.period === selected;
        const text = `${m.label}: ${value === null ? "tidak ada data" : format(value)}`;
        return (
          <button key={m.period} type="button" onClick={() => onSelect(m.period)} aria-pressed={active} aria-label={text} title={text}
            className="group flex flex-col items-center cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-blue-600">
            <span className="h-4 text-[11px] font-black text-gray-900 whitespace-nowrap">{active && value !== null ? format(value) : ""}</span>
            <span className="h-20 w-full flex items-end justify-center border-b border-gray-300">
              {value === null
                ? <span className="text-xs text-gray-400 leading-none pb-1">-</span>
                : <span className={`w-full max-w-6 rounded-t ${active ? "bg-blue-600" : "bg-blue-300 group-hover:bg-blue-400"}`} style={{ height: `${barHeight(value)}%` }} />}
            </span>
            <span className={`mt-1 text-[11px] ${active ? "font-black text-gray-900" : "text-gray-500"}`}>{shortMonth(m.period)}</span>
          </button>
        );
      })}
    </div>
  );
}
