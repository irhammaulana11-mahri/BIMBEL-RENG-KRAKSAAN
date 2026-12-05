import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, X, Hourglass, CheckCircle2, XCircle, AlarmClock, Search } from "lucide-react";
import Toast from "../../../components/ui/Toast";
import RefreshButton from "../../../components/ui/RefreshButton";
import PremiumStatCard from "../../../components/ui/StatCard";
import { TablePagination } from "@/components/ui/table";
import useClientPagination from "@/hooks/useClientPagination";
import { useToast } from "../../../hooks/useToast";
import { getRescheduleRequests } from "@/services/academic/requestService";
import { REQUEST_STATUS, formatSessionDate } from "@/services/parent/parentService";
import { getApiErrorMessage } from "@/utils/apiError";
import { filterRequests, requestState, sessionDue, timeAgo } from "@/utils/requests";
import RescheduleDecisionModal from "@/components/admin/academic/request/RescheduleDecisionModal";

const STATUS_TABS = [
  { value: "PENDING", label: "Menunggu" },
  { value: "APPROVED", label: "Disetujui" },
  { value: "REJECTED", label: "Ditolak" },
  { value: "CANCELLED", label: "Dibatalkan" },
  { value: "ALL", label: "Semua" },
];

const TONES = {
  ok: "text-emerald-700",
  warn: "text-amber-700",
  danger: "text-rose-700",
  muted: "text-gray-500",
};

const slot = (date, start, end) =>
  `${formatSessionDate(date, { weekday: "short", day: "numeric", month: "short" })} ${start}${end ? `–${end}` : ""}`;

function RequestCard({ request: r, onDecide }) {
  const state = requestState(r);
  const due = r.status === "PENDING" ? sessionDue(r.session?.session_date, r.session?.start_time) : null;

  return (
    <article className="border border-gray-200 rounded-2xl p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-bold text-gray-900">
            {r.session?.subject_name} · {r.session?.class_name}
            <span className="ml-2 text-xs font-semibold text-gray-500">{r.session?.students_count ?? 0} siswa · {r.session?.tentor_name || "-"}</span>
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${r.requester_type === "PARENT" ? "bg-purple-50 text-purple-700" : "bg-sky-50 text-sky-700"}`}>{r.requester_type === "PARENT" ? "Orang Tua" : "Tentor"}</span>
            <span><b className="text-gray-700">{r.requester_name}</b>{r.student_name && ` (wali ${r.student_name})`} · diajukan <span title={r.created_at}>{timeAgo(r.created_at)}</span></span>
          </p>
        </div>
        {due ? (
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${due.urgent ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600"}`}>
            <AlarmClock size={13} /> {due.label}
          </span>
        ) : (
          <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${REQUEST_STATUS[r.status]?.className}`}>{REQUEST_STATUS[r.status]?.label}</span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="rounded-xl border border-gray-200 px-3 py-2">
          <p className="text-[10px] font-black uppercase tracking-wide text-gray-400">Semula</p>
          <p className="text-sm font-semibold text-gray-600">{slot(r.original_date, r.original_start_time)}</p>
        </div>
        <ArrowRight size={16} className="text-gray-400" />
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2">
          <p className="text-[10px] font-black uppercase tracking-wide text-blue-600">{r.status === "APPROVED" ? "Dipindah ke" : "Usulan"}</p>
          <p className="text-sm font-bold text-gray-900">{slot(r.proposed_date, r.proposed_start_time, r.proposed_end_time)}</p>
        </div>
        {r.adjusted && <p className="text-xs font-semibold text-amber-700">Usulan asli: {slot(r.requested_date, r.requested_start_time, r.requested_end_time)}</p>}
      </div>

      <p className="text-sm text-gray-600">“{r.reason}”</p>
      {r.review_note && <p className="text-xs text-gray-500">Catatan: {r.review_note}{r.reviewer_name ? ` — ${r.reviewer_name}, ${r.reviewed_at}` : r.reviewed_at ? ` — otomatis, ${r.reviewed_at}` : ""}</p>}

      {state && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-t border-gray-100 pt-3">
          <div className={`text-xs ${TONES[state.tone]}`}>
            <p className="font-bold">{state.tone === "ok" ? "✓" : "⚠"} {state.label}</p>
            {state.details?.map((detail) => <p key={detail} className="mt-0.5">• {detail}</p>)}
          </div>
          <div className="flex justify-end gap-2 shrink-0">
            <button type="button" onClick={() => onDecide({ item: r, mode: "reject" })} className="px-4 py-2 border border-rose-200 text-rose-600 hover:bg-rose-50 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"><X size={14} /> Tolak</button>
            <button type="button" onClick={() => onDecide({ item: r, mode: "approve" })} disabled={!r.can_approve} className="px-4 py-2 bg-emerald-600 enabled:hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 enabled:cursor-pointer disabled:opacity-40"><Check size={14} /> Setujui</button>
          </div>
        </div>
      )}
    </article>
  );
}

export default function RescheduleRequestPage() {
  const [status, setStatus] = useState("PENDING");
  const [requester, setRequester] = useState("ALL");
  const [keyword, setKeyword] = useState("");
  const [items, setItems] = useState([]);
  const [pending, setPending] = useState(0);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [decision, setDecision] = useState(null); // { item, mode: 'approve' | 'reject' }
  const { toast, showSuccess, showError, hideToast } = useToast();

  // active: jawaban tab lama tidak boleh menimpa tab yang sedang dibuka
  const load = useCallback(async (active = () => true) => {
    setLoading(true);
    try {
      const res = await getRescheduleRequests({ status });
      if (!active()) return;
      setItems(res.data.data || []);
      setPending(res.data.pending?.reschedule ?? 0);
      setStats(res.data.stats || {});
    } catch (err) {
      if (active()) showError(getApiErrorMessage(err, "Gagal memuat pengajuan."));
    } finally {
      if (active()) setLoading(false);
    }
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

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
          <h1 className="text-3xl font-black text-gray-950 tracking-tight">Pengajuan Pindah Jadwal</h1>
          <p className="text-gray-500">Usulan dari orang tua dan tentor. Persetujuan memindahkan sesi untuk seluruh siswa kelas.</p>
        </div>
        <RefreshButton onClick={() => load()} loading={loading} className="self-start md:self-auto shrink-0" />
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <PremiumStatCard compact title="Menunggu" value={stats.PENDING ?? 0} desc="Perlu keputusan" icon={Hourglass} colorClass="text-amber-700" />
        <PremiumStatCard compact title="Mendesak" value={stats.urgent ?? 0} desc="Sesi dalam 24 jam" icon={AlarmClock} colorClass="text-red-700" />
        <PremiumStatCard compact title="Disetujui" value={stats.APPROVED ?? 0} desc="Sesi dipindahkan" icon={CheckCircle2} colorClass="text-green-700" />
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
        <div className="border border-gray-200 rounded-2xl p-8 text-center text-gray-400">
          {items.length ? "Tidak ada pengajuan yang cocok dengan pencarian." : "Tidak ada pengajuan."}
        </div>
      ) : (
        <div className="space-y-3">
          {pageRows.map((r) => <RequestCard key={r.id} request={r} onDecide={setDecision} />)}
          <TablePagination pagination={pagination} onPageChange={onPageChange} label="pengajuan" />
        </div>
      )}

      <RescheduleDecisionModal
        key={decision ? `${decision.item.id}-${decision.mode}` : "tutup"}
        decision={decision}
        onClose={() => setDecision(null)}
        onDone={(message) => { setDecision(null); showSuccess(message); load(); }}
      />
    </div>
  );
}
