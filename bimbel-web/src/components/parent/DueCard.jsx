import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { formatRupiah } from "@/utils/format";
import { dueNote } from "@/utils/dashboard";

/** Yang paling mendesak bagi orang tua; rinciannya ada di menu Tagihan & Pembayaran. */
export default function DueCard({ summary }) {
  const note = dueNote(summary);
  if (!note) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-5">
        <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
        <p className="font-bold text-emerald-900">Tidak ada tagihan yang perlu dibayar.</p>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4 ${note.overdue ? "border-rose-200 bg-rose-50/60" : "border-slate-200 bg-white"}`}>
      <div className="min-w-0">
        <p className="text-xs font-bold text-slate-600 uppercase">Harus dibayar</p>
        <p className="text-3xl font-black text-gray-950">{formatRupiah(summary.outstanding)}</p>
        <p className={`mt-1 text-sm font-semibold flex items-center gap-1.5 ${note.overdue ? "text-rose-700" : "text-slate-600"}`}>
          {note.overdue && <AlertTriangle className="w-4 h-4 shrink-0" />} {note.text}
        </p>
      </div>
      <Link to="/parent/billing" className="w-full sm:w-auto text-center px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold">{note.action}</Link>
    </div>
  );
}
