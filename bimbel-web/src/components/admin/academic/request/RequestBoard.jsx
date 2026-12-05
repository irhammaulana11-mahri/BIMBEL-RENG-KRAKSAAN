import { useCallback, useEffect, useMemo, useState } from "react";
import { Hourglass, CheckCircle2, XCircle, AlarmClock, Search } from "lucide-react";
import Toast from "@/components/ui/Toast";
import RefreshButton from "@/components/ui/RefreshButton";
import PremiumStatCard from "@/components/ui/StatCard";
import { TablePagination } from "@/components/ui/table";
import useClientPagination from "@/hooks/useClientPagination";
import { useToast } from "@/hooks/useToast";
import { getApiErrorMessage } from "@/utils/apiError";
import { filterRequests } from "@/utils/requests";
import { EmptyState } from "@/components/ui/StateViews";

const STATUS_TABS = [
  { value: "PENDING", label: "Menunggu" },
  { value: "APPROVED", label: "Disetujui" },
  { value: "REJECTED", label: "Ditolak" },
  { value: "CANCELLED", label: "Dibatalkan" },
  { value: "ALL", label: "Semua" },
];

/**
 * Kerangka kotak pengajuan Admin: statistik, tab status, filter, daftar berpaginasi, dan modal keputusan.
 * fetcher({status}) harus stabil (fungsi service). renderModal(decision, close, done).
 */
export default function RequestBoard({ title, description, fetcher, pendingKey, approvedDesc, renderCard, renderModal }) {
  const [status, setStatus] = useState("PENDING");
  const [requester, setRequester] = useState("ALL");
  const [keyword, setKeyword] = useState("");
  const [items, setItems] = useState([]);
  const [pending, setPending] = useState(0);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [decision, setDecision] = useState(null); // { item, mode }
  const { toast, showSuccess, showError, hideToast } = useToast();

  // active: jawaban tab lama tidak boleh menimpa tab yang sedang dibuka
  const load = useCallback(async (active = () => true) => {
    setLoading(true);
    try {
      const res = await fetcher({ status });
      if (!active()) return;
      setItems(res.data.data || []);
      setPending(res.data.pending?.[pendingKey] ?? 0);
      setStats(res.data.stats || {});
    } catch (err) {
      if (active()) showError(getApiErrorMessage(err, "Gagal memuat pengajuan."));
    } finally {
      if (active()) setLoading(false);
    }
  }, [status, fetcher, pendingKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let current = true;
    load(() => current);
    return () => { current = false; };
  }, [load]);

  const filtered = useMemo(() => filterRequests(items, requester, keyword), [items, requester, keyword]);
  const { pageRows, pagination, onPageChange } = useClientPagination(filtered, 10);

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <Toast show={toast.show} message={toast.message} type={toast.type} onClose={hideToast} />
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-gray-950 tracking-tight">{title}</h1>
          <p className="text-gray-500">{description}</p>
        </div>
        <RefreshButton onClick={() => load()} loading={loading} className="self-start md:self-auto shrink-0" />
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <PremiumStatCard compact title="Menunggu" value={stats.PENDING ?? 0} desc="Perlu keputusan" icon={Hourglass} colorClass="text-amber-700" />
        <PremiumStatCard compact title="Mendesak" value={stats.urgent ?? 0} desc="Sesi dalam 24 jam" icon={AlarmClock} colorClass="text-red-700" />
        <PremiumStatCard compact title="Disetujui" value={stats.APPROVED ?? 0} desc={approvedDesc} icon={CheckCircle2} colorClass="text-green-700" />
        <PremiumStatCard compact title="Ditolak" value={stats.REJECTED ?? 0} desc={`${stats.CANCELLED ?? 0} dibatalkan pengaju`} icon={XCircle} colorClass="text-indigo-700" />
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap bg-gray-100 p-1 rounded-xl w-fit">
          {STATUS_TABS.map((t) => (
            <button key={t.value} type="button" aria-pressed={status === t.value} onClick={() => { setStatus(t.value); onPageChange(1); }} className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${status === t.value ? "bg-white text-blue-600 shadow-xs" : "text-gray-500"}`}>
              {t.label}
              {t.value === "PENDING" && pending > 0 && <span className="px-1.5 rounded-full bg-rose-500 text-white text-[10px]">{pending}</span>}
            </button>
          ))}
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <select aria-label="Asal pengajuan" value={requester} onChange={(e) => { setRequester(e.target.value); onPageChange(1); }} className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold">
            <option value="ALL">Semua pengaju</option>
            <option value="PARENT">Orang tua</option>
            <option value="TENTOR">Tentor</option>
          </select>
          <div className="relative sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" aria-label="Cari pengajuan" placeholder="Cari nama, kelas, mapel..." value={keyword} onChange={(e) => { setKeyword(e.target.value); onPageChange(1); }} className="w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 py-2 text-xs font-bold outline-none focus:border-blue-500" />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[...Array(3)].map((_, i) => <div key={i} className="h-32 rounded-2xl bg-slate-100" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState card title="Tidak ada pengajuan" description={items.length ? "Tidak ada pengajuan yang cocok dengan pencarian." : "Belum ada pengajuan pada status ini."} />
      ) : (
        <div className="space-y-3">
          {pageRows.map((r) => <div key={r.id}>{renderCard(r, (mode) => setDecision({ item: r, mode }))}</div>)}
          <TablePagination pagination={pagination} onPageChange={onPageChange} label="pengajuan" />
        </div>
      )}

      {decision && (
        <div key={`${decision.item.id}-${decision.mode}`}>
          {renderModal(decision, () => setDecision(null), (message) => { setDecision(null); showSuccess(message); load(); })}
        </div>
      )}
    </div>
  );
}
