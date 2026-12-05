import { useEffect, useState } from "react";
import { Paperclip } from "lucide-react";
import { getParentPayments, getParentPaymentProof, paymentBadge } from "@/services/finance/financeService";
import { getApiErrorMessage } from "@/utils/apiError";
import { formatRupiah, formatDateId } from "@/utils/format";
import { paidTotal } from "@/utils/billing";
import { EmptyState } from "@/components/ui/StateViews";

const FILTERS = [["ALL", "Semua"], ["PENDING", "Menunggu"], ["CONFIRMED", "Diterima"], ["REJECTED", "Ditolak"]];

/** Riwayat pembayaran; version berubah setiap kali data perlu dimuat ulang. */
export default function PaymentHistory({ childId, version, onDetail, onError }) {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL");

  useEffect(() => {
    setLoading(true);
    getParentPayments()
      .then((res) => setPayments(res.data.data || []))
      .catch((err) => onError(getApiErrorMessage(err, "Gagal memuat riwayat pembayaran.")))
      .finally(() => setLoading(false));
  }, [version]);

  const mine = childId ? payments.filter((p) => p.student_id === childId) : payments;
  const shown = filter === "ALL" ? mine : mine.filter((p) => p.status === filter);

  // Tab dibuka dulu agar tidak diblokir browser, lalu diisi bukti dari API ber-otorisasi
  const openProof = async (paymentId) => {
    const tab = window.open("", "_blank");
    try {
      const res = await getParentPaymentProof(paymentId);
      tab.location.href = URL.createObjectURL(res.data);
    } catch (err) {
      tab?.close();
      onError(getApiErrorMessage(err, "Gagal membuka bukti."));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map(([key, label]) => (
            <button key={key} type="button" onClick={() => setFilter(key)} aria-pressed={filter === key} className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${filter === key ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{label}</button>
          ))}
        </div>
        <p className="text-sm text-slate-600">Total diterima <b className="text-emerald-700">{formatRupiah(paidTotal(mine))}</b></p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3 animate-pulse">
            {[...Array(3)].map((_, i) => <div key={i} className="h-16 rounded-xl bg-slate-100" />)}
          </div>
        ) : shown.length === 0 ? (
          <EmptyState title="Belum ada pembayaran" description="Belum ada pembayaran pada kategori ini." />
        ) : (
          <div className="divide-y divide-gray-100">
            {shown.map((p) => (
              <div key={p.id} className="p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900">{formatDateId(p.payment_date)} • {p.student_name}</p>
                  <p className="text-xs text-gray-500">
                    {p.payment_method === "CASH" ? "Tunai di bimbel" : `Transfer ${p.payment_channel || ""}`} • {p.payment_no} •{" "}
                    {p.invoices?.map((i) => (
                      <button key={i.invoice_id} type="button" onClick={() => onDetail(i.invoice_id)} className="font-bold text-blue-700 hover:underline mr-1 cursor-pointer">{i.invoice_no}</button>
                    ))}
                  </p>
                  {p.status === "REJECTED" && p.reject_reason && <p className="text-xs text-rose-700 mt-0.5">Ditolak: {p.reject_reason}</p>}
                  {p.has_proof && (
                    <button type="button" onClick={() => openProof(p.id)} className="mt-1 text-xs font-bold text-blue-700 flex items-center gap-1 hover:underline cursor-pointer"><Paperclip className="w-3.5 h-3.5" /> Lihat bukti</button>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <p className="font-black text-gray-900">{formatRupiah(p.total_amount)}</p>
                  <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${paymentBadge(p)?.className}`}>{paymentBadge(p)?.label}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
