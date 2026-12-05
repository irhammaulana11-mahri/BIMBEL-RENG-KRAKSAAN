import { useId, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Edit, FileText, Save } from "lucide-react";
import { MATERIAL_TYPES } from "@/components/constants/material.constants";
import Button from "@/components/ui/Button";
import ModalShell from "@/components/ui/ModalShell";
import { materialTypeKey } from "@/utils/material";
import MaterialFormView from "./MaterialFormView";
import MaterialTypeSelector from "./MaterialTypeSelector";
import PlaceStep from "./MaterialPlaceSteps";
import MaterialReview from "./MaterialReview";

const STEPS = ["Mapel & Bab", "Jenis", "Isi", "Tinjau"];
const FORM_STEP = 3;
const REVIEW_STEP = 4;

/** Wizard tambah materi; ubah materi langsung ke isian. Disimpan dari langkah Tinjau; onSubmit melempar error. */
export default function MaterialEditorModal({ open, material, onClose, onSubmit }) {
  if (!open) return null;
  return <Wizard key={material?.id ?? "baru"} material={material} onClose={onClose} onSubmit={onSubmit} />;
}

function Wizard({ material, onClose, onSubmit }) {
  const isEdit = Boolean(material);
  const formId = useId();
  const [step, setStep] = useState(isEdit ? FORM_STEP : 1);
  const [place, setPlace] = useState({ level: null, subject: null });
  const [curriculum, setCurriculum] = useState(isEdit ? { id: material.curriculum_id, title: material.curriculum_title } : null);
  const [type, setType] = useState(material?.material_type ?? "");
  const [busy, setBusy] = useState({ uploading: false });
  const [draft, setDraft] = useState(null); // { payload, file } yang akan disimpan
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState(null);

  // Mengganti pilihan di atas mengosongkan yang di bawahnya; isian materi tetap ada
  const choosePlace = (patch) => {
    setPlace((prev) => ({ ...prev, ...patch }));
    setCurriculum(null);
  };

  const reached = !curriculum ? 1 : !type ? 2 : FORM_STEP;
  const firstStep = isEdit ? FORM_STEP : 1;

  const review = (payload, file) => {
    setDraft({ payload, file });
    setFailure(null);
    setStep(REVIEW_STEP);
  };

  const save = async () => {
    setSaving(true);
    try {
      await onSubmit(draft.payload);
    } catch (err) {
      setFailure(err);
      setStep(FORM_STEP);
    } finally {
      setSaving(false);
    }
  };

  const location = isEdit
    ? { level: material.education_level, subject: material.subject_name, chapter: material.curriculum_title }
    : { level: place.level?.display_name, subject: place.subject?.name, chapter: curriculum?.title };
  const typeLabel = MATERIAL_TYPES[materialTypeKey(type)]?.label;

  return (
    <ModalShell
      open
      onClose={onClose}
      maxWidth="max-w-2xl"
      icon={isEdit ? Edit : FileText}
      iconClass={isEdit ? "bg-amber-50 text-amber-600" : undefined}
      title={isEdit ? "Ubah Materi" : "Tambah Materi Baru"}
      description={isEdit
        ? [material.subject_name, material.curriculum_title].filter(Boolean).join(" · ")
        : `Langkah ${step} dari ${STEPS.length}: ${STEPS[step - 1]}`}
      footer={
        <>
          <Button variant="secondary" className="mr-auto" disabled={step === firstStep || busy.uploading || saving} onClick={() => setStep(step - 1)}>
            <ChevronLeft size={16} /> Kembali
          </Button>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          {/* key berbeda: bila elemen tombol dipakai ulang, klik "Lanjut" ikut mengirim form */}
          {step < FORM_STEP ? (
            <Button key="lanjut" disabled={reached <= step} onClick={() => setStep(step + 1)}>Lanjut <ChevronRight size={16} /></Button>
          ) : step === FORM_STEP ? (
            <Button key="tinjau" type="submit" form={formId} disabled={busy.uploading}>
              {busy.uploading ? "Menunggu unggahan..." : "Tinjau"} <ChevronRight size={16} />
            </Button>
          ) : (
            <Button key="simpan" loading={saving} onClick={save}><Save size={16} /> {isEdit ? "Simpan Perubahan" : "Simpan Materi"}</Button>
          )}
        </>
      }
    >
      {!isEdit && (
        <ol className="flex items-start mb-5">
          {STEPS.map((label, i) => {
            const number = i + 1;
            const active = step === number;
            const done = step > number;

            return (
              <li key={label} className="relative flex-1">
                {number > 1 && <span className={`absolute right-1/2 top-4 h-0.5 w-full ${step >= number ? "bg-emerald-500" : "bg-gray-100"}`} aria-hidden="true" />}
                <button type="button" disabled={!done || saving} onClick={() => setStep(number)} aria-current={active ? "step" : undefined} className="relative z-10 w-full flex flex-col items-center gap-1 enabled:cursor-pointer">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${active ? "bg-blue-600 text-white ring-4 ring-blue-100" : done ? "bg-emerald-500 text-white" : "bg-gray-100 text-gray-500"}`}>
                    {done ? <Check size={14} /> : number}
                  </span>
                  <span className={`text-[11px] font-bold ${active ? "text-blue-700" : "text-gray-500"}`}>{label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {(step === 2 || step === FORM_STEP) && (
        <p className="mb-3 text-xs font-semibold text-gray-500">
          {[location.level, location.subject, location.chapter, step === FORM_STEP && typeLabel].filter(Boolean).join(" › ")}
        </p>
      )}

      <div className="min-h-[320px]">
        {/* Tetap terpasang agar pilihan tidak dimuat ulang saat kembali */}
        {!isEdit && (
          <div hidden={step !== 1}>
            <PlaceStep place={place} curriculum={curriculum} onPlace={choosePlace} onCurriculum={setCurriculum} />
          </div>
        )}

        {step === 2 && (
          <MaterialTypeSelector curriculum={curriculum} selected={materialTypeKey(type)} onSelectType={(t) => { setType(t); setStep(FORM_STEP); }} />
        )}

        {type && (
          <div hidden={step !== FORM_STEP}>
            <MaterialFormView formId={formId} curriculum={curriculum ?? {}} materialType={type} initialData={material} onSubmit={review} onBusyChange={setBusy} failure={failure} />
          </div>
        )}

        {step === REVIEW_STEP && draft && (
          <MaterialReview draft={draft} place={{ ...location, type: typeLabel }} saved={material} onEdit={setStep} canChangePlace={!isEdit} />
        )}
      </div>
    </ModalShell>
  );
}
