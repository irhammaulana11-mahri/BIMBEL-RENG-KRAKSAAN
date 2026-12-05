/**
 * Grafik batang per bulan, satu sumbu. series: [{ name, color, values }].
 * Nilai muncul saat disentuh/difokus; bulan terakhir selalu tertulis, dan ada tabel untuk pembaca layar.
 */
export default function MonthlyBars({ labels, series, format = String, caption }) {
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const last = labels.length - 1;
  const describe = (i) => series.map((s) => `${s.name} ${format(s.values[i])}`).join(", ");

  return (
    <div>
      {series.length > 1 && (
        <div className="flex flex-wrap gap-4 mb-3 text-xs font-semibold text-slate-600">
          {series.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs" style={{ background: s.color }} /> {s.name}</span>
          ))}
        </div>
      )}
      <div className="flex items-end gap-2 h-32 border-b border-slate-200" aria-hidden="true">
        {labels.map((label, i) => (
          <div key={label} tabIndex={0} className="group relative flex-1 h-full flex items-end justify-center gap-0.5 outline-none focus-visible:bg-slate-100 hover:bg-slate-50">
            {series.map((s) => (
              <div key={s.name} className="w-full max-w-5 rounded-t-sm" style={{ background: s.color, height: s.values[i] > 0 ? `${Math.max(3, (s.values[i] / max) * 100)}%` : 0 }} />
            ))}
            <div className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white group-hover:block group-focus:block ${i === 0 ? "left-0" : i === last ? "right-0" : "left-1/2 -translate-x-1/2"}`}>
              {label}: {describe(i)}
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-2 mt-1" aria-hidden="true">
        {labels.map((label) => <span key={label} className="flex-1 text-center text-[10px] text-slate-500">{label.split(" ")[0]}</span>)}
      </div>
      <p className="mt-2 text-xs text-slate-600">{labels[last]}: <b className="text-slate-900">{describe(last)}</b></p>
      <table className="sr-only">
        <caption>{caption}</caption>
        <thead><tr><th>Bulan</th>{series.map((s) => <th key={s.name}>{s.name}</th>)}</tr></thead>
        <tbody>{labels.map((label, i) => <tr key={label}><td>{label}</td>{series.map((s) => <td key={s.name}>{format(s.values[i])}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
