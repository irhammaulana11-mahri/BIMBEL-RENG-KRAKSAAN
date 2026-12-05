import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { formatRupiah } from "@/utils/format";
import TransferAccountBox from "./TransferAccountBox";

/** Hal pertama yang perlu diketahui orang tua: berapa yang harus dibayar dan ke mana. */
export default function DueSummary({ summary, account }) {
  if (!summary.open_count) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-5">
        <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
        <p className="font-bold text-emerald-900">Tidak ada tagihan yang perlu dibayar.</p>
      </div>
    );
  }

  const overdue = summary.overdue_count > 0;
  return (
    <div className={`rounded-2xl border p-5 space-y-4 ${overdue ? "border-rose-200 bg-rose-50/60" : "border-slate-200 bg-white"}`}>
      <div>
        <p className="text-xs font-bold text-slate-600 uppercase">Harus dibayar</p>
        <p className="text-3xl sm:text-4xl font-black text-gray-950">{formatRupiah(summary.outstanding)}</p>
        <p className={`mt-1 text-sm font-semibold flex items-center gap-1.5 ${overdue ? "text-rose-700" : "text-slate-600"}`}>
          {overdue && <AlertTriangle className="w-4 h-4 shrink-0" />}
          {overdue ? `${summary.overdue_count} dari ${summary.open_count} tagihan lewat jatuh tempo` : `${summary.open_count} tagihan belum lunas`}
        </p>
      </div>
      <TransferAccountBox account={account} />
    </div>
  );
}
