import { useEffect, useState } from "react";
import { MapPinned, TriangleAlert } from "lucide-react";
import LocationPicker from "../ui/LocationPicker";
import ModalShell from "../ui/ModalShell";
import { getApiErrorMessage } from "@/utils/apiError";
import { formatSessionDate } from "@/services/parent/parentService";

const EMPTY = { location_name: "", address: "", latitude: "", longitude: "", reason: "" };
const FIELD = "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-gray-900 outline-none focus:border-blue-500";
const LABEL = "mb-1.5 block text-xs font-bold text-gray-700";

/**
 * Form pengajuan lokasi les sementara untuk satu sesi (tentor & orang tua).
 * onSubmit(data) melempar error agar pesan validasi tampil di modal.
 */
export default function LocationChangeModal({ open, session, onClose, onSubmit }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) { setForm(EMPTY); setError(""); }
  }, [open]);

  if (!open || !session) return null;

  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  // Portal orang tua mengirim students_count, ruang kerja tentor total_students
  const students = session.students_count ?? session.total_students ?? 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSubmit(form);
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal mengirim pengajuan."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open
      onClose={onClose}
      icon={MapPinned}
      maxWidth="max-w-xl"
      title="Ajukan Lokasi Les Sementara"
      description={`${session.subject_name} · ${session.class_name} · ${formatSessionDate(session.session_date, { weekday: "short", day: "numeric", month: "short" })} ${session.start_time}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs text-gray-500 bg-slate-50 border border-gray-100 rounded-xl p-3">
          Berlaku hanya untuk sesi ini setelah disetujui Admin. Tentor wajib absen di titik ini (toleransi 100 m). Bila sesi dipindah ke tanggal lain, ajukan lagi.
        </p>
        {students > 1 && (
          <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-800">
            <TriangleAlert size={15} className="shrink-0" /> Kelas ini berisi {students} siswa. Semua akan les di tempat yang Anda ajukan.
          </p>
        )}
        <label className="block">
          <span className={LABEL}>Nama tempat</span>
          <input required value={form.location_name} onChange={(e) => set({ location_name: e.target.value })} className={FIELD} placeholder="Contoh: Rumah nenek" />
        </label>
        <label className="block">
          <span className={LABEL}>Alamat</span>
          <textarea required rows={2} value={form.address} onChange={(e) => set({ address: e.target.value })} className={`${FIELD} resize-none`} placeholder="Jl. ..., Desa, Kecamatan" />
        </label>
        <LocationPicker
          radius={100}
          height={220}
          value={{ latitude: form.latitude, longitude: form.longitude }}
          onChange={({ latitude, longitude }) => set({ latitude, longitude })}
        />
        <label className="block">
          <span className={LABEL}>Alasan</span>
          <textarea required rows={2} value={form.reason} onChange={(e) => set({ reason: e.target.value })} className={`${FIELD} resize-none`} placeholder="Contoh: siswa sedang menginap di rumah nenek" />
        </label>

        {error && <p className="text-xs font-semibold text-rose-600" role="alert">{error}</p>}

        <div className="flex gap-3">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-gray-200 text-gray-700 hover:bg-gray-50 rounded-xl text-sm font-bold cursor-pointer">Batal</button>
          <button type="submit" disabled={saving} className="flex-1 py-2.5 bg-blue-600 enabled:hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-sm font-bold enabled:cursor-pointer">
            {saving ? "Mengirim..." : "Kirim Pengajuan"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
