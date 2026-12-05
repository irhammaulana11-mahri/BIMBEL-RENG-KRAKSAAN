import { useState, useEffect } from "react";
import { Clock, CalendarDays, RefreshCw, Save } from "lucide-react";
import ModalShell from "@/components/ui/ModalShell";
import Button from "@/components/ui/Button";
import { updateSchedulePattern } from "@/services/academic/scheduleService";
import { getApiErrorMessage } from "@/utils/apiError";
import { getTentors } from "@/services/admin/tentorService"; 
import { DAY_MAP } from "../../../constants/schedule.constants";
import DateField from "@/components/ui/DateField";
import TimeField from "@/components/ui/TimeField";
import { fromIsoDate } from "@/utils/date";
import { todayDate } from "@/utils/format";

export default function EditPatternModal({ open, schedule, onClose, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const [tentors, setTentors] = useState([]);
  const [conflictError, setConflictError] = useState(null);
  
  const [formData, setFormData] = useState({
    day_of_week: "", start_time: "", end_time: "", tentor_id: "",
    location_id: "", room_name: "", meeting_url: "",
    apply_method: "uncompleted", apply_date: ""
  });

  useEffect(() => {
    if (open && schedule) {
      setConflictError(null);
      setFormData({
        day_of_week: schedule.day_of_week, start_time: schedule.start_time, end_time: schedule.end_time,
        tentor_id: schedule.tentor_id, location_id: schedule.location_id || "", room_name: schedule.room_name || "",
        meeting_url: schedule.meeting_url || "", apply_method: "uncompleted", apply_date: ""
      });
      getTentors({ perPage: 100 }).then(res => setTentors(res.data?.data || res.data || []));
    }
  }, [open, schedule]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const res = await updateSchedulePattern(schedule.id, formData);
      onSuccess?.(res.data?.message);
      onClose();
    } catch (error) {
      setConflictError(getApiErrorMessage(error, "Gagal memperbarui pola."));
    } finally {
      setLoading(false);
    }
  };

  if (!open || !schedule) return null;

  return (
    <ModalShell
      open
      onClose={onClose}
      maxWidth="max-w-2xl"
      icon={RefreshCw}
      iconClass="bg-amber-50 text-amber-600"
      title="Ubah Pola Mingguan"
      description={`${schedule.subject_name} • ${schedule.class_name}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          <Button type="submit" form="form-pola" loading={loading}><Save size={16} /> Simpan Pola</Button>
        </>
      }
    >
      <form id="form-pola" onSubmit={handleSubmit} className="space-y-6">
          {/* 🟢 Tampilkan Kotak Peringatan Bentrok Jika Ada */}
          {conflictError && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 animate-in zoom-in-95">
              <div className="text-red-600 mt-0.5 shrink-0 font-bold">⚠️</div>
              <div>
                <h4 className="text-xs font-black text-red-800 uppercase">Pola belum tersimpan</h4>
                <p className="text-xs text-red-600 mt-1 leading-relaxed">{conflictError}</p>
              </div>
            </div>
          )}
          {/* BAGIAN 1: EDIT POLA JADWAL */}
          <div className="space-y-4">
            <h4 className="text-sm font-black text-gray-800 border-b pb-2 flex items-center gap-2"><Clock size={16}/> Pengaturan Pola Rutin</h4>
            
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Hari</label>
                <select value={formData.day_of_week} onChange={(e) => setFormData({...formData, day_of_week: e.target.value})} className="w-full border border-gray-300 rounded-xl p-2.5 text-sm outline-none">
                  <option value="">-- Pilih Hari --</option>
                  {Object.entries(DAY_MAP).map(([key, value]) => (
                    <option key={key} value={key}>
                      {value}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Mulai</label>
                <TimeField value={formData.start_time} onChange={(v) => setFormData({...formData, start_time: v})} className="w-full border border-gray-300 rounded-xl p-2.5 text-sm outline-none"/>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Selesai</label>
                <TimeField value={formData.end_time} onChange={(v) => setFormData({...formData, end_time: v})} className="w-full border border-gray-300 rounded-xl p-2.5 text-sm outline-none"/>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Tentor Pengampu</label>
                <select 
                  value={formData.tentor_id} 
                  onChange={(e) => setFormData({...formData, tentor_id: e.target.value})} 
                  className="w-full border border-gray-300 rounded-xl p-2.5 text-sm outline-none"
                >
                  <option value={schedule.tentor_id || ""}>
                    {schedule.tentor_name || "Pilih Tentor"} (Saat Ini)
                  </option>
                  {tentors.map(t => (
                    t.id !== schedule.tentor_id && (
                      <option key={t.id} value={t.id}>
                        {t.user?.name || t.name || t.full_name || "Tentor Tanpa Nama"}
                      </option>
                    )
                  ))}
                </select>
              </div>
              {schedule.class_type === "ONLINE" ? (
                <div><label className="block text-xs font-bold text-gray-700 mb-1">Meeting URL</label><input type="url" value={formData.meeting_url} onChange={(e) => setFormData({...formData, meeting_url: e.target.value})} className="w-full border border-gray-300 rounded-xl p-2.5 text-sm outline-none"/></div>
              ) : (
                <div><label className="block text-xs font-bold text-gray-700 mb-1">Ruangan</label><input type="text" value={formData.room_name} onChange={(e) => setFormData({...formData, room_name: e.target.value})} className="w-full border border-gray-300 rounded-xl p-2.5 text-sm outline-none"/></div>
              )}
            </div>
            
          </div>

          {/* BAGIAN 2: LOGIKA PENERAPAN (SYNC TO SESSION) */}
          <div className="space-y-4">
            <h4 className="text-sm font-black text-gray-800 border-b pb-2 flex items-center gap-2"><CalendarDays size={16}/> Bagaimana perubahan ini diterapkan?</h4>
            <div className="space-y-3 bg-amber-50/50 p-4 rounded-xl border border-amber-100">
              
              <label className="flex items-start gap-3 cursor-pointer">
                <input type="radio" name="apply" value="none" checked={formData.apply_method === "none"} onChange={(e) => setFormData({...formData, apply_method: e.target.value})} className="mt-1 accent-amber-600"/>
                <div>
                  <p className="text-xs font-bold text-gray-900">Hanya pola (untuk pertemuan yang ditambahkan nanti)</p>
                  <p className="text-[11px] text-gray-500">Sesi yang sudah ada tidak berubah.</p>
                </div>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input type="radio" name="apply" value="uncompleted" checked={formData.apply_method === "uncompleted"} onChange={(e) => setFormData({...formData, apply_method: e.target.value})} className="mt-1 accent-amber-600"/>
                <div>
                  <p className="text-xs font-bold text-gray-900">Terapkan ke semua sesi terjadwal mulai hari ini</p>
                  <p className="text-[11px] text-gray-500">Sesi selesai, batal, atau sudah dipindah tidak ikut berubah.</p>
                </div>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input type="radio" name="apply" value="date" checked={formData.apply_method === "date"} onChange={(e) => setFormData({...formData, apply_method: e.target.value})} className="mt-1 accent-amber-600"/>
                <div className="w-full">
                  <p className="text-xs font-bold text-gray-900">Terapkan mulai tanggal tertentu</p>
                  {formData.apply_method === "date" && (
                    <div className="mt-2 w-40"><DateField required minDate={fromIsoDate(todayDate())} value={formData.apply_date} onChange={(v) => setFormData({...formData, apply_date: v})} className="border border-gray-300 rounded-lg p-2 text-xs outline-none"/></div>
                  )}
                </div>
              </label>

            </div>
          </div>
      </form>
    </ModalShell>
  );
}
