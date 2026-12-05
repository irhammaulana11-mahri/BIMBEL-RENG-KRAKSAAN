import { useState } from "react";
import { RotateCcw } from "lucide-react";
import ModalShell from "@/components/ui/ModalShell";
import { resetExamResult, getApiErrorMessage } from "@/services/exam/examService";

/** Konfirmasi ulang percobaan: hasil lama dihapus, alasan wajib dan dicatat. */
export default function ResetAttemptModal({ result, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const close = () => {
    if (saving) return;
    setReason("");
    setError("");
    onClose();
  };

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await resetExamResult(result.id, reason.trim());
      setReason("");
      onDone(res.data.message);
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal mengulang percobaan."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={!!result}
      onClose={close}
      title="Ulangi percobaan ujian?"
      description={result?.student_name}
      icon={RotateCcw}
      iconClass="bg-rose-50 text-rose-600"
      footer={
        <>
          <button type="button" onClick={close} disabled={saving} className="px-4 py-2 text-sm font-bold text-gray-600 cursor-pointer">Batal</button>
          <button type="button" onClick={submit} disabled={saving || !reason.trim()} className="px-5 py-2 rounded-xl text-sm font-bold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50 cursor-pointer">
            {saving ? "Memproses..." : "Hapus & Ulangi"}
          </button>
        </>
      }
    >
      <p className="text-sm text-gray-600">
        Jawaban dan nilai siswa pada percobaan ini dihapus permanen, lalu siswa mulai dari awal selama ujiannya masih dibuka.
        Bila ujian sudah ditutup, siswa mungkin sudah melihat kunci jawabannya.
      </p>
      <label className="block mt-4 text-xs font-bold text-gray-500">
        Alasan (wajib, dicatat di log)
        <textarea rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Contoh: HP siswa mati saat mengerjakan"
          className="mt-1 w-full rounded-xl border border-gray-200 p-2 text-sm font-medium text-gray-800 outline-none focus:border-blue-500" />
      </label>
      {error && <p className="mt-2 text-sm font-semibold text-rose-600">{error}</p>}
    </ModalShell>
  );
}
