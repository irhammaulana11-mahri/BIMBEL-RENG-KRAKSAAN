import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Wallet, Users, ShieldCheck, Scale } from "lucide-react";
import InvoiceTab from "../../../components/admin/finance/InvoiceTab";
import PaymentTab from "../../../components/admin/finance/PaymentTab";
import PayrollTab from "../../../components/admin/finance/PayrollTab";
import FeeRuleTab from "../../../components/admin/finance/FeeRuleTab";
import FinanceSummary from "../../../components/admin/finance/FinanceSummary";
import { getFinanceOverview } from "@/services/finance/financeService";
import { getApiErrorMessage } from "@/utils/apiError";
import Toast from "../../../components/ui/Toast";
import { useToast } from "../../../hooks/useToast";
import { currentPeriod } from "@/utils/format";
import PageHeader from "../../../components/ui/PageHeader";

const TABS = [
  { id: "invoice", label: "Tagihan Siswa", icon: Users },
  { id: "payment", label: "Verifikasi Pembayaran", icon: ShieldCheck },
  { id: "payroll", label: "Honor Tentor", icon: Wallet },
  { id: "rules", label: "Aturan Tarif", icon: Scale },
];

export default function FinancePage() {
  // Tab ikut alamat (?tab=payment) agar notifikasi bisa membuka tab yang tepat
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const activeTab = TABS.some((t) => t.id === requestedTab) ? requestedTab : "invoice";
  const setActiveTab = (id) => setSearchParams({ tab: id }, { replace: true });
  const [period, setPeriod] = useState(currentPeriod());
  const [pendingCount, setPendingCount] = useState(0);
  const { toast, showSuccess, showError, hideToast } = useToast();

  // Ringkasan dimuat ulang setiap kali ada tindakan berhasil
  const [overview, setOverview] = useState(null);
  const [version, setVersion] = useState(0);
  const [queueSignal, setQueueSignal] = useState(0);

  useEffect(() => {
    getFinanceOverview()
      .then((res) => setOverview(res.data.data))
      .catch((err) => showError(getApiErrorMessage(err, "Gagal memuat ringkasan keuangan.")));
  }, [version]);

  const notify = (message, type = "success") => {
    if (type === "error") return showError(message);
    setVersion((v) => v + 1);
    return showSuccess(message);
  };

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <Toast show={toast.show} message={toast.message} type={toast.type} onClose={hideToast} />

        <PageHeader
          title="Manajemen Keuangan"
          description="Kelola tagihan bulanan siswa, verifikasi pembayaran orang tua, dan honor mengajar tentor."
        />

        <FinanceSummary
          data={overview}
          onVerify={() => { setActiveTab("payment"); setQueueSignal((n) => n + 1); }}
          onOverdue={() => setSearchParams({ tab: "invoice", overdue: "1" }, { replace: true })}
        />

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 p-5 sm:p-6 border-b border-slate-100 bg-slate-50/50">

            {/* Switcher Tab Keuangan */}
            <div className="flex flex-wrap bg-slate-100 border border-slate-200 p-1 rounded-xl shrink-0">
              {TABS.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeTab === tab.id ? "bg-white text-brand-600 shadow-xs" : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  <tab.icon className="w-4 h-4" />
                  {tab.label}
                  {tab.id === "payment" && pendingCount > 0 && (
                    <span className="ml-1 px-1.5 rounded-full bg-rose-500 text-white text-[10px]">{pendingCount}</span>
                  )}
                </button>
              ))}
            </div>

            {/* Filter Periode Bulan (aturan tarif tidak per periode) */}
            <div className="flex items-center gap-2" style={activeTab === "rules" ? { display: "none" } : undefined}>
              <span className="text-xs font-bold text-slate-500 uppercase">Periode</span>
              <input
                type="month"
                value={period}
                onChange={(e) => e.target.value && setPeriod(e.target.value)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 font-medium text-slate-700"
              />
            </div>
          </div>

          <div className="p-4 sm:p-6">
            {activeTab === "invoice" && <InvoiceTab period={period} onPeriodChange={setPeriod} onNotify={notify} />}
            {/* Tetap dirender agar badge jumlah verifikasi selalu terbarui */}
            <div hidden={activeTab !== "payment"}>
              <PaymentTab period={period} onNotify={notify} onPendingChange={setPendingCount} queueSignal={queueSignal} />
            </div>
            {activeTab === "payroll" && <PayrollTab period={period} onNotify={notify} />}
            {activeTab === "rules" && <FeeRuleTab onNotify={notify} />}
          </div>
        </div>
    </div>
  );
}
