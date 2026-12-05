import { useState, useRef } from "react";
import { Upload, CheckCircle2, Loader2, Eye } from "lucide-react";
import { uploadMaterialFile } from "@/services/academic/materialService";
import { getApiErrorMessage } from "@/utils/apiError";
import { savedFileLabel, uploadError } from "@/utils/material";

// Unggah berkas materi ke penyimpanan privat; value = file_path tersimpan.
// savedPath: berkas milik materi yang sedang diubah; onView membukanya.
export default function FileDropzone({ value, onChange, onUploadingChange, accept = ".pdf,.png,.jpg,.jpeg,.webp", savedPath, onView }) {
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState(null); // null = tidak sedang mengunggah
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const input = useRef(null);

  const upload = async (file) => {
    if (!file || progress !== null) return;
    const rejected = uploadError(file, accept);
    setError(rejected);
    if (rejected) return;

    setProgress(0);
    onUploadingChange?.(true);
    try {
      const response = await uploadMaterialFile(file, setProgress);
      if (response.success) {
        setFileName(file.name);
        onChange(response.data.path, file);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal mengunggah berkas."));
    } finally {
      setProgress(null);
      onUploadingChange?.(false);
    }
  };

  const choose = () => input.current?.click();

  return (
    <div className="space-y-1.5">
      <input
        ref={input}
        type="file"
        accept={accept}
        onChange={(e) => {
          upload(e.target.files?.[0]);
          e.target.value = ""; // berkas yang sama bisa dipilih lagi
        }}
        className="hidden"
      />

      {value && progress === null ? (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-3">
          <CheckCircle2 size={18} className="text-emerald-700 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-emerald-900 truncate">{value === savedPath ? savedFileLabel(value) : fileName || savedFileLabel(value)}</p>
          </div>
          {value === savedPath && onView && (
            <button type="button" onClick={onView} className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline cursor-pointer">
              <Eye size={14} /> Lihat
            </button>
          )}
          {/* Berkas lama tetap dipakai sampai yang baru selesai diunggah */}
          <button type="button" onClick={choose} className="text-xs font-bold text-blue-600 hover:underline cursor-pointer">Ganti berkas</button>
        </div>
      ) : (
        <button
          type="button"
          onClick={choose}
          disabled={progress !== null}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => { e.preventDefault(); setIsDragging(false); upload(e.dataTransfer.files?.[0]); }}
          className={`w-full border-2 border-dashed rounded-2xl p-5 flex flex-col items-center gap-2 text-center cursor-pointer ${
            isDragging ? "border-blue-500 bg-blue-50" : "border-gray-200 bg-slate-50 hover:border-blue-300"
          }`}
        >
          {progress !== null ? (
            <>
              <Loader2 className="w-7 h-7 text-blue-600 animate-spin" />
              <span className="text-sm font-bold text-gray-700">Mengunggah... {progress}%</span>
            </>
          ) : (
            <>
              <Upload size={20} className="text-blue-600" />
              <span className="text-sm font-bold text-gray-800">Seret berkas ke sini, atau <span className="text-blue-600 underline">pilih berkas</span></span>
              <span className="text-xs text-gray-400">{accept.split(",").map((e) => e.slice(1).toUpperCase()).join(", ")} · maks. 20 MB</span>
            </>
          )}
        </button>
      )}
      {savedPath && value !== savedPath && progress === null && (
        <p className="text-xs font-semibold text-amber-700">Berkas lama dihapus permanen saat perubahan disimpan.</p>
      )}
      {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
    </div>
  );
}
