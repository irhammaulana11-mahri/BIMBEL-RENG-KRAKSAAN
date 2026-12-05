import { useState, useEffect } from "react";
import { CalendarClock, AlertTriangle, ChevronRight, ChevronLeft, Check, CalendarDays, Clock, User, MapPin, Save } from "lucide-react";
import ModalShell from "@/components/ui/ModalShell";
import Button from "@/components/ui/Button";
import Stepper from "@/components/ui/Stepper";
import { formatDay } from "@/utils/schedule";
import { getApiErrorMessage } from "@/utils/apiError";

// 🟢 Import fungsi dari Service Frontend (Tidak ada API Hardcode)
import { validateRescheduleSession, rescheduleSession } from "@/services/academic/scheduleService";
import { getTentors } from "@/services/admin/tentorService"; // Sesuaikan path ini
import DateField from "@/components/ui/DateField";
import TimeField from "@/components/ui/TimeField";
import { fromIsoDate } from "@/utils/date";
import { todayDate } from "@/utils/format";

export default function RescheduleModal({ open, session, onClose, onSuccess }) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  
  // Master data state
  const [tentors, setTentors] = useState([]);
  const [conflictError, setConflictError] = useState(null);

  // Form state untuk jadwal baru
  const [formData, setFormData] = useState({
    session_date: "",
    start_time: "",
    end_time: "",
    tentor_id: "",
    room_name: "",
    meeting_url: "",
    reason: "",
    note: ""
  });

  useEffect(() => {
    if (open && session) {
      setStep(1);
      setConflictError(null);
      
      // 🟢 PENCEGAHAN ERROR "tentor_id required":
      // Ambil ID dari root (session.tentor_id) atau relasi (session.tentor.id)
      const safeTentorId = session.tentor_id || session.tentor?.id || "";

      setFormData({
        // Sesi yang sudah lewat harus dipilihkan tanggal baru
        session_date: session.session_date >= todayDate() ? session.session_date : "",
        start_time: session.start_time?.substring(0, 5) || "",
        end_time: session.end_time?.substring(0, 5) || "",
        tentor_id: safeTentorId,
        room_name: session.room_name || "",
        meeting_url: session.meeting_url || "",
        reason: "",
        note: ""
      });
      fetchMasterData();
    }
  }, [open, session]);

  const fetchMasterData = async () => {
    try {
      const res = await getTentors({ perPage: 100 });
      setTentors(res.data?.data || res.data || []);
    } catch (error) {
      setConflictError(getApiErrorMessage(error, "Gagal memuat daftar tentor."));
    }
  };

  const handleNext = async () => {
    if (step === 1) {
      if (!formData.reason) {
        setConflictError("Pilih alasan pindah jadwal terlebih dahulu.");
        return;
      }
      setConflictError(null);
      setStep(2);
    } 
    else if (step === 2) {
      // 🟢 Pastikan tentor_id tidak kosong sebelum tembak API
      const finalTentorId = formData.tentor_id || session.tentor_id;
      if (!finalTentorId) {
          setConflictError("Pilih tentor pengampu.");
          return;
      }
      // 🟢 LOGIKA VALIDASI SEKARANG DITANGANI BACKEND (Seperti Schedule Wizard)
      try {
        setLoading(true);
        setConflictError(null);
        
        // Buat payload khusus untuk validasi
        const payload = {
           schedule_session_id: session.id,
           session_date: formData.session_date,
           start_time: formData.start_time,
           end_time: formData.end_time,
           tentor_id: formData.tentor_id || session.tentor_id // Jaga-jaga agar tidak kosong
        };
        
        // Panggil endpoint validasi dari Service
        await validateRescheduleSession(payload);
        
        // Jika lolos (tidak ada exception 422 dari backend)
        setConflictError(null);
        setStep(3); // Lanjut ke step konfirmasi
      } catch (error) {
        // Tangkap pesan error bentrok dari response backend
        setConflictError(getApiErrorMessage(error, "Gagal memeriksa jadwal baru."));
      } finally {
        setLoading(false);
      }
    }
  };

  const handlePrev = () => {
    setStep((s) => Math.max(1, s - 1));
    setConflictError(null);
  };

  const handleSubmit = async () => {
    try {
      setLoading(true);
      // 🟢 Panggil endpoint eksekusi update session dari Service
      await rescheduleSession(session.id, formData);
      
      onSuccess?.("Sesi berhasil dipindah.");
      onClose();
    } catch (error) {
      setConflictError(getApiErrorMessage(error, "Gagal memindah sesi."));
    } finally {
      setLoading(false);
    }
  };

  if (!open || !session) return null;

  const formatDateDisplay = (date) => formatDay(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  // Mencari nama tentor baru berdasarkan pilihan
  const getSelectedTentorName = () => {
    const selected = tentors.find(t => t.id === formData.tentor_id);
    return selected ? (selected.user?.name || selected.name || selected.full_name) : session.tentor_name;
  };

  const REASONS = [
    "Tentor berhalangan",
    "Permintaan siswa/kelas",
    "Ruangan tidak tersedia",
    "Bentrok jadwal",
    "Perubahan operasional",
    "Lainnya"
  ];

  const STEPS = ["Jadwal Saat Ini", "Jadwal Baru", "Konfirmasi"];

  return (
    <ModalShell
      open
      onClose={onClose}
      maxWidth="max-w-2xl"
      icon={CalendarClock}
      iconClass="bg-amber-50 text-amber-600"
      title="Pindah Jadwal Sesi"
      description="Pola mingguan kelas tidak ikut berubah."
      footer={
        <>
          <Button variant="secondary" className="mr-auto" disabled={step === 1} onClick={handlePrev}>
            <ChevronLeft size={16} /> Kembali
          </Button>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          {step < STEPS.length ? (
            <Button loading={loading} onClick={handleNext}>Lanjut <ChevronRight size={16} /></Button>
          ) : (
            <Button loading={loading} onClick={handleSubmit}><Save size={16} /> Pindahkan Sesi</Button>
          )}
        </>
      }
    >
      <Stepper steps={STEPS} current={step} onSelect={(number) => { setConflictError(null); setStep(number); }} />

          {/* Tampil di langkah mana pun galatnya terjadi */}
          {conflictError && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3" role="alert">
              <AlertTriangle size={18} className="text-red-600 mt-0.5 shrink-0" />
              <p className="text-xs font-semibold text-red-700 leading-relaxed">{conflictError}</p>
            </div>
          )}

          {/* STEP 1: CURRENT INFO & REASON */}
          {step === 1 && (
            <div className="space-y-6 animate-in slide-in-from-right-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Jadwal Saat Ini</h4>
                <div className="mb-4">
                  <h3 className="text-lg font-black text-gray-900">{session.subject_name}</h3>
                  <p className="text-sm font-bold text-blue-600">{session.class_name}</p>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-start gap-2.5">
                    <CalendarDays size={16} className="text-slate-400 mt-0.5" />
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Tanggal</p>
                      <p className="text-sm font-semibold text-slate-700">{formatDateDisplay(session.session_date)}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Clock size={16} className="text-slate-400 mt-0.5" />
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Waktu</p>
                      <p className="text-sm font-semibold text-slate-700">{session.start_time} - {session.end_time}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <User size={16} className="text-slate-400 mt-0.5" />
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Tentor</p>
                      <p className="text-sm font-semibold text-slate-700">{session.tentor_name}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <MapPin size={16} className="text-slate-400 mt-0.5" />
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Lokasi</p>
                      <p className="text-sm font-semibold text-slate-700">{session.place_label}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-2">Alasan pindah <span className="text-red-500">*</span></label>
                <select 
                  value={formData.reason}
                  onChange={(e) => setFormData({...formData, reason: e.target.value})}
                  className="w-full border border-gray-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                >
                  <option value="">-- Pilih Alasan --</option>
                  {REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-2">Catatan Tambahan (Opsional)</label>
                <textarea 
                  value={formData.note}
                  onChange={(e) => setFormData({...formData, note: e.target.value})}
                  className="w-full border border-gray-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none min-h-[80px]"
                  placeholder="Penjelasan detail jika diperlukan..."
                />
              </div>
            </div>
          )}

          {/* STEP 2: NEW SCHEDULE */}
          {step === 2 && (
            <div className="space-y-5 animate-in slide-in-from-right-4">
              
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-2">Tanggal Baru</label>
                <DateField 
                  minDate={fromIsoDate(todayDate())} value={formData.session_date}
                  onChange={(v) => setFormData({...formData, session_date: v})}
                  className="w-full border border-gray-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-2">Jam Mulai</label>
                  <TimeField 
                    value={formData.start_time}
                    onChange={(v) => setFormData({...formData, start_time: v})}
                    className="w-full border border-gray-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none font-bold font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-2">Jam Selesai</label>
                  <TimeField 
                    value={formData.end_time}
                    onChange={(v) => setFormData({...formData, end_time: v})}
                    className="w-full border border-gray-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none font-bold font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-2">Tentor (Opsional: Ubah jika digantikan)</label>
                <select 
                  value={formData.tentor_id}
                  onChange={(e) => setFormData({...formData, tentor_id: e.target.value})}
                  className="w-full border border-gray-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                >
                  {/* Pilihan Default (Tentor Saat Ini) */}
                  <option value={session.tentor_id || ""}>
                    {session.tentor_name || "...Pilih Tentor..."} (Saat Ini)
                  </option>
                  {/* Map dari state tentors (Menangani kemungkinan format JSON dari backend) */}
                  {tentors.map(t => (
                    t.id !== session.tentor_id && (
                      <option key={t.id} value={t.id}>
                        {t.user?.name || t.name || t.full_name || "Tentor Tanpa Nama"}
                      </option>
                    )
                  ))}
                </select>
              </div>

              {session.class_type === "ONLINE" ? (
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-2">Meeting URL</label>
                  <input 
                    type="url" 
                    value={formData.meeting_url}
                    onChange={(e) => setFormData({...formData, meeting_url: e.target.value})}
                    className="w-full border border-gray-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                    placeholder="https://..."
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-2">Ruangan</label>
                  <input 
                    type="text" 
                    value={formData.room_name}
                    onChange={(e) => setFormData({...formData, room_name: e.target.value})}
                    className="w-full border border-gray-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                  />
                </div>
              )}

            </div>
          )}

          {/* STEP 3: CONFIRMATION */}
          {step === 3 && (
            <div className="space-y-5 animate-in slide-in-from-right-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-3">
                <Check size={18} className="text-emerald-600" />
                <h4 className="text-xs font-bold text-emerald-800">Tidak ada bentrok. Siswa, orang tua, dan tentor akan diberi tahu.</h4>
              </div>

              {/* Tampilan Konfirmasi Mendetail Before-After */}
              <div className="relative pt-2">
                <div className="absolute left-6 top-6 bottom-4 w-0.5 bg-gray-200"></div>
                
                <div className="relative pl-14 pb-5">
                  <div className="absolute left-4 top-1 w-4 h-4 rounded-full bg-slate-200 border-4 border-white shadow-sm"></div>
                  <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Jadwal Lama</h4>
                  <p className="text-sm font-semibold text-slate-700">{formatDateDisplay(session.session_date)}</p>
                  <p className="text-xs font-medium text-slate-500">{session.start_time} - {session.end_time}</p>
                  <p className="text-xs font-medium text-slate-500 mt-1">
                    <User size={10} className="inline mr-1"/>{session.tentor_name}
                    <span className="mx-2 text-slate-300">|</span>
                    <MapPin size={10} className="inline mr-1"/>{session.place_label}
                  </p>
                </div>

                <div className="relative pl-14">
                  <div className="absolute left-4 top-1 w-4 h-4 rounded-full bg-amber-500 border-4 border-white shadow-sm"></div>
                  <h4 className="text-[10px] font-black text-amber-500 uppercase tracking-wider mb-1">Jadwal Baru</h4>
                  <p className="text-sm font-black text-amber-700">{formatDateDisplay(formData.session_date)}</p>
                  <p className="text-xs font-bold text-amber-600">{formData.start_time} - {formData.end_time}</p>
                  <p className="text-xs font-bold text-amber-700 mt-1">
                    <User size={10} className="inline mr-1"/>{getSelectedTentorName()} 
                    <span className="mx-2 text-amber-300">|</span>
                    <MapPin size={10} className="inline mr-1"/>{session.class_type === "REGULER" && formData.room_name !== (session.room_name || "") ? formData.room_name || "Tanpa ruangan" : session.place_label}
                  </p>
                </div>
              </div>

              <div className="bg-amber-50/50 border border-amber-100 rounded-xl p-3 text-xs">
                <div className="grid grid-cols-[80px_1fr] gap-1">
                  <span className="font-bold text-slate-500">Alasan:</span>
                  <span className="font-semibold text-slate-800">{formData.reason}</span>
                  {formData.note && <><span className="font-bold text-slate-500">Catatan:</span><span className="font-semibold text-slate-800 italic">"{formData.note}"</span></>}
                </div>
              </div>
            </div>
          )}
    </ModalShell>
  );
}
