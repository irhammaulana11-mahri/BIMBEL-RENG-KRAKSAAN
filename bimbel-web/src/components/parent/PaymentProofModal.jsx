import { useEffect, useState } from "react";
import { Upload, X, Wallet } from "lucide-react";
import ModalIcon from "@/components/ui/ModalIcon";
import DateField from "@/components/ui/DateField";
import { submitParentPayment } from "@/services/finance/financeService";
import { getApiErrorMessage } from "@/utils/apiError";
import { formatRupiah, todayDate } from "@/utils/format";
import { fromIsoDate } from "@/utils/date";
import TransferAccountBox from "./TransferAccountBox";

const MAX_PROOF_SIZE = 5 * 1024 * 1024;

/** Kirim bukti transfer untuk satu tagihan. */
export default function PaymentProofModal({ account, invoice, onClose, onDone }) {
  const [form, setForm] = useState({ amount: "", payment_date: todayDate(), payment_channel: "", reference_no: "", note: "" });
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!invoice) return;
    setForm({ amount: invoice.remaining_amount, payment_date: todayDate(), payment_channel: "", reference_no: "", note: "" });
    setFile(null);
    setError("");
  }, [invoice]);

  if (!invoice) return null;

  const handleFile = (e) => {
    const selected = e.target.files[0];
    setError("");
    if (selected && selected.size > MAX_PROOF_SIZE) {
      setFile(null);
      setError("Ukuran bukti transfer maksimal 5 MB.");
      return;
    }
    setFile(selected || null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) return setError("Unggah foto / PDF bukti transfer.");
    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => data.append(key, value ?? ""));
    data.append("proof", file);

    setSaving(true);
    setError("");
    try {
      const res = await submitParentPayment(invoice.id, data);
      onDone(res.data.message);
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal mengirim bukti pembayaran."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
        <button onClick={onClose} className="absolute right-6 top-6 text-gray-400 hover:text-gray-600"><X className="w-6 h-6" /></button>
        <div className="mb-5 flex items-start gap-3 pr-8">
          <ModalIcon icon={Wallet} tone="emerald" />
          <div>
            <h2 className="text-xl font-bold text-gray-900">Konfirmasi Pembayaran</h2>
            <p className="text-sm text-gray-500">{invoice.invoice_no} • sisa {formatRupiah(invoice.remaining_amount)}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <TransferAccountBox account={account} />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Nominal Transfer</label>
              <input type="number" min={1} max={invoice.remaining_amount} required value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Tanggal Transfer</label>
              <DateField required maxDate={fromIsoDate(todayDate())} value={form.payment_date} onChange={(v) => setForm({ ...form, payment_date: v })} className="w-full rounded-xl border px-3 py-2 text-sm" />
            </div>
          </div>
          <input required placeholder="Bank / e-wallet pengirim (mis. BCA, DANA)" value={form.payment_channel} onChange={e => setForm({ ...form, payment_channel: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-sm" />
          <input placeholder="No. referensi (opsional)" value={form.reference_no} onChange={e => setForm({ ...form, reference_no: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-sm" />
          <label className="block border-2 border-dashed border-gray-200 rounded-xl p-4 text-center cursor-pointer hover:border-blue-300">
            <Upload className="w-5 h-5 mx-auto text-gray-400" />
            <span className="block text-sm font-semibold text-gray-700 mt-1">{file ? file.name : "Pilih foto / PDF bukti transfer"}</span>
            <span className="block text-[11px] text-gray-400">JPG, PNG, WEBP, atau PDF • maks 5 MB</span>
            <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={handleFile} className="hidden" />
          </label>
          <textarea rows={2} placeholder="Catatan untuk Admin (opsional)" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-sm" />

          {error && <p className="text-sm font-medium text-red-600">{error}</p>}

          <button type="submit" disabled={saving} className="w-full px-6 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 disabled:opacity-50">
            {saving ? "Mengirim..." : "Kirim Bukti Pembayaran"}
          </button>
        </form>
      </div>
    </div>
  );
}
