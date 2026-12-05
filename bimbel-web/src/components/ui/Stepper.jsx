import { Check } from "lucide-react";

/** Penanda langkah bernomor untuk wizard. onSelect hanya dipakai untuk kembali ke langkah sebelumnya. */
export default function Stepper({ steps, current, onSelect }) {
  return (
    <ol className="flex items-start mb-5">
      {steps.map((label, i) => {
        const number = i + 1;
        const active = current === number;
        const done = current > number;
        const tone = active ? "bg-blue-600 text-white ring-4 ring-blue-100" : done ? "bg-emerald-500 text-white" : "bg-gray-100 text-gray-500";

        return (
          <li key={label} className="relative flex-1">
            {number > 1 && <span className={`absolute right-1/2 top-4 h-0.5 w-full ${current >= number ? "bg-emerald-500" : "bg-gray-100"}`} aria-hidden="true" />}
            <button
              type="button"
              disabled={!done || !onSelect}
              onClick={() => onSelect(number)}
              aria-current={active ? "step" : undefined}
              className="relative z-10 w-full flex flex-col items-center gap-1 enabled:cursor-pointer"
            >
              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${tone}`}>
                {done ? <Check size={14} /> : number}
              </span>
              <span className={`text-[11px] font-bold ${active ? "text-blue-700" : "text-gray-500 hidden sm:block"}`}>{label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
