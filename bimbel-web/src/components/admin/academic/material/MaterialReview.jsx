import { lazy, Suspense, useState } from "react";
import { Eye, Pencil } from "lucide-react";
import { openMaterialProtectedPreview } from "@/services/academic/materialService";
import { previewKind } from "@/utils/materialPreview";
import { reviewItems } from "@/utils/material";

// Dimuat saat dipakai: pustaka PDF besar
const PdfDocument = lazy(() => import("@/components/material-viewer/PdfDocument"));
const ImageDocument = lazy(() => import("@/components/material-viewer/ImageDocument"));

/** Langkah terakhir: data materi dan isi berkas yang diunggah, sebelum disimpan. */
export default function MaterialReview({ draft, place, saved, onEdit, canChangePlace }) {
  const { payload, file } = draft;
  const [width] = useState(() => Math.min(window.innerWidth - 96, 600));
  const kind = file ? previewKind(file.type) : null;
  const unchanged = saved?.file_path && saved.file_path === payload.file_path;

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-500">Periksa dulu. Materi baru tersimpan setelah Anda menekan tombol simpan.</p>

      <div className="flex flex-wrap gap-4">
        {canChangePlace && <EditButton onClick={() => onEdit(1)}>Ubah mapel & bab</EditButton>}
        {canChangePlace && <EditButton onClick={() => onEdit(2)}>Ubah jenis</EditButton>}
        <EditButton onClick={() => onEdit(3)}>Ubah isi</EditButton>
      </div>

      <dl className="rounded-2xl border border-gray-100 bg-slate-50/60 divide-y divide-gray-100">
        {reviewItems(payload, place, file?.name).map(({ label, value }) => (
          <div key={label} className="flex gap-3 px-4 py-2 text-sm">
            <dt className="w-32 shrink-0 text-gray-500">{label}</dt>
            <dd className="flex-1 min-w-0 font-bold text-gray-900 break-words">
              {label === "Tautan" ? <a href={value} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">{value}</a> : value}
            </dd>
          </div>
        ))}
      </dl>

      {payload.file_path && kind && (
        <div>
          <p className="text-xs font-bold text-gray-700 mb-1.5">Isi berkas (watermark seperti yang dilihat siswa ditambahkan saat dibuka)</p>
          <div className="max-h-72 overflow-y-auto rounded-2xl bg-slate-800 p-3 space-y-3">
            <Suspense fallback={<p className="py-6 text-center text-sm text-slate-300">Menyiapkan pratinjau...</p>}>
              {kind === "pdf" && <PdfDocument blob={file} width={width} watermark="PRATINJAU" />}
              {kind === "image" && <ImageDocument blob={file} width={width} watermark="PRATINJAU" />}
            </Suspense>
          </div>
        </div>
      )}

      {unchanged && !file && (
        <button type="button" onClick={() => openMaterialProtectedPreview(saved)} className="inline-flex items-center gap-1 text-sm font-bold text-blue-600 hover:underline cursor-pointer">
          <Eye size={14} /> Lihat berkas tersimpan
        </button>
      )}
    </div>
  );
}

function EditButton({ onClick, children }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline cursor-pointer">
      <Pencil size={12} /> {children}
    </button>
  );
}
