import { useState, useEffect } from "react";
import { CalendarDays, ChevronRight, ChevronLeft, Save } from "lucide-react";
import ModalShell from "@/components/ui/ModalShell";
import Button from "@/components/ui/Button";
import Stepper from "@/components/ui/Stepper";
import { getUnscheduledClasses } from "@/services/academic/classService";
import { getEducationLevels } from "@/services/admin/subjectService";
import { getLocations } from "@/services/admin/locationService";
import { createWizardSchedule, validateWizardSchedule } from "@/services/academic/scheduleService"; // 🟢 Import service validasi
import { getApiErrorMessage } from "@/utils/apiError";
import { generateSessions, locationStepReady, patternsReady, sessionsKey, sessionsReady } from "@/utils/schedule";
import { todayDate } from "@/utils/format";

import StepClass from "./steps/StepClass";
import StepPattern from "./steps/StepPattern";
import StepLocation from "./steps/StepLocation";
import StepSessions from "./steps/StepSessions";
import StepSummary from "./steps/StepSummary";

const STEPS = ["Kelas", "Pola", "Lokasi & Tanggal", "Sesi", "Ringkasan"];

export default function ScheduleWizardModal({ open, onClose, onSuccess }) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  
  const [locationList, setLocationList] = useState([]);
  const [classList, setClassList] = useState([]);
  const [levels, setLevels] = useState([]);
  const [conflictError, setConflictError] = useState(null);
  
  const [formData, setFormData] = useState({
    class_id: "",
    class_type: "",
    start_date: "", 
    location_id: "",
    room_name: "",
    meeting_url: "",
    patterns: [], 
    generated_sessions: [], 
  });

  useEffect(() => {
    if (open) {
      setStep(1);
      setConflictError(null);
      setFormData({
        class_id: "", class_type: "", start_date: "",
        location_id: "", room_name: "", meeting_url: "",
        patterns: [], generated_sessions: [], sessions_key: ""
      });
      fetchMasterData();
    }
  }, [open]);

  const fetchMasterData = async () => {
    try {
      const [resClass, resLoc, levelRows] = await Promise.all([
        getUnscheduledClasses(),
        getLocations({ perPage: 100 }),
        getEducationLevels(),
      ]);
      setLevels(levelRows || []);
      
      setClassList(resClass.data?.data || resClass.data || []);
      setLocationList(resLoc.data?.data || resLoc.data || []);
    } catch (err) {
      console.error("Gagal memuat master data wizard:", err);
    }
  };

  // 🟢 LOGIKA VALIDASI SEKARANG DITANGANI BACKEND
  const handleNext = async () => {
    if (step === 2) {
      try {
        setLoading(true);
        // Kirim array patterns ke backend untuk divalidasi
        await validateWizardSchedule(formData.patterns, formData.class_id);
        
        // Jika lolos (tidak ada exception 422 dari backend)
        setConflictError(null);
        setStep(3);
      } catch (error) {
        // Tangkap pesan error bentrok dari response backend
        setConflictError(getApiErrorMessage(error, "Gagal memeriksa jadwal."));
      } finally {
        setLoading(false);
      }
      return;
    }
    
    // Rencana sesi dibuat ulang hanya bila pola atau tanggal mulai berubah (suntingan tanggal tetap ada)
    if (step === 3) {
      const key = sessionsKey(formData.patterns, formData.start_date);
      if (key !== formData.sessions_key) {
        setFormData({ ...formData, sessions_key: key, generated_sessions: generateSessions(formData.patterns, formData.start_date) });
      }
    }

    setConflictError(null);
    setStep((s) => s + 1);
  };

  const handlePrev = () => {
    setConflictError(null);
    setStep((s) => s - 1);
  };

  const handleSubmit = async () => {
    try {
      setLoading(true);
      await createWizardSchedule({
        class_id: formData.class_id,
        location_id: formData.location_id,
        room_name: formData.room_name,
        meeting_url: formData.meeting_url,
        patterns: formData.patterns,
        sessions: formData.generated_sessions,
      });
      
      onSuccess?.("Jadwal dan sesi pertemuan berhasil dibuat.");
      onClose();
    } catch (error) {
      setConflictError(getApiErrorMessage(error, "Gagal membuat jadwal."));
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  const isNextDisabled = () => {
    if (step === 1 && !formData.class_id) return true;
    if (step === 2) return !patternsReady(formData.patterns);
    if (step === 3) return !locationStepReady(formData, todayDate());
    if (step === 4) return !sessionsReady(formData.generated_sessions, todayDate());
    return false;
  };

  return (
    <ModalShell
      open
      onClose={onClose}
      maxWidth={step === 4 ? "max-w-5xl" : "max-w-3xl"}
      icon={CalendarDays}
      title="Buat Jadwal Kelas"
      description={`Langkah ${step} dari ${STEPS.length}: ${STEPS[step - 1]}`}
      footer={
        <>
          <Button variant="secondary" className="mr-auto" disabled={step === 1} onClick={handlePrev}>
            <ChevronLeft size={16} /> Kembali
          </Button>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          {step < STEPS.length ? (
            <Button loading={loading} disabled={isNextDisabled()} onClick={handleNext}>Lanjut <ChevronRight size={16} /></Button>
          ) : (
            <Button loading={loading} onClick={handleSubmit}><Save size={16} /> Simpan Jadwal</Button>
          )}
        </>
      }
    >
      <Stepper steps={STEPS} current={step} onSelect={(number) => { setConflictError(null); setStep(number); }} />

      <div className="min-h-[320px]">
        {/* Langkah 2 menampilkan galatnya sendiri */}
        {conflictError && step !== 2 && <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700" role="alert">{conflictError}</p>}
        {step === 1 && <StepClass formData={formData} setFormData={setFormData} classList={classList} levels={levels} />}
        {step === 2 && (
          <StepPattern
            formData={formData}
            setFormData={setFormData}
            conflictError={conflictError}
            setConflictError={setConflictError}
          />
        )}
        {step === 3 && <StepLocation formData={formData} setFormData={setFormData} locationList={locationList} />}
        {step === 4 && <StepSessions formData={formData} setFormData={setFormData} />}
        {step === 5 && <StepSummary formData={formData} classList={classList} locationList={locationList} />}
      </div>
    </ModalShell>
  );
}
