import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Edit, Info, Save, School } from "lucide-react";
import ModalShell from "../../../ui/ModalShell";
import Button from "../../../ui/Button";
import StepInfo from "./steps/StepInfo";
import StepSubjects from "./steps/StepSubjects";
import StepTentors from "./steps/StepTentors";
import StepStudents from "./steps/StepStudents";
import StepReview from "./steps/StepReview";
import { getClass, getSubjectsForClass } from "@/services/academic/classService";
import { getLocations } from "@/services/admin/locationService";
import { getPackages } from "@/services/admin/website/packageService";
import { getEducationLevels } from "@/services/admin/educationLevelService";
import { getApiErrorMessage, toFieldErrors } from "@/utils/apiError";
import { infoStepErrors, releaseSubjects, restoreSubjects, stepOfError, toClassForm, toClassPayload } from "@/utils/classRoom";

const STEPS = ["Info Kelas", "Mapel", "Tentor", "Siswa", "Ringkasan"];

/** Wizard tambah & ubah kelas. classData null berarti kelas baru; initialStep 1-5. */
export default function ClassWizardModal({ open, classData, initialStep = 1, onClose, onSubmit }) {
  if (!open) return null;
  return <Wizard key={classData?.id ?? "baru"} classData={classData} initialStep={initialStep} onClose={onClose} onSubmit={onSubmit} />;
}

function Wizard({ classData, initialStep, onClose, onSubmit }) {
  const isNew = !classData;
  const [step, setStep] = useState(initialStep);
  const [form, setForm] = useState(null);
  const [detail, setDetail] = useState(null);
  const [masters, setMasters] = useState({ packages: [], levels: [], locations: [] });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);

  // Isian ubah diambil dari detail terbaru, agar mapel dan siswa tidak tertimpa data lama
  useEffect(() => {
    Promise.all([
      getPackages({ perPage: 100 }),
      getEducationLevels({ perPage: 100 }),
      getLocations({ perPage: 100 }),
      classData ? getClass(classData.id) : null,
    ])
      .then(([packages, levels, locations, found]) => {
        setMasters({ packages: packages.data?.data || [], levels: levels.data?.data || [], locations: locations.data?.data || [] });
        setDetail(found?.data ?? null);
        setForm(toClassForm(found?.data ?? null));
      })
      .catch((err) => setMessage(getApiErrorMessage(err, "Gagal memuat data kelas.")));
  }, [classData]);

  const set = (values) => setForm((prev) => ({ ...prev, ...(typeof values === "function" ? values(prev) : values) }));

  // Tingkat diganti sejak mapel dipilih: lepas mapel yang bukan milik tingkat baru.
  // Diperiksa saat meninggalkan langkah 1, jadi salah klik tingkat tidak menghilangkan pilihan.
  const syncSubjects = async () => {
    const level = form.education_level_id;
    if (form.subjects_level === level) return true;
    if (!form.subjects_level || (!form.subjects.length && !form.released_subjects.length)) {
      set({ subjects_level: level });
      return true;
    }

    setChecking(true);
    try {
      const rows = (await getSubjectsForClass({ education_level_id: level })).data || [];
      set((prev) => ({ ...releaseSubjects(prev.subjects, prev.released_subjects, rows), subjects_level: level }));
      return true;
    } catch (err) {
      setMessage(getApiErrorMessage(err, "Gagal memeriksa mapel tingkat baru."));
      return false;
    } finally {
      setChecking(false);
    }
  };

  // Kelas baru berjalan berurutan; kelas yang diubah boleh loncat ke langkah mana pun
  const goTo = async (target) => {
    if (step === 1 && target > 1) {
      const found = infoStepErrors(form, isNew);
      setErrors(found);
      if (Object.keys(found).length) return;
      if (!(await syncSubjects())) return;
    }
    setMessage("");
    setStep(target);
  };

  const save = async () => {
    const found = infoStepErrors(form, isNew);
    if (Object.keys(found).length) {
      setErrors(found);
      setStep(1);
      return;
    }

    setSaving(true);
    setErrors({});
    setMessage("");
    try {
      await onSubmit(toClassPayload(form));
    } catch (err) {
      const fields = toFieldErrors(err);
      setErrors(fields);
      setMessage(getApiErrorMessage(err, "Gagal menyimpan data kelas."));
      setStep((current) => stepOfError(fields) ?? current);
    } finally {
      setSaving(false);
    }
  };

  const last = STEPS.length;
  const levelName = masters.levels.find((l) => String(l.id) === form?.education_level_id)?.display_name;
  const errorStep = stepOfError(errors);

  return (
    <ModalShell
      open
      onClose={onClose}
      maxWidth="max-w-3xl"
      icon={isNew ? School : Edit}
      iconClass={isNew ? undefined : "bg-amber-50 text-amber-600"}
      title={isNew ? "Tambah Kelas Baru" : "Ubah Kelas"}
      description={isNew ? `Langkah ${step} dari ${last}: ${STEPS[step - 1]}` : `${classData.code ?? ""} · ${classData.name}`}
      footer={
        <>
          <Button variant="secondary" className="mr-auto" disabled={step === 1 || !form} onClick={() => goTo(step - 1)}>
            <ChevronLeft size={16} /> Kembali
          </Button>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          {step < last ? (
            <Button loading={checking} disabled={!form} onClick={() => goTo(step + 1)}>Lanjut <ChevronRight size={16} /></Button>
          ) : (
            <Button loading={saving} disabled={!form} onClick={save}><Save size={16} /> {isNew ? "Simpan Kelas" : "Simpan Perubahan"}</Button>
          )}
        </>
      }
    >
      <ol className="flex items-start mb-5">
        {STEPS.map((label, i) => {
          const number = i + 1;
          const active = step === number;
          const done = step > number;
          const clickable = form && (!isNew || number < step);
          const tone = errorStep === number ? "bg-rose-500 text-white"
            : active ? "bg-blue-600 text-white ring-4 ring-blue-100"
            : done ? "bg-emerald-500 text-white" : "bg-gray-100 text-gray-500";

          return (
            <li key={label} className="relative flex-1">
              {number > 1 && <span className={`absolute right-1/2 top-4 h-0.5 w-full ${step >= number ? "bg-emerald-500" : "bg-gray-100"}`} aria-hidden="true" />}
              <button
                type="button"
                disabled={!clickable}
                onClick={() => goTo(number)}
                aria-current={active ? "step" : undefined}
                className="relative z-10 w-full flex flex-col items-center gap-1 enabled:cursor-pointer"
              >
                <span className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${tone}`}>
                  {done && errorStep !== number ? <Check size={14} /> : number}
                </span>
                <span className={`text-[11px] font-bold ${active ? "text-blue-700" : "text-gray-500"} ${active ? "" : "hidden sm:block"}`}>{label}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {message && <p className="mb-3 text-sm font-semibold text-rose-600" role="alert">{message}</p>}

      {!form ? (
        !message && <p className="py-12 text-center text-sm text-gray-400">Memuat data kelas...</p>
      ) : (
        <div className="min-h-[320px]">
          {step > 1 && form.released_subjects.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800" role="status">
              <Info size={14} className="shrink-0" />
              <p className="flex-1 min-w-0">
                Tingkat diganti. {form.released_subjects.length} mapel dari tingkat sebelumnya dilepas: <b>{form.released_subjects.map((s) => s.subject_name).join(", ")}</b>.
              </p>
              <button type="button" onClick={() => set((prev) => restoreSubjects(prev.subjects, prev.released_subjects))} className="font-bold underline cursor-pointer">
                Kembalikan
              </button>
            </div>
          )}
          {/* Langkah isian tetap terpasang agar daftar pilihan tidak dimuat ulang saat berpindah */}
          <div hidden={step !== 1}><StepInfo form={form} set={set} errors={errors} {...masters} /></div>
          <div hidden={step !== 2}><StepSubjects form={form} set={set} errors={errors} levelName={levelName} /></div>
          <div hidden={step !== 3}><StepTentors form={form} set={set} errors={errors} levelName={levelName} /></div>
          <div hidden={step !== 4}><StepStudents form={form} set={set} errors={errors} enrolled={detail?.students || []} levelName={levelName} /></div>
          {step === 5 && <StepReview form={form} {...masters} onJump={goTo} />}
        </div>
      )}
    </ModalShell>
  );
}
