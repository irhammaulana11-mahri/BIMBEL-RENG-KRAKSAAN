import React, { useEffect, useState } from "react";
import { X, Check, BookOpen, Layers, ArrowRight, FileText } from "lucide-react";
import ModalIcon from "@/components/ui/ModalIcon";
import MaterialTypeSelector from "./MaterialTypeSelector";
import MaterialFormView from "./MaterialFormView";
import { getSubjectOptions, getCurriculumOptions } from "@/services/academic/materialService";
import { getApiErrorMessage } from "@/utils/apiError";

const WIZARD_STEPS = [
  { key: "place", number: 1, label: "Mapel & Bab" },
  { key: "type", number: 2, label: "Jenis Materi" },
  { key: "form", number: 3, label: "Detail & Berkas" },
];

/**
 * Tambah materi (wizard 3 langkah: mapel & bab -> jenis -> isi) atau ubah materi dari pustaka Modul.
 * onSubmit(formData) melempar error agar pesan tampil di modal.
 */
export default function MaterialEditorModal({ open, material, onClose, onSubmit }) {
  if (!open) return null;

  return (
    <MaterialEditorModalBody
      key={material ? `edit-${material.id}` : "create-new"}
      material={material}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

function MaterialEditorModalBody({ material, onClose, onSubmit }) {
  const isEdit = Boolean(material);
  const [step, setStep] = useState(isEdit ? "form" : "place");
  const [subjects, setSubjects] = useState([]);
  const [curriculums, setCurriculums] = useState([]);
  const [loadingCurriculums, setLoadingCurriculums] = useState(false);
  const [subjectId, setSubjectId] = useState("");
  const [curriculum, setCurriculum] = useState(
    isEdit
      ? { id: material.curriculum_id, title: material.curriculum_title }
      : null
  );
  const [type, setType] = useState(isEdit ? material.material_type : "DOCUMENT");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isEdit) return;
    getSubjectOptions()
      .then((res) => setSubjects(res.data.data || []))
      .catch((err) => setError(getApiErrorMessage(err, "Gagal memuat mapel.")));
  }, [isEdit]);

  const handleSubjectChange = (nextSubjectId) => {
    setSubjectId(nextSubjectId);
    setCurriculum(null);
    setCurriculums([]);
    if (!nextSubjectId) return;
    setLoadingCurriculums(true);
    getCurriculumOptions(nextSubjectId)
      .then((res) => setCurriculums(res.data.data || []))
      .catch(() => setCurriculums([]))
      .finally(() => setLoadingCurriculums(false));
  };

  const handleSubmit = async (form) => {
    setSaving(true);
    setError("");
    try {
      await onSubmit(form);
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal menyimpan materi."));
    } finally {
      setSaving(false);
    }
  };

  const currentStepIndex = WIZARD_STEPS.findIndex((s) => s.key === step);
  const selectedSubject = subjects.find((s) => String(s.id) === String(subjectId));

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-[9999] flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header + Wizard Stepper */}
        <div className="px-6 pt-6 pb-4 border-b border-gray-100 bg-slate-50/70">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <ModalIcon icon={FileText} />
              <div>
                <h3 className="text-xl font-black text-gray-950">
                  {isEdit ? "Ubah Materi" : "Tambah Materi Baru"}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {isEdit
                    ? `Perbarui materi pada bab ${curriculum?.title || ""}`
                    : "Ikuti 3 langkah berikut untuk menambahkan materi ke pustaka modul."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          {!isEdit && (
            <div className="mt-4 flex items-center gap-2 sm:gap-3">
              {WIZARD_STEPS.map((s, idx) => {
                const isDone = idx < currentStepIndex;
                const isActive = idx === currentStepIndex;
                const canJump = isDone;
                return (
                  <React.Fragment key={s.key}>
                    <button
                      type="button"
                      disabled={!canJump}
                      onClick={() => canJump && setStep(s.key)}
                      className={`flex items-center gap-2 text-left transition-opacity ${
                        canJump ? "cursor-pointer hover:opacity-80" : "cursor-default"
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                          isDone
                            ? "bg-emerald-500 text-white"
                            : isActive
                            ? "bg-blue-600 text-white shadow-xs"
                            : "bg-gray-200 text-gray-500"
                        }`}
                      >
                        {isDone ? <Check size={13} /> : s.number}
                      </span>
                      <span
                        className={`text-xs font-bold whitespace-nowrap ${
                          isActive
                            ? "text-blue-700"
                            : isDone
                            ? "text-emerald-700"
                            : "text-gray-400"
                        }`}
                      >
                        {s.label}
                      </span>
                    </button>
                    {idx < WIZARD_STEPS.length - 1 && (
                      <div
                        className={`flex-1 h-0.5 rounded-full ${
                          idx < currentStepIndex ? "bg-emerald-400" : "bg-gray-200"
                        }`}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {step === "place" && (
            <div className="space-y-5">
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide flex items-center gap-1.5">
                  <BookOpen size={14} className="text-blue-600" />
                  1. Pilih Mata Pelajaran
                </label>
                <select
                  value={subjectId}
                  onChange={(e) => handleSubjectChange(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl p-3 mt-1.5 text-sm bg-white focus:outline-none focus:border-blue-500"
                >
                  <option value="">-- Pilih mata pelajaran --</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {s.education_level_name && ` • ${s.education_level_name}`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide flex items-center gap-1.5">
                  <Layers size={14} className="text-blue-600" />
                  2. Pilih Bab / Kurikulum
                </label>

                {!subjectId ? (
                  <div className="mt-2 rounded-2xl border border-dashed border-gray-200 p-6 text-center text-xs text-gray-400">
                    Pilih mata pelajaran terlebih dahulu untuk melihat daftar bab.
                  </div>
                ) : loadingCurriculums ? (
                  <div className="mt-2 space-y-2 animate-pulse">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="h-12 rounded-xl bg-slate-100" />
                    ))}
                  </div>
                ) : curriculums.length === 0 ? (
                  <div className="mt-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
                    {selectedSubject?.name || "Mapel ini"} belum punya bab. Tambahkan
                    kurikulum di menu <b>Mata Pelajaran</b> terlebih dahulu.
                  </div>
                ) : (
                  <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                    {curriculums.map((c) => {
                      const active = curriculum?.id === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setCurriculum(c)}
                          className={`text-left p-3.5 rounded-xl border-2 transition-all flex items-start justify-between gap-2 ${
                            active
                              ? "border-blue-600 bg-blue-50/70"
                              : "border-gray-200 hover:border-blue-300 bg-white"
                          }`}
                        >
                          <div>
                            <p className="text-sm font-bold text-gray-900 line-clamp-2">
                              {c.title}
                            </p>
                            {c.semester && (
                              <span className="inline-block mt-1 text-[11px] font-semibold text-gray-500">
                                Semester {c.semester}
                              </span>
                            )}
                          </div>
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 border ${
                              active
                                ? "bg-blue-600 border-blue-600 text-white"
                                : "border-gray-300 text-transparent"
                            }`}
                          >
                            <Check size={12} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {error && <p className="text-sm font-medium text-red-600">{error}</p>}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={!curriculum}
                  onClick={() => setStep("type")}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-bold text-sm rounded-xl transition-colors"
                >
                  Lanjut Pilih Jenis Materi
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {step === "type" && curriculum && (
            <MaterialTypeSelector
              curriculum={curriculum}
              onBack={() => setStep("place")}
              onSelectType={(t) => {
                setType(t);
                setStep("form");
              }}
            />
          )}

          {step === "form" && curriculum && (
            <>
              <MaterialFormView
                curriculum={curriculum}
                materialType={type}
                initialData={isEdit ? material : null}
                onBack={() => (isEdit ? onClose() : setStep("type"))}
                onSubmit={handleSubmit}
                loading={saving}
              />
              {error && <p className="text-sm font-medium text-red-600 mt-3">{error}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
