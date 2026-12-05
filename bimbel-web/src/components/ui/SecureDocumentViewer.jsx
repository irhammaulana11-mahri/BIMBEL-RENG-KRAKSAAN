import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ShieldAlert, Lock, ArrowLeft } from "lucide-react";
import ImageDocument from "@/components/material-viewer/ImageDocument";
import PdfDocument from "@/components/material-viewer/PdfDocument";
import useAuth from "@/hooks/useAuth";
import { fetchMaterialFile } from "@/services/academic/materialService";
import { getApiErrorMessage } from "@/utils/apiError";
import { isBlockedShortcut, previewKind, watermarkText } from "@/utils/materialPreview";

/**
 * Penampil materi: isi digambar ke canvas bersama watermark akun yang login.
 * Ini mempersulit penyalinan, bukan mencegah tangkapan layar.
 */
export default function DocumentPreviewPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const materialId = searchParams.get("material");
  const title = searchParams.get("title") || "Materi Pembelajaran";

  const [accessTime] = useState(() => new Date().toLocaleString("id-ID"));
  const [width] = useState(() => window.innerWidth - 32);
  const [blob, setBlob] = useState(null); // berkas diambil dengan token login, tidak ada URL publik
  const [loadError, setLoadError] = useState("");
  const watermark = watermarkText(user, accessTime);

  useEffect(() => {
    if (!materialId) return;
    let cancelled = false;
    fetchMaterialFile(materialId)
      .then((res) => !cancelled && setBlob(res.data))
      .catch(async (err) => {
        // Respons error berupa blob; baca pesannya
        let message = getApiErrorMessage(err, "Berkas tidak dapat dibuka.");
        try { message = JSON.parse(await err.response.data.text()).message || message; } catch { /* abaikan */ }
        if (!cancelled) setLoadError(message);
      });
    return () => { cancelled = true; };
  }, [materialId]);

  useEffect(() => {
    const block = (e) => e.preventDefault();
    const blockKeys = (e) => isBlockedShortcut(e) && e.preventDefault();
    const events = ["contextmenu", "dragstart", "drop", "selectstart", "copy", "cut"];

    events.forEach((name) => window.addEventListener(name, block));
    window.addEventListener("keydown", blockKeys);
    return () => {
      events.forEach((name) => window.removeEventListener(name, block));
      window.removeEventListener("keydown", blockKeys);
    };
  }, []);

  if (!materialId || loadError) return <Notice className="text-red-400 font-bold">{loadError || "Materi tidak ditemukan."}</Notice>;
  if (!blob) return <Notice className="text-slate-300 font-bold animate-pulse">Memuat materi...</Notice>;

  const kind = previewKind(blob.type);

  return (
    <div className="flex flex-col h-screen bg-slate-950 select-none print:hidden">
      <style>{`@media print { body { display: none !important; } }`}</style>

      <header className="px-4 sm:px-6 py-3 bg-slate-900 border-b border-slate-800 text-white flex items-center gap-3 shrink-0">
        <button type="button" onClick={() => window.close()} aria-label="Tutup tab" title="Tutup tab" className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl cursor-pointer">
          <ArrowLeft size={18} />
        </button>
        <div className="p-2 bg-amber-500/10 text-amber-400 rounded-xl"><Lock size={18} /></div>
        <div className="min-w-0">
          <h1 className="text-sm font-black truncate">{title}</h1>
          <p className="text-xs text-amber-400 font-semibold flex items-center gap-1">
            <ShieldAlert size={12} className="shrink-0" /> Hanya untuk {user?.name || user?.email}. Dilarang menyalin atau menyebarkan.
          </p>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 space-y-4">
        {kind === "pdf" && <PdfDocument blob={blob} width={width} watermark={watermark} />}
        {kind === "image" && <ImageDocument blob={blob} width={width} watermark={watermark} />}
        {kind === "video" && <Video blob={blob} watermark={watermark} />}
        {kind === "other" && (
          <p className="text-sm text-slate-300 max-w-md mx-auto text-center py-10">
            Format berkas ini tidak dapat ditampilkan. Minta Admin mengunggah versi PDF dari materi ini.
          </p>
        )}
      </main>
    </div>
  );
}

function Notice({ className, children }) {
  return <div className={`flex h-screen items-center justify-center bg-slate-900 text-sm p-6 text-center ${className}`}>{children}</div>;
}

/** Berkas video lama (unggahan baru tidak menerima video). */
function Video({ blob, watermark }) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  return (
    <div className="relative max-w-[900px] mx-auto">
      {url && <video src={url} controls controlsList="nodownload noremoteplayback" disablePictureInPicture className="w-full" />}
      <p className="absolute inset-x-0 top-1/3 text-center text-sm font-bold text-white/30 pointer-events-none -rotate-12">{watermark}</p>
    </div>
  );
}
