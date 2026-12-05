import { Info } from "lucide-react";
import DateField from "@/components/ui/DateField";
import { fromIsoDate } from "@/utils/date";
import { todayDate } from "@/utils/format";
import { formatDay } from "@/utils/schedule";
import { FIELD, LABEL } from "./fieldStyles";

const Required = () => <span className="text-rose-500">*</span>;

export default function StepLocation({ formData, setFormData, locationList = [] }) {
  const classType = formData.class_type || "REGULER";
  const set = (patch) => setFormData({ ...formData, ...patch });

  return (
    <div className="space-y-4 animate-in slide-in-from-right-4">
      <div>
        <span className={LABEL}>Tanggal mulai belajar <Required /></span>
        <div className="sm:max-w-xs">
          <DateField title="Tanggal mulai belajar" minDate={fromIsoDate(todayDate())} value={formData.start_date} onChange={(v) => set({ start_date: v })} className={FIELD} />
        </div>
        <p className="mt-1.5 text-xs text-gray-500">
          {formData.start_date ? `${formatDay(formData.start_date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}. ` : ""}
          Sesi pertama jatuh pada hari pola pada atau setelah tanggal ini, lalu berulang tiap minggu.
        </p>
      </div>

      {classType === "REGULER" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label>
            <span className={LABEL}>Cabang <Required /></span>
            <select value={formData.location_id} onChange={(e) => set({ location_id: e.target.value })} className={FIELD}>
              <option value="">-- Pilih cabang --</option>
              {locationList.map((loc) => <option key={loc.id} value={loc.id}>{loc.location_name}</option>)}
            </select>
          </label>
          <label>
            <span className={LABEL}>Ruangan</span>
            <input type="text" placeholder="Misal: A-01" value={formData.room_name} onChange={(e) => set({ room_name: e.target.value })} className={FIELD} />
          </label>
        </div>
      )}

      {classType === "ONLINE" && (
        <label className="block">
          <span className={LABEL}>Tautan pertemuan (Zoom / Google Meet)</span>
          <input type="url" placeholder="https://..." value={formData.meeting_url} onChange={(e) => set({ meeting_url: e.target.value })} className={FIELD} />
          <span className="mt-1.5 block text-xs text-gray-500">Tautan tampil di portal siswa dan tentor.</span>
        </label>
      )}

      {classType === "PRIVATE" && (
        <p className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
          <Info size={16} className="shrink-0 mt-0.5" />
          Kelas Private memakai alamat dan titik lokasi di profil siswa atau orang tua; tidak ada ruangan yang perlu diisi.
        </p>
      )}
    </div>
  );
}
