import { useEffect, useMemo, useState } from "react";
import { Wallet, CheckCircle2, Paperclip, Hourglass, Receipt } from "lucide-react";
import { getParentInvoices, getParentPayments, getParentPaymentProof, paymentBadge } from "@/services/finance/financeService";
import { formatRupiah } from "@/utils/format";
import PremiumStatCard from "../../components/ui/StatCard";
import RefreshButton from "../../components/ui/RefreshButton";
import InvoiceDrawer from "../../components/parent/InvoiceDrawer";
import { Link, useNavigate } from "react-router-dom";

export default function FinancePage() {
  const [summary, setSummary] = useState({ outstanding: 0 });
  const [detailId, setDetailId] = useState(null);
  const navigate = useNavigate();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");

  const loadFinance = () => {
    setLoading(true);
    Promise.all([getParentInvoices(), getParentPayments()])
      .then(([inv, pay]) => {
        setSummary(inv.data.summary || {});
        setPayments(pay.data.data || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadFinance();
  }, []);

  const confirmed = payments.filter((p) => p.status === "CONFIRMED");
  const totalPaid = confirmed.reduce((sum, p) => sum + p.total_amount, 0);
  const pending = payments.filter((p) => p.status === "PENDING").length;

  const filteredPayments = useMemo(() => {
    if (statusFilter === "ALL") return payments;
    return payments.filter((p) => p.status === statusFilter);
  }, [payments, statusFilter]);

  // Buka bukti transfer milik sendiri (lewat API ber-otorisasi)
  const openProof = async (paymentId) => {
    const tab = window.open("", "_blank");
    try {
      const res = await getParentPaymentProof(paymentId);
      tab.location.href = URL.createObjectURL(res.data);
    } catch {
      tab?.close();
    }
  };

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-gray-950 tracking-tight">Ikhtisar Transaksi &amp; Keuangan</h1>
          <p className="text-gray-500 mt-1">Riwayat pembayaran bimbel anak Anda.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-slate-100 p-1 rounded-xl">
            <Link to="/parent/billing" className="px-3.5 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 text-xs font-semibold transition-colors">Tagihan</Link>
            <span className="px-3.5 py-1.5 rounded-lg bg-white text-slate-900 shadow-xs text-xs font-bold">Riwayat Bayar</span>
          </div>
          <RefreshButton onClick={loadFinance} loading={loading} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <PremiumStatCard title="Belum Dibayar" value={formatRupiah(summary.outstanding)} desc="Sisa tagihan aktif" icon={Wallet} colorClass="text-red-700" />
        <PremiumStatCard title="Total Dibayar" value={formatRupiah(totalPaid)} desc="Pembayaran yang sudah diterima" icon={CheckCircle2} colorClass="text-green-700" />
        <PremiumStatCard title="Menunggu Verifikasi" value={pending} desc="Bukti transfer sedang dicek Admin" icon={Hourglass} colorClass="text-amber-700" />
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: "ALL", label: "Semua" },
          { key: "PENDING", label: "Menunggu Verifikasi" },
          { key: "CONFIRMED", label: "Diterima" },
          { key: "REJECTED", label: "Ditolak" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
              statusFilter === tab.key
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 font-bold text-gray-900">Riwayat Pembayaran</div>
        {loading ? (
          <div className="p-5 space-y-3 animate-pulse">
            {[...Array(3)].map((_, i) => <div key={i} className="h-16 rounded-xl bg-slate-100" />)}
          </div>
        ) : filteredPayments.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-400">
            <Receipt className="w-8 h-8 mx-auto mb-2 text-gray-300" />
            Belum ada pembayaran pada kategori ini.
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {filteredPayments.map((p) => (
              <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/50 transition-colors">
                <div>
                  <p className="font-semibold text-gray-800">{p.payment_no} • {p.student_name}</p>
                  <p className="text-xs text-gray-400">
                    {p.payment_date} • {p.payment_method === "CASH" ? "Tunai di bimbel" : `Transfer ${p.payment_channel || ""}`} • {p.invoices?.map((i, idx) => (
                      <button key={i.invoice_id || i.id || idx} onClick={() => setDetailId(i.invoice_id || i.id)} className="font-bold text-blue-600 hover:underline mr-1">{i.invoice_no}</button>
                    ))}
                  </p>
                  {p.status === "REJECTED" && p.reject_reason && <p className="text-xs text-rose-600 mt-0.5">Ditolak: {p.reject_reason}</p>}
                </div>
                <div className="flex items-center gap-3">
                  {p.has_proof && (
                    <button onClick={() => openProof(p.id)} className="text-xs font-bold text-blue-600 flex items-center gap-1 hover:underline"><Paperclip className="w-3.5 h-3.5" /> Bukti</button>
                  )}
                  <div className="text-right">
                    <p className="font-black text-gray-900">{formatRupiah(p.total_amount)}</p>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${paymentBadge(p)?.className}`}>{paymentBadge(p)?.label}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <InvoiceDrawer invoiceId={detailId} onClose={() => setDetailId(null)} onPay={() => { setDetailId(null); navigate("/parent/billing"); }} />
    </div>
  );
}
