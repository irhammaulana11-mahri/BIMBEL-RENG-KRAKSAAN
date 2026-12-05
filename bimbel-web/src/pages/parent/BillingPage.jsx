import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Toast from "../../components/ui/Toast";
import { useToast } from "../../hooks/useToast";
import { getParentInvoices } from "@/services/finance/financeService";
import { getApiErrorMessage } from "@/utils/apiError";
import { todayDate } from "@/utils/format";
import { sortBills } from "@/utils/billing";
import RefreshButton from "../../components/ui/RefreshButton";
import InvoiceDrawer from "../../components/parent/InvoiceDrawer";
import DueSummary from "../../components/parent/DueSummary";
import BillCard from "../../components/parent/BillCard";
import PaymentHistory from "../../components/parent/PaymentHistory";
import PaymentProofModal from "../../components/parent/PaymentProofModal";
import { downloadFile } from "@/utils/download";
import { EmptyState } from "@/components/ui/StateViews";

const FILTERS = [["ALL", "Semua"], ["OPEN", "Belum lunas"], ["PAID", "Lunas"]];

export default function ParentBillingPage() {
  // Tab ikut alamat (?tab=history) agar tautan lama ke menu Keuangan tetap sampai
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get("tab") === "history" ? "history" : "bills";
  const [invoices, setInvoices] = useState([]);
  const [summary, setSummary] = useState({ outstanding: 0, open_count: 0, overdue_count: 0 });
  const [account, setAccount] = useState(null);
  const [children, setChildren] = useState([]);
  const [childFilter, setChildFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const [paying, setPaying] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [downloading, setDownloading] = useState(null);
  const [filter, setFilter] = useState("ALL");
  const { toast, showSuccess, showError, hideToast } = useToast();

  const loadInvoices = async () => {
    try {
      const res = await getParentInvoices({ student_id: childFilter });
      setInvoices(res.data.data || []);
      setSummary(res.data.summary || {});
      setChildren(res.data.children || []);
      setAccount(res.data.payment_account || null);
    } catch (err) {
      showError(getApiErrorMessage(err, "Gagal mengambil tagihan."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadInvoices(); }, [childFilter, version]);

  const downloadPdf = async (bill) => {
    setDownloading(bill.id);
    try {
      await downloadFile(`/parent/invoices/${bill.id}/pdf`, `Invoice-${bill.invoice_no}.pdf`);
    } catch (err) {
      showError(getApiErrorMessage(err, "Gagal mengunduh invoice."));
    } finally {
      setDownloading(null);
    }
  };

  const shown = sortBills(invoices).filter((bill) =>
    filter === "ALL" ? true : filter === "PAID" ? bill.status === "PAID" : ["UNPAID", "PARTIAL"].includes(bill.status));

  return (
    <div className="page-card space-y-5 animate-in fade-in duration-300">
      <Toast show={toast.show} message={toast.message} type={toast.type} onClose={hideToast} />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-950 tracking-tight">Tagihan &amp; Pembayaran</h1>
          <p className="text-gray-500 mt-1">Bayar tagihan bimbel anak dan lihat riwayatnya.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {children.length > 1 && (
            <select aria-label="Saring per anak" value={childFilter} onChange={e => setChildFilter(e.target.value)} className="rounded-xl border px-3 py-2 text-sm bg-white">
              <option value="">Semua anak</option>
              {children.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          )}
          <RefreshButton onClick={() => { setLoading(true); setVersion((v) => v + 1); }} loading={loading} />
        </div>
      </div>

      {!loading && <DueSummary summary={summary} account={account} />}

      <div className="inline-flex bg-slate-100 p-1 rounded-xl" role="tablist">
        {[["bills", "Tagihan"], ["history", "Riwayat Bayar"]].map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setSearchParams(key === "history" ? { tab: "history" } : {}, { replace: true })}
            className={`px-4 py-2 rounded-lg text-sm font-bold cursor-pointer ${tab === key ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`}>{label}</button>
        ))}
      </div>

      {tab === "history" ? (
        <PaymentHistory childId={childFilter} version={version} onDetail={setDetailId} onError={showError} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {FILTERS.map(([key, label]) => (
              <button key={key} type="button" onClick={() => setFilter(key)} aria-pressed={filter === key} className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${filter === key ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{label}</button>
            ))}
          </div>

          {loading ? (
            <div className="space-y-4 animate-pulse">
              {[...Array(3)].map((_, i) => <div key={i} className="h-32 rounded-2xl bg-slate-100" />)}
            </div>
          ) : shown.length === 0 ? (
            <EmptyState card title="Tidak ada tagihan" description="Tidak ada tagihan pada kategori ini." />
          ) : (
            shown.map((bill) => (
              <BillCard key={bill.id} bill={bill} today={todayDate()} downloading={downloading === bill.id}
                onDetail={() => setDetailId(bill.id)} onPdf={() => downloadPdf(bill)} onPay={() => setPaying(bill)} />
            ))
          )}
        </div>
      )}

      <InvoiceDrawer invoiceId={detailId} onClose={() => setDetailId(null)} onPay={(inv) => { setDetailId(null); setPaying(inv); }} />
      <PaymentProofModal
        account={account}
        invoice={paying}
        onClose={() => setPaying(null)}
        onDone={(message) => { setPaying(null); showSuccess(message); setVersion((v) => v + 1); }}
      />
    </div>
  );
}
