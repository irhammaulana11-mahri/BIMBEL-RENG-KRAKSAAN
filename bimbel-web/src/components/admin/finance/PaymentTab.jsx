import { useEffect, useState } from "react";
import { Search, Paperclip } from "lucide-react";
import VerificationModal from "./VerificationModal";
import { getPayments, paymentBadge } from "@/services/finance/financeService";
import ReversalPanel from "./ReversalPanel";
import { getApiErrorMessage } from "@/utils/apiError";
import { formatRupiah, formatDateId, formatPeriod } from "@/utils/format";
import { nextInQueue } from "@/utils/billing";
import TablePagination from "@/components/ui/table/TablePagination";
import TableEmpty from "@/components/ui/table/TableEmpty";
import TableLoading from "@/components/ui/table/TableLoading";

export default function PaymentTab({ period, onNotify, onPendingChange, queueSignal }) {
  const [payments, setPayments] = useState([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1 });
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("PENDING");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [selected, setSelected] = useState(null);

  const fetchPayments = async () => {
    if (status === "REVERSAL") return;
    try {
      // Antrian verifikasi tidak dibatasi periode
      const res = await getPayments({ status, keyword, period: status === "PENDING" ? "" : period, page, per_page: perPage });
      setPayments(res.data.data || []);
      setMeta(res.data.meta || { current_page: 1, last_page: 1 });
      onPendingChange?.(res.data.summary?.pending ?? 0);
    } catch (err) {
      onNotify(getApiErrorMessage(err, "Gagal memuat pembayaran."), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(fetchPayments, 300);
    return () => clearTimeout(timer);
  }, [status, keyword, period, page, perPage]);

  // Kartu "Perlu diverifikasi" selalu membuka antrian
  useEffect(() => {
    if (!queueSignal) return;
    setStatus("PENDING");
    setKeyword("");
    setPage(1);
  }, [queueSignal]);

  const next = selected?.status === "PENDING" ? nextInQueue(payments, selected.id) : null;
  const methodLabel = (p) => (p.payment_method === "CASH" ? "Tunai (dicatat Admin)" : `Transfer ${p.payment_channel || ""}`);
  const rowAction = (p) => (
    <button onClick={() => setSelected(p)} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${p.status === "PENDING" ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}>
      {p.status === "PENDING" ? "Verifikasi" : "Detail"}
    </button>
  );
  const rowStatus = (p) => (
    <>
      <span className={`px-2 py-1 rounded-lg text-xs font-bold ${paymentBadge(p)?.className}`}>{paymentBadge(p)?.label}</span>
      {p.reversal?.status === "PENDING" && <p className="mt-1 text-[10px] font-bold text-amber-700">Reversal diajukan</p>}
    </>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex bg-gray-100 p-1 rounded-xl">
          {[["PENDING", "Menunggu Verifikasi"], ["CONFIRMED", "Diterima"], ["REJECTED", "Ditolak"], ["", "Semua"], ["REVERSAL", "Reversal"]].map(([value, label]) => (
            <button key={label} onClick={() => { setStatus(value); setPage(1); }} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${status === value ? "bg-white text-blue-600 shadow-xs" : "text-gray-500"}`}>{label}</button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={keyword} onChange={e => { setKeyword(e.target.value); setPage(1); }} placeholder="No. bayar / referensi / siswa..." className="w-full rounded-xl border pl-9 pr-3 py-2 text-sm" />
        </div>
        {status !== "PENDING" && status !== "REVERSAL" && <span className="text-xs text-gray-400">Periode tanggal bayar: {formatPeriod(period)}</span>}
      </div>

      {status === "REVERSAL" ? <ReversalPanel onNotify={onNotify} onChanged={fetchPayments} /> : (<>

      {/* Ponsel: kartu, agar tombol Verifikasi tidak tersembunyi di luar layar */}
      <ul className="md:hidden space-y-3">
        {!loading && payments.map(p => (
          <li key={p.id} className="border border-gray-200 rounded-2xl p-4 space-y-2">
            <div className="flex justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold text-gray-900">{p.student_name}</p>
                <p className="text-xs text-gray-500">{formatDateId(p.payment_date)} • {methodLabel(p)}</p>
                <p className="text-xs text-gray-500">{p.invoices?.map(i => i.invoice_no).join(", ")}</p>
              </div>
              <p className="font-black text-gray-900 shrink-0">{formatRupiah(p.total_amount)}</p>
            </div>
            <div className="flex items-end justify-between gap-3">
              <div>{rowStatus(p)}</div>
              {rowAction(p)}
            </div>
          </li>
        ))}
        {(loading || payments.length === 0) && (
          <li className="border border-gray-200 rounded-2xl p-6 text-center text-sm text-gray-500">
            {loading ? "Memuat pembayaran..." : status === "PENDING" ? "Tidak ada bukti pembayaran yang menunggu verifikasi." : "Belum ada data pembayaran pada periode ini."}
          </li>
        )}
      </ul>

      <div className="hidden md:block overflow-x-auto border border-gray-200 rounded-2xl">
        <table className="ui-table w-full text-left text-sm min-w-[760px]">
          <thead className="bg-gray-50/50 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">
            <tr><th className="p-4">Pembayaran</th><th className="p-4">Siswa</th><th className="p-4">Metode</th><th className="p-4 text-right">Nominal</th><th className="p-4 text-center">Status</th><th className="p-4 text-right">Aksi</th></tr>
          </thead>
          {loading ? (
            <TableLoading colSpan={6} message="Memuat pembayaran..." />
          ) : payments.length === 0 ? (
            <TableEmpty
              colSpan={6}
              title={status === "PENDING" ? "Tidak ada pembayaran menunggu" : "Belum ada pembayaran"}
              description={status === "PENDING" ? "Tidak ada bukti pembayaran yang menunggu verifikasi." : "Belum ada data pembayaran pada periode ini."}
            />
          ) : (
            <tbody className="divide-y divide-gray-50">
            {payments.map(p => (
              <tr key={p.id} className="hover:bg-gray-50/50">
                <td className="p-4">
                  <p className="font-bold text-gray-900">{p.payment_no}</p>
                  <p className="text-xs text-gray-400">{formatDateId(p.payment_date)} • {p.invoices?.map(i => i.invoice_no).join(", ")}</p>
                </td>
                <td className="p-4 font-semibold text-gray-800">{p.student_name}</td>
                <td className="p-4 text-xs text-gray-600">
                  {methodLabel(p)}
                  {p.has_proof && <Paperclip className="inline w-3.5 h-3.5 ml-1 text-gray-400" />}
                </td>
                <td className="p-4 text-right font-bold">{formatRupiah(p.total_amount)}</td>
                <td className="p-4 text-center">{rowStatus(p)}</td>
                <td className="p-4 text-right">{rowAction(p)}</td>
              </tr>
            ))}
            </tbody>
          )}
        </table>
      </div>

      <TablePagination
        pagination={{ page: meta.current_page || 1, lastPage: meta.last_page || 1, perPage, total: meta.total || 0, from: meta.from || 0, to: meta.to || 0 }}
        onPageChange={(target, newPerPage) => { if (newPerPage) setPerPage(newPerPage); setPage(target); }}
        label="data"
      />
      </>)}

      <VerificationModal
        key={selected?.id ?? "tutup"}
        hasNext={!!next}
        open={!!selected}
        payment={selected}
        onClose={() => setSelected(null)}
        onDone={(message) => { setSelected(next); onNotify(message); fetchPayments(); }}
      />
    </div>
  );
}
