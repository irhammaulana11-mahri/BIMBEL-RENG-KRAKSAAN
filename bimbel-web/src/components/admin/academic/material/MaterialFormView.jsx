import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import Button from "@/components/ui/Button";
import FileDropzone from "@/components/ui/FileDropzone";
import { MATERIAL_TYPES } from "@/components/constants/material.constants";
import { getApiErrorMessage, toFieldErrors } from "@/utils/apiError";
import { openMaterialProtectedPreview } from "@/services/academic/materialService";
import { durationHint, materialErrors, materialTypeKey, needsFile, toMaterialForm, toMaterialPayload } from "@/utils/material";

const INPUT = "w-full mt-1 rounded-xl border px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-blue-500";

/**
 * Isian materi. onSubmit(data) melempar error agar pesannya tampil di sini.
 * Dengan formId, tombol disediakan pemanggil (footer modal); tanpa itu form tampil lengkap (menu Mata Pelajaran).
 */
export default function MaterialFormView({ curriculum, materialType, initialData, onBack, onSubmit, formId, onBusyChange, failure }) {
  const type = initialData?.material_type || materialType || "DOCUMENT";
  const typeKey = materialTypeKey(type);
  const [form, setForm] = useState(() => toMaterialForm(initialData));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [file, setFile] = useState(null); // berkas asli, untuk ditinjau sebelum disimpan

  // Galat saat menyimpan dari langkah tinjauan ditampilkan kembali di isian
  const fail = (err) => {
    setErrors(toFieldErrors(err));
    setMessage(getApiErrorMessage(err, "Gagal menyimpan materi."));
  };
  useEffect(() => {
    if (failure) fail(failure);
  }, [failure]);

  const set = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  // Pindah bab: urutan lama tidak berlaku di bab tujuan; kembali ke bab asal memulihkannya
  const chapter = useRef(curriculum.id);
  useEffect(() => {
    if (!initialData || chapter.current === curriculum.id) return;
    chapter.current = curriculum.id;
    set("sort_order", curriculum.id === initialData.curriculum_id ? toMaterialForm(initialData).sort_order : "");
  }, [curriculum.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const report = (next) => onBusyChange?.({ uploading: false, saving: false, ...next });

  const submit = async (e) => {
    e.preventDefault();
    if (uploading || saving) return;
    const found = materialErrors(form, type, initialData);
    setErrors(found);
    setMessage("");
    if (Object.keys(found).length) return;

    setSaving(true);
    report({ saving: true });
    try {
      await onSubmit(toMaterialPayload(form, curriculum.id, type, Boolean(initialData)), file);
    } catch (err) {
      fail(err);
    } finally {
      setSaving(false);
      report({});
    }
  };

  const link = typeKey === "VIDEO"
    ? { field: "video_url", label: "Alamat video (YouTube / Vimeo)", placeholder: "https://www.youtube.com/watch?v=..." }
    : typeKey === "LINK"
      ? { field: "external_url", label: "Tautan situs", placeholder: "https://..." }
      : null;

  const info = (
    <Group title="Informasi">
      <Field label="Judul materi" required error={errors.title}>
        <input type="text" maxLength={200} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Contoh: Modul Pecahan Dasar" className={`${INPUT} ${errors.title ? "border-rose-400" : "border-gray-200"}`} />
      </Field>
      <Field label="Deskripsi singkat" error={errors.description}>
        <textarea rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Ringkasan atau poin penting materi" className={`${INPUT} border-gray-200 resize-none`} />
      </Field>
    </Group>
  );

  const content = (
    <Group title={link ? "Tautan" : "Berkas"}>
      {needsFile(type) && (
        <div>
          <FileDropzone
            value={form.file_path}
            onChange={(path, uploaded) => { set("file_path", path); setFile(uploaded ?? null); }}
            onUploadingChange={(busy) => { setUploading(busy); report({ uploading: busy }); }}
            accept={typeKey === "IMAGE" ? ".png,.jpg,.jpeg,.webp" : ".pdf"}
          savedPath={initialData?.file_path}
          onView={() => openMaterialProtectedPreview(initialData)}
          />
          {errors.file_path && <p className="text-xs font-semibold text-rose-600 mt-1">{errors.file_path}</p>}
        </div>
      )}

      {link && (
        <Field label={link.label} required error={errors[link.field]}>
          <input type="url" value={form[link.field]} onChange={(e) => set(link.field, e.target.value)} placeholder={link.placeholder} className={`${INPUT} ${errors[link.field] ? "border-rose-400" : "border-gray-200"}`} />
        </Field>
      )}
    </Group>
  );

  return (
    <form id={formId} onSubmit={submit} noValidate className="space-y-4">
      {!formId && (
        <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
          <button type="button" onClick={onBack} aria-label="Kembali" className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer">
            <ArrowLeft size={18} />
          </button>
          <div>
            <h3 className="text-sm font-black text-gray-950">{curriculum.title}</h3>
            <p className="text-xs text-gray-500">{initialData ? "Ubah" : "Tambah"} {MATERIAL_TYPES[typeKey]?.label}</p>
          </div>
        </div>
      )}

      {message && <p className="text-sm font-semibold text-rose-600" role="alert">{message}</p>}

      {/* Saat mengubah, berkas di atas agar jelas materi mana yang sedang dibuka */}
      {initialData ? content : info}
      {initialData ? info : content}

      <Group title="Pengaturan">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Estimasi belajar (menit)" error={errors.duration_minutes}>
            <input type="number" min={1} value={form.duration_minutes} onChange={(e) => set("duration_minutes", e.target.value)} placeholder="Boleh dikosongkan" className={`${INPUT} ${errors.duration_minutes ? "border-rose-400" : "border-gray-200"}`} />
            {durationHint(form.duration_minutes) && <span className="block text-xs text-gray-500 mt-1">{durationHint(form.duration_minutes)}</span>}
          </Field>
          <Field label="Urutan di bab" error={errors.sort_order}>
            <input type="number" min={1} value={form.sort_order} onChange={(e) => set("sort_order", e.target.value)} placeholder="Otomatis di akhir" className={`${INPUT} ${errors.sort_order ? "border-rose-400" : "border-gray-200"}`} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 cursor-pointer">
          <input type="checkbox" checked={form.is_active} onChange={(e) => set("is_active", e.target.checked)} className="h-4 w-4 accent-blue-600" />
          Tampilkan ke siswa
        </label>
      </Group>

      {!formId && (
        <div className="pt-3 border-t border-gray-100 flex justify-end gap-2">
          <Button variant="secondary" onClick={onBack}>Batal</Button>
          <Button type="submit" loading={saving} disabled={uploading}>{initialData ? "Simpan Perubahan" : "Simpan Materi"}</Button>
        </div>
      )}
    </form>
  );
}

function Group({ title, children }) {
  return (
    <section className="rounded-2xl border border-gray-100 bg-slate-50/60 p-4 space-y-3">
      <h4 className="text-[11px] font-black uppercase tracking-wider text-gray-500">{title}</h4>
      {children}
    </section>
  );
}

function Field({ label, required, error, children }) {
  return (
    <label className="block">
      <span className="text-xs font-bold text-gray-700">{label} {required && <span className="text-rose-600">*</span>}</span>
      {children}
      {error && <span className="block text-xs font-semibold text-rose-600 mt-1">{error}</span>}
    </label>
  );
}
