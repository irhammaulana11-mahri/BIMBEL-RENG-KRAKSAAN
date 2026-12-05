import { useEffect, useId, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Edit, FileText, Save } from "lucide-react";
import Button from "@/components/ui/Button";
import ModalShell from "@/components/ui/ModalShell";
import SearchSelect from "@/components/ui/SearchSelect";
import { getCurriculumOptions } from "@/services/academic/materialService";
import { getApiErrorMessage } from "@/utils/apiError";
import { materialTypeKey, subjectOptions } from "@/utils/material";
import MaterialFormView from "./MaterialFormView";
import MaterialTypeSelector from "./MaterialTypeSelector";

const STEPS = ["Mapel & Bab", "Jenis Materi", "Isi Materi"];

/** Wizard tambah materi; ubah materi langsung ke isian. onSubmit melempar error agar tampil di form. */
export default function MaterialEditorModal({ open, material, subjects, onClose, onSubmit }) {
  if (!open) return null;
  return <Wizard key={material?.id ?? "baru"} material={material} subjects={subjects} onClose={onClose} onSubmit={onSubmit} />;
}

function Wizard({ material, subjects, onClose, onSubmit }) {
  const isEdit = Boolean(material);
  const formId = useId();
  const [step, setStep] = useState(isEdit ? 3 : 1);
  const [subjectId, setSubjectId] = useState("");
  const [chapters, setChapters] = useState(null); // null selama belum termuat
  const [curriculum, setCurriculum] = useState(isEdit ? { id: material.curriculum_id, title: material.curriculum_title } : null);
  const [type, setType] = useState(material?.material_type ?? "");
  const [busy, setBusy] = useState({ uploading: false, saving: false });
  const [error, setError] = useState("");

  useEffect(() => {
    if (!subjectId) return;
    let stale = false;
    setChapters(null);
    setError("");
    getCurriculumOptions(subjectId)
      .then((res) => !stale && setChapters(res.data.data || []))
      .catch((err) => !stale && setError(getApiErrorMessage(err, "Gagal memuat bab.")));
    return () => { stale = true; };
  }, [subjectId]);

  const reached = !curriculum ? 1 : !type ? 2 : 3;
  const subject = subjects.find((s) => String(s.id) === subjectId);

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
        : `Langkah ${step} dari 3: ${STEPS[step - 1]}`}
      footer={
        <>
          {!isEdit && (
            <Button variant="secondary" className="mr-auto" disabled={step === 1 || busy.uploading || busy.saving} onClick={() => setStep(step - 1)}>
              <ChevronLeft size={16} /> Kembali
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          {step < 3 ? (
            // key berbeda: bila elemen tombol dipakai ulang, klik "Lanjut" ikut mengirim form
            <Button key="lanjut" disabled={reached <= step} onClick={() => setStep(step + 1)}>Lanjut <ChevronRight size={16} /></Button>
          ) : (
            <Button key="simpan" type="submit" form={formId} loading={busy.saving} disabled={busy.uploading}>
              <Save size={16} /> {busy.uploading ? "Menunggu unggahan..." : isEdit ? "Simpan Perubahan" : "Simpan Materi"}
            </Button>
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
                <button type="button" disabled={!done} onClick={() => setStep(number)} aria-current={active ? "step" : undefined} className="relative z-10 w-full flex flex-col items-center gap-1 enabled:cursor-pointer">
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

      <div className="min-h-[320px]">
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <label htmlFor={`${formId}-mapel`} className="text-xs font-bold text-gray-700">Mata pelajaran <span className="text-rose-600">*</span></label>
              <div className="mt-1">
                <SearchSelect
                  id={`${formId}-mapel`}
                  value={subjectId}
                  onChange={(id) => { if (id !== subjectId) { setSubjectId(id); setCurriculum(null); } }}
                  options={subjectOptions(subjects)}
                  placeholder="Pilih atau cari mata pelajaran"
                  className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {error && <p className="text-sm font-semibold text-rose-600" role="alert">{error}</p>}

            {!subjectId ? (
              <p className="rounded-2xl border border-dashed border-gray-200 p-6 text-center text-sm text-gray-400">Pilih mata pelajaran untuk melihat daftar bab.</p>
            ) : !chapters ? (
              !error && <p className="py-6 text-center text-sm text-gray-400">Memuat bab...</p>
            ) : chapters.length === 0 ? (
              <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                {subject?.name || "Mapel ini"} belum punya bab. Tambahkan lewat menu{" "}
                <a href="/admin/subjects" target="_blank" rel="noreferrer" className="font-bold underline">Mata Pelajaran</a>, lalu pilih ulang mapelnya.
              </p>
            ) : (
              <fieldset className="rounded-2xl border border-gray-200 divide-y divide-gray-100 max-h-60 overflow-y-auto">
                <legend className="sr-only">Bab</legend>
                {chapters.map((c) => (
                  <label key={c.id} className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer ${curriculum?.id === c.id ? "bg-blue-50" : "hover:bg-slate-50"}`}>
                    <input type="radio" name={`${formId}-bab`} checked={curriculum?.id === c.id} onChange={() => setCurriculum(c)} className="h-4 w-4 accent-blue-600" />
                    <span className="flex-1 text-sm font-bold text-gray-900">{c.title}</span>
                    {c.semester && <span className="text-xs text-gray-500">Semester {c.semester}</span>}
                  </label>
                ))}
              </fieldset>
            )}
          </div>
        )}

        {step === 2 && (
          <MaterialTypeSelector curriculum={curriculum} selected={materialTypeKey(type)} onSelectType={(t) => { setType(t); setStep(3); }} />
        )}

        {/* Tetap terpasang setelah jenis dipilih agar isian tidak hilang saat kembali */}
        {curriculum && type && (
          <div hidden={step !== 3}>
            <MaterialFormView formId={formId} curriculum={curriculum} materialType={type} initialData={material} onSubmit={onSubmit} onBusyChange={setBusy} />
          </div>
        )}
      </div>
    </ModalShell>
  );
}
