/** Posisi bukti yang sudah dikirim: Terkirim → Diperiksa → Diterima. */
export default function PaymentSteps() {
  const steps = [["Terkirim", "done"], ["Diperiksa admin", "now"], ["Diterima", "next"]];
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold" aria-label="Status bukti pembayaran">
      {steps.map(([label, state], i) => (
        <li key={label} className="flex items-center gap-1.5" aria-current={state === "now" ? "step" : undefined}>
          {i > 0 && <span className={`h-px w-4 sm:w-8 ${state === "next" ? "bg-slate-300" : "bg-emerald-400"}`} />}
          <span className={`h-2.5 w-2.5 rounded-full ${state === "done" ? "bg-emerald-500" : state === "now" ? "bg-amber-500" : "border border-slate-400"}`} />
          <span className={state === "now" ? "text-amber-800" : state === "done" ? "text-emerald-800" : "text-slate-500"}>{label}</span>
        </li>
      ))}
    </ol>
  );
}
