import { lazy, Suspense, useState } from "react";
import { ArrowRight, Pencil } from "lucide-react";
import { previewKind } from "@/utils/materialPreview";
import { reviewItems } from "@/utils/material";

// Dimuat saat dipakai: pustaka PDF besar
const PdfDocument = lazy(() => import("@/components/material-viewer/PdfDocument"));
const ImageDocument = lazy(() => import("@/components/material-viewer/ImageDocument"));

/**
 * Langkah terakhir sebelum disimpan, beserta isi berkas yang baru diunggah.
 * changes (saat mengubah materi): hanya isian yang berbeda; tanpa itu seluruh data materi baru.
 */
export default function MaterialReview({ draft, place, changes, onEdit, onMove }) {
  const { payload, file } = draft;
  const [width] = useState(() => Math.min(window.innerWidth - 96, 600));
  const kind = file ? previewKind(file.type) : null;

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-500">
        {!changes ? "Periksa dulu. Materi baru tersimpan setelah Anda menekan tombol simpan."
          : changes.length ? "Hanya bagian berikut yang berubah." : "Belum ada perubahan."}
      </p>

      <div className="flex flex-wrap gap-4">
        {!changes && <EditButton onClick={() => onEdit(1)}>Ubah mapel & bab</EditButton>}
        {!changes && <EditButton onClick={() => onEdit(2)}>Ubah jenis</EditButton>}
        <EditButton onClick={() => onEdit(3)}>Ubah isi</EditButton>
        {changes && <EditButton onClick={onMove}>Pindahkan bab</EditButton>}
      </div>

      {(!changes || changes.length > 0) && (
        <dl className="rounded-2xl border border-gray-100 bg-slate-50/60 divide-y divide-gray-100">
          {(changes ?? reviewItems(payload, place, file?.name)).map(({ label, value, from, to }) => (
            <div key={label} className="flex gap-3 px-4 py-2 text-sm">
              <dt className="w-32 shrink-0 text-gray-500">{label}</dt>
              <dd className="flex-1 min-w-0 font-bold text-gray-900 break-words">
                {changes ? (
                  <>
                    <span className="font-medium text-gray-400 line-through">{from}</span>
                    <ArrowRight size={13} className="inline mx-1.5 text-gray-400" aria-label="menjadi" />
                    {to}
                  </>
                ) : label === "Tautan" ? <a href={value} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">{value}</a> : value}
              </dd>
            </div>
          ))}
        </dl>
      )}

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
