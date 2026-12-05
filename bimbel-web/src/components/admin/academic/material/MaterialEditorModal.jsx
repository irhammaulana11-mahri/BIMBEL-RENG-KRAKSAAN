import { useId, useState } from "react";
import { ArrowRightLeft, Check, ChevronLeft, ChevronRight, Edit, FileText, Save } from "lucide-react";
import { MATERIAL_TYPES } from "@/components/constants/material.constants";
import Button from "@/components/ui/Button";
import ModalShell from "@/components/ui/ModalShell";
import { materialChanges, materialTypeKey } from "@/utils/material";
import MaterialFormView from "./MaterialFormView";
import MaterialTypeSelector from "./MaterialTypeSelector";
import PlaceStep, { ChapterList } from "./MaterialPlaceSteps";
import MaterialReview from "./MaterialReview";

const STEPS = ["Mapel & Bab", "Jenis", "Isi", "Tinjau"];
const FORM_STEP = 3;
const REVIEW_STEP = 4;

const NOWHERE = { place: { level: null, subject: null }, curriculum: null };
const path = (...parts) => parts.filter(Boolean).join(" › ");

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
  const [destination, setDestination] = useState(null); // { level, subject } bab tujuan saat memindahkan
  const [pick, setPick] = useState(null); // pilihan sementara selama panel pindah bab terbuka
  // Materi yang sudah dipakai di sesi hanya boleh pindah dalam mapel & tingkat yang sama
  const locked = isEdit && material.usage_count > 0;

  // Mengganti pilihan di atas mengosongkan yang di bawahnya; isian materi tetap ada
  const choosePlace = (patch) => {
    setPlace((prev) => ({ ...prev, ...patch }));
    setCurriculum(null);
  };

  const reached = !curriculum ? 1 : !type ? 2 : FORM_STEP;
  const firstStep = isEdit ? FORM_STEP : 1;

  const startMove = () => {
    setStep(FORM_STEP);
    setPick(NOWHERE);
  };

  const applyMove = () => {
    const { curriculum: chosen, place: where } = pick;
    const back = chosen.id === material.curriculum_id;
    setCurriculum(chosen);
    setDestination(back ? null : { level: where.level?.display_name ?? material.education_level, subject: where.subject?.name ?? material.subject_name });
    setPick(null);
  };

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

  const original = isEdit && { level: material.education_level, subject: material.subject_name, chapter: material.curriculum_title };
  const location = !isEdit
    ? { level: place.level?.display_name, subject: place.subject?.name, chapter: curriculum?.title }
    : destination ? { ...destination, chapter: curriculum.title } : original;
  const typeLabel = MATERIAL_TYPES[materialTypeKey(type)]?.label;
  const changes = isEdit && draft
    ? materialChanges(draft.payload, material, {
        fileName: draft.file?.name,
        places: { from: path(original.level, original.subject, original.chapter), to: path(location.level, location.subject, location.chapter) },
      })
    : null;

  return (
    <ModalShell
      open
      onClose={onClose}
      maxWidth="max-w-2xl"
      icon={isEdit ? Edit : FileText}
      iconClass={isEdit ? "bg-amber-50 text-amber-600" : undefined}
      title={isEdit ? "Ubah Materi" : "Tambah Materi Baru"}
      description={isEdit ? undefined : `Langkah ${step} dari ${STEPS.length}: ${STEPS[step - 1]}`}
      footer={pick ? (
        <>
          <Button variant="ghost" onClick={() => setPick(null)}>Batal pindah</Button>
          <Button key="pakai" disabled={!pick.curriculum} onClick={applyMove}><Check size={16} /> Pakai bab ini</Button>
        </>
      ) : (
        <>
          {step > firstStep && (
            <Button variant="secondary" disabled={busy.uploading || saving} onClick={() => setStep(step - 1)}>
              <ChevronLeft size={16} /> Kembali
            </Button>
          )}
          <Button variant="ghost" className="ml-auto" onClick={onClose}>Batal</Button>
          {/* key berbeda: bila elemen tombol dipakai ulang, klik "Lanjut" ikut mengirim form */}
          {step < FORM_STEP ? (
            <Button key="lanjut" disabled={reached <= step} onClick={() => setStep(step + 1)}>Lanjut <ChevronRight size={16} /></Button>
          ) : step === FORM_STEP ? (
            <Button key="tinjau" type="submit" form={formId} disabled={busy.uploading}>
              {busy.uploading ? "Menunggu unggahan..." : isEdit ? "Tinjau perubahan" : "Tinjau"} <ChevronRight size={16} />
            </Button>
          ) : (
            <Button key="simpan" loading={saving} disabled={changes?.length === 0} onClick={save}><Save size={16} /> {isEdit ? "Simpan Perubahan" : "Simpan Materi"}</Button>
          )}
        </>
      )}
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

      {(step === 2 || step === FORM_STEP) && !pick && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-gray-500">
            {path(location.level, location.subject, location.chapter, step === FORM_STEP && typeLabel)}
          </p>
          {isEdit && (
            <button type="button" onClick={startMove} disabled={busy.uploading} className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 enabled:hover:underline enabled:cursor-pointer disabled:opacity-50">
              <ArrowRightLeft size={13} /> Pindahkan bab
            </button>
          )}
        </div>
      )}

      {pick && (
        <div className="space-y-3">
          <p className="text-sm text-gray-500">
            {locked
              ? `Materi sudah dipakai di sesi kelas, jadi hanya bisa dipindah ke bab lain di ${material.subject_name} pada tingkat yang sama.`
              : "Pilih bab tujuan. Materi ditaruh di urutan terakhir bab tersebut."}
          </p>
          {locked ? (
            <div className="rounded-2xl border border-gray-200 overflow-hidden">
              <ChapterList
                subject={{ id: material.subject_id, name: material.subject_name }}
                levelOf={material.curriculum_id}
                selected={pick.curriculum?.id ?? curriculum.id}
                onSelect={(chosen) => setPick((p) => ({ ...p, curriculum: chosen }))}
              />
            </div>
          ) : (
            <PlaceStep
              place={pick.place}
              curriculum={pick.curriculum}
              onPlace={(patch) => setPick((p) => ({ place: { ...p.place, ...patch }, curriculum: null }))}
              onCurriculum={(chosen) => setPick((p) => ({ ...p, curriculum: chosen }))}
            />
          )}
        </div>
      )}

      <div className={isEdit ? undefined : "min-h-[320px]"}>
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
          <div hidden={step !== FORM_STEP || Boolean(pick)}>
            <MaterialFormView formId={formId} curriculum={curriculum ?? {}} materialType={type} initialData={material} onSubmit={review} onBusyChange={setBusy} failure={failure} />
          </div>
        )}

        {step === REVIEW_STEP && draft && (
          <MaterialReview draft={draft} place={{ ...location, type: typeLabel }} changes={changes} onEdit={setStep} onMove={startMove} />
        )}
      </div>
    </ModalShell>
  );
}
