import { Eye, FileDown, Upload, XCircle } from "lucide-react";
import { INVOICE_STATUS } from "@/services/finance/financeService";
import { formatRupiah, formatPeriod } from "@/utils/format";
import { dueLabel, lastRejection } from "@/utils/billing";
import PaymentSteps from "./PaymentSteps";

const DUE_TONE = { overdue: "text-rose-700", soon: "text-amber-800", normal: "text-slate-600" };

export default function BillCard({ bill, today, downloading, onDetail, onPdf, onPay }) {
  const isOpen = ["UNPAID", "PARTIAL"].includes(bill.status);
  const due = dueLabel(bill, today);
  const rejection = lastRejection(bill);
  const title = bill.period_month
    ? `SPP ${formatPeriod(`${bill.period_year}-${String(bill.period_month).padStart(2, "0")}`)}`
    : "Tagihan Lainnya";

  return (
    <div className={`bg-white rounded-2xl border p-4 sm:p-5 space-y-3 ${due.tone === "overdue" ? "border-rose-200" : "border-gray-200"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold text-gray-900">{title} • {bill.student_name}</p>
          <p className="text-xs text-gray-500">{bill.class_name} • {bill.invoice_no}{bill.invoice_type === "ADJUSTMENT" ? " • Penyesuaian" : ""}</p>
          <p className={`mt-1 text-xs font-bold ${DUE_TONE[due.tone]}`}>{due.text}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-lg sm:text-xl font-black text-gray-900">{formatRupiah(isOpen ? bill.remaining_amount : bill.total_amount)}</p>
          <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${INVOICE_STATUS[bill.status]?.className}`}>{INVOICE_STATUS[bill.status]?.label}</span>
          {bill.status === "PARTIAL" && <p className="mt-1 text-[11px] text-gray-500">dari {formatRupiah(bill.total_amount)}</p>}
        </div>
      </div>

      {bill.has_pending_payment && <PaymentSteps />}
      {rejection && (
        <p className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
          <XCircle className="w-4 h-4 shrink-0" /> <span>Bukti terakhir ditolak: {rejection}</span>
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-3">
        <button type="button" onClick={onDetail} className="px-3 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"><Eye className="w-4 h-4" /> Detail</button>
        <button type="button" onClick={onPdf} disabled={downloading} className="px-3 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"><FileDown className="w-4 h-4" /> {downloading ? "Mengunduh..." : "PDF"}</button>
        {isOpen && !bill.has_pending_payment && (
          <button type="button" onClick={onPay} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-4 h-4" /> {rejection ? "Unggah ulang bukti" : "Kirim bukti bayar"}
          </button>
        )}
      </div>
    </div>
  );
}
