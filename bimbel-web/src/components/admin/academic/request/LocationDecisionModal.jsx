import { useState } from "react";
import { ExternalLink, MapPinned, TriangleAlert } from "lucide-react";
import ModalShell from "@/components/ui/ModalShell";
import { CompareMap } from "@/components/ui/LocationPicker";
import { approveLocationRequest, rejectLocationRequest, revokeLocationRequest } from "@/services/academic/requestService";
import { formatSessionDate } from "@/services/parent/parentService";
import { getApiErrorMessage } from "@/utils/apiError";
import { mapsLink } from "@/utils/geo";
import { distanceLabel } from "@/utils/requests";

const MODES = {
  approve: { title: "Setujui Lokasi Sementara", button: "Setujui", send: approveLocationRequest, note: "Catatan untuk pengaju (opsional)", tone: "bg-emerald-600 enabled:hover:bg-emerald-700", icon: "bg-emerald-50 text-emerald-600" },
  reject: { title: "Tolak Pengajuan", button: "Tolak Pengajuan", send: rejectLocationRequest, note: "Alasan penolakan", tone: "bg-rose-600 enabled:hover:bg-rose-700", icon: "bg-rose-50 text-rose-600" },
  revoke: { title: "Cabut Lokasi Sementara", button: "Cabut Lokasi", send: revokeLocationRequest, note: "Alasan pencabutan", tone: "bg-orange-600 enabled:hover:bg-orange-700", icon: "bg-orange-50 text-orange-600" },
};

/** Setujui, tolak, atau cabut satu pengajuan lokasi. Dipasang ulang per pengajuan (key). */
export default function LocationDecisionModal({ decision, onClose, onDone }) {
  const { item, mode } = decision;
  const config = MODES[mode];
  const required = mode !== "approve";
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const students = item.session?.students_count ?? 0;
  const distance = distanceLabel(item.distance_meter);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await config.send(item.id, note);
      onDone(res.data.message);
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal memproses pengajuan."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open
      onClose={onClose}
      icon={MapPinned}
      iconClass={config.icon}
      title={config.title}
      description={`${item.session?.subject_name} · ${item.session?.class_name} · ${formatSessionDate(item.session?.session_date, { weekday: "short", day: "numeric", month: "short" })} ${item.session?.start_time}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="text-sm">
          <p className="font-bold text-gray-900">{item.location_name}</p>
          <p className="text-xs text-gray-500">{item.address}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {distance && <span className="font-bold text-gray-700">{distance}</span>}
            <a href={mapsLink(item.latitude, item.longitude)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-blue-600 hover:underline">Buka di Google Maps <ExternalLink size={11} /></a>
          </p>
        </div>

        {mode === "approve" && (
          <>
            <CompareMap from={{ latitude: item.session?.current_latitude, longitude: item.session?.current_longitude }} to={item} />
            <p className="text-xs text-gray-500">Tentor wajib absen GPS di titik usulan (toleransi 100 m), hanya untuk sesi ini.</p>
          </>
        )}
        {mode === "revoke" && <p className="text-xs text-gray-500">Sesi kembali ke lokasi semula. Pengaju, tentor, siswa, dan orang tua diberi tahu.</p>}
        {mode !== "reject" && students > 1 && (
          <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-800">
            <TriangleAlert size={15} className="shrink-0" /> Berlaku untuk seluruh {students} siswa kelas, bukan hanya anak pengaju.
          </p>
        )}

        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-gray-700">{config.note}</span>
          <textarea required={required} minLength={required ? 3 : undefined} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="w-full min-h-[70px] rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500" />
        </label>
        {error && <p className="text-sm font-medium text-red-600" role="alert">{error}</p>}
        <button type="submit" disabled={saving} className={`w-full py-2.5 text-white font-bold text-sm rounded-xl enabled:cursor-pointer disabled:opacity-50 ${config.tone}`}>
          {saving ? "Memproses..." : config.button}
        </button>
      </form>
    </ModalShell>
  );
}
