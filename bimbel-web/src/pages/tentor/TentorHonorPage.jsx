import { useEffect, useState } from "react";
import { Wallet, ChevronDown, ChevronUp, CheckCircle2, Hourglass, FileDown, PiggyBank, CalendarCheck, Banknote, AlertTriangle, Paperclip } from "lucide-react";
import PremiumStatCard from "../../components/ui/StatCard";
import RefreshButton from "../../components/ui/RefreshButton";
import { downloadFile } from "@/utils/download";
import { getTentorHonor, confirmHonorReceipt, getHonorTransferProof, PAYROLL_STATUS, RECEIPT_STATUS } from "@/services/finance/financeService";
import { getApiErrorMessage } from "@/utils/apiError";
import { formatRupiah, formatDateId } from "@/utils/format";
import { EmptyState } from "@/components/ui/StateViews";

export default function TentorHonorPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(null);
  const [downloading, setDownloading] = useState(null);
  const [dispute, setDispute] = useState({ id: null, note: "" });
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState("");

  const load = () => {
    setRefreshing(true);
    return getTentorHonor()
      .then(res => setData(res.data.data))
      .catch(err => setError(getApiErrorMessage(err, "Gagal memuat data honor.")))
      .finally(() => setRefreshing(false));
  };

  // Konfirmasi penerimaan honor: verifikasi dari tentor atas transfer yang dicatat admin
  const sendReceipt = async (h, status, note = "") => {
    setSending(true);
    setError("");
    try {
      const res = await confirmHonorReceipt(h.payroll_id, { status, note });
      setNotice(res.data.message);
      setDispute({ id: null, note: "" });
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, "Konfirmasi gagal dikirim."));
    } finally {
      setSending(false);
    }
  };

  const openProof = async (h) => {
    try {
      const res = await getHonorTransferProof(h.payroll_id);
      window.open(URL.createObjectURL(res.data), "_blank", "noopener");
    } catch (err) {
      setError(getApiErrorMessage(err, "Bukti transfer tidak dapat dibuka."));
    }
  };

  // Slip honor PDF dibuat server (sama dengan versi Android)
  const downloadSlip = async (h) => {
    setDownloading(h.payroll_id);
    try {
      await downloadFile(`/tentor/honor/${h.payroll_id}/slip`, `Slip-Honor-${h.payroll_no}.pdf`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal mengunduh slip honor."));
    } finally {
      setDownloading(null);
    }
  };

  useEffect(() => { load(); }, []);

  if (error && !data) {
    return (
      <div className="page-card">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm font-semibold text-rose-700">{error}</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="page-card space-y-6 animate-pulse">
        <div className="h-14 w-48 rounded-xl bg-slate-100" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-28 rounded-2xl bg-slate-100" />)}
        </div>
        <div className="h-28 rounded-2xl bg-slate-100" />
        <div className="h-52 rounded-2xl bg-slate-100" />
      </div>
    );
  }

  return (
    <div className="page-card space-y-6 animate-in fade-in">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-gray-950 tracking-tight">Honor Saya</h1>
          <p className="text-sm text-gray-500 mt-0.5">Honor dihitung dari sesi yang Anda hadiri dan selesaikan sesuai aturan honor bimbel. Unduh slip PDF tiap periode.</p>
        </div>
        <RefreshButton onClick={load} loading={refreshing} className="self-start md:self-auto shrink-0" />
      </div>
      {error && <p className="text-sm font-semibold text-rose-600">{error}</p>}
      {notice && <p className="text-sm font-semibold text-emerald-700">{notice}</p>}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <PremiumStatCard title="Total Pendapatan" value={formatRupiah(data.totals.received)} desc={`Akumulasi dari ${data.totals.payroll_count} periode payroll`} icon={PiggyBank} colorClass="text-green-700" />
        <PremiumStatCard title={`Pendapatan ${data.totals.year}`} value={formatRupiah(data.totals.received_year)} desc="Sudah ditransfer tahun ini" icon={Banknote} colorClass="text-blue-700" />
        <PremiumStatCard title="Menunggu Transfer" value={formatRupiah(data.totals.awaiting)} desc="Payroll disetujui, belum ditransfer" icon={Hourglass} colorClass="text-amber-700" />
        <PremiumStatCard title="Total Sesi Dibayar" value={data.totals.sessions} desc="Sesi yang sudah masuk payroll" icon={CalendarCheck} colorClass="text-purple-700" />
      </div>

      <div className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-2xl p-5">
        <p className="text-xs font-bold uppercase opacity-80 flex items-center gap-1"><Wallet size={13}/> Estimasi Honor Belum Masuk Payroll</p>
        <p className="text-3xl font-black mt-1">{formatRupiah(data.estimate.total_amount)}</p>
        <p className="text-xs opacity-80 mt-1">{data.estimate.total_sessions} sesi selesai s/d {data.estimate.period_label}, akan dihitung pada payroll berikutnya.</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl">
        <div className="px-5 py-4 border-b border-gray-100 font-black text-gray-900">Riwayat Payroll</div>
        {data.history.length === 0 ? (
          <EmptyState title="Belum ada payroll" description="Riwayat honor Anda akan tampil di sini." />
        ) : (
          <div className="divide-y divide-gray-100">
            {data.history.map(h => (
              <div key={h.payroll_id}>
                <button onClick={() => setExpanded(expanded === h.payroll_id ? null : h.payroll_id)} className="w-full text-left p-4 flex flex-wrap items-center gap-3 hover:bg-slate-50">
                  {expanded === h.payroll_id ? <ChevronUp size={16} className="text-gray-400"/> : <ChevronDown size={16} className="text-gray-400"/>}
                  <div className="flex-1 min-w-[160px]">
                    <p className="font-bold text-gray-900">{h.period_label}</p>
                    <p className="text-xs text-gray-400">{h.payroll_no} • {h.total_sessions} sesi</p>
                  </div>
                  <p className="text-lg font-black text-gray-900">{formatRupiah(h.total_amount)}</p>
                  <span
                    role="button"
                    onClick={(e) => { e.stopPropagation(); downloadSlip(h); }}
                    className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-bold flex items-center gap-1"
                  >
                    <FileDown size={13} /> {downloading === h.payroll_id ? "Mengunduh..." : "Slip PDF"}
                  </span>
                  {h.transfer ? (
                    <span className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 ${h.transfer.receipt_status === "DISPUTED" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}><CheckCircle2 size={13}/> Ditransfer {h.transfer.transfer_date}{h.transfer.receipt_status ? "" : " • perlu konfirmasi"}</span>
                  ) : (
                    <span className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 ${PAYROLL_STATUS[h.payroll_status]?.className}`}><Hourglass size={13}/> {h.payroll_status === "APPROVED" ? "Menunggu transfer" : PAYROLL_STATUS[h.payroll_status]?.label}</span>
                  )}
                </button>
                {expanded === h.payroll_id && (
                  <div className="px-4 pb-4 space-y-2">
                    {h.transfer && (
                      <div className="p-3 rounded-xl border border-gray-200 bg-white space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                          <span>Rekening sumber: {h.transfer.source_account || "-"} • Ref: {h.transfer.reference_no || "-"}</span>
                          {h.transfer.has_proof && <button onClick={() => openProof(h)} className="flex items-center gap-1 font-bold text-indigo-700"><Paperclip size={12} /> Bukti transfer</button>}
                          {h.transfer.receipt_status && <span className={`px-2 py-0.5 rounded font-bold ${RECEIPT_STATUS[h.transfer.receipt_status]?.className}`}>{h.transfer.receipt_status === "RECEIVED" ? "Sudah Anda konfirmasi" : "Dilaporkan bermasalah"}</span>}
                        </div>
                        {h.transfer.receipt_note && <p className="text-xs text-gray-500">Keterangan Anda: {h.transfer.receipt_note}</p>}
                        {h.transfer.receipt_status !== "RECEIVED" && (
                          dispute.id === h.payroll_id ? (
                            <div className="space-y-2">
                              <textarea autoFocus rows={2} value={dispute.note} onChange={e => setDispute({ id: h.payroll_id, note: e.target.value })} placeholder="Jelaskan kendalanya, mis. belum masuk rekening atau nominal berbeda" className="w-full rounded-xl border px-3 py-2 text-sm" />
                              <div className="flex gap-2 justify-end">
                                <button onClick={() => setDispute({ id: null, note: "" })} className="px-3 py-1.5 text-xs text-gray-500">Batal</button>
                                <button disabled={sending || dispute.note.trim().length < 5} onClick={() => sendReceipt(h, "DISPUTED", dispute.note)} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold disabled:opacity-40">Kirim Laporan</button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              <p className="text-xs text-gray-600 w-full">Mohon konfirmasi apakah honor ini sudah masuk ke rekening Anda.</p>
                              <button disabled={sending} onClick={() => sendReceipt(h, "RECEIVED")} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 disabled:opacity-40"><CheckCircle2 size={13} /> Sudah Diterima</button>
                              <button disabled={sending} onClick={() => setDispute({ id: h.payroll_id, note: "" })} className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-1"><AlertTriangle size={13} /> Laporkan Masalah</button>
                            </div>
                          )
                        )}
                      </div>
                    )}
                    <table className="ui-table w-full text-xs bg-slate-50 rounded-xl overflow-hidden">
                      <thead><tr className="text-gray-400 uppercase"><th className="p-2 text-left">Tanggal</th><th className="p-2 text-left">Kelas & Mapel</th><th className="p-2 text-right">Menit</th><th className="p-2 text-right">Honor</th></tr></thead>
                      <tbody className="divide-y divide-white">
                        {h.sessions.map((s, i) => (
                          <tr key={i}><td className="p-2">{formatDateId(s.session_date)} {s.start_time}</td><td className="p-2">{s.class_name} • {s.subject_name}</td><td className="p-2 text-right">{s.teaching_minutes}</td><td className="p-2 text-right font-semibold">{formatRupiah(s.subtotal)}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
