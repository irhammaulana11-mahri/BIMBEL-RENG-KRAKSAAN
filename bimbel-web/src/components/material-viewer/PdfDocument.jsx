import { useEffect, useRef, useState } from "react";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
// ?worker: dibundel menjadi .js (server statis belum tentu mengenal tipe .mjs)
import PdfWorker from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker";
import { renderScale } from "@/utils/materialPreview";
import { drawWatermark } from "./watermark";

const ASSETS = `${import.meta.env.BASE_URL}pdfjs`; // disalin oleh scripts/copy-pdf-assets.mjs
// useWasm mati: CSP situs tidak mengizinkan WebAssembly, jadi dipakai dekoder JavaScript
const OPTIONS = {
  useWasm: false,
  wasmUrl: `${ASSETS}/wasm/`,
  standardFontDataUrl: `${ASSETS}/standard_fonts/`,
  cMapUrl: `${ASSETS}/cmaps/`,
  cMapPacked: true,
};

/** PDF digambar halaman demi halaman ke canvas: tanpa toolbar browser dan tanpa teks yang bisa disalin. */
export default function PdfDocument({ blob, width, watermark }) {
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    let task = null;
    const port = new PdfWorker();
    const worker = new pdfjs.PDFWorker({ port });

    blob
      .arrayBuffer()
      .then((data) => {
        if (cancelled) return null;
        task = pdfjs.getDocument({ data, worker, ...OPTIONS });
        return task.promise;
      })
      .then((loaded) => !cancelled && loaded && setDoc(loaded))
      .catch(() => !cancelled && setError("PDF tidak dapat dibaca."));

    return () => {
      cancelled = true;
      setDoc(null);
      task?.destroy();
      worker.destroy();
      port.terminate();
    };
  }, [blob]);

  if (error) return <p className="text-sm font-bold text-red-400 text-center py-10">{error}</p>;
  if (!doc) return <p className="text-sm text-slate-300 text-center py-10 animate-pulse">Menyiapkan halaman...</p>;

  return Array.from({ length: doc.numPages }, (_, i) => (
    <PdfPage key={i} doc={doc} number={i + 1} width={width} watermark={watermark} />
  ));
}

/** Digambar saat mendekati layar agar dokumen panjang tidak menghabiskan memori sekaligus. */
function PdfPage({ doc, number, width, watermark }) {
  const holder = useRef(null);
  const canvas = useRef(null);
  const [visible, setVisible] = useState(number <= 2);

  useEffect(() => {
    if (visible) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setVisible(true), { rootMargin: "800px" });
    observer.observe(holder.current);
    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let task = null;
    let cancelled = false;

    doc.getPage(number).then((page) => {
      if (cancelled) return;
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: renderScale(base.width, width, window.devicePixelRatio) });
      const target = canvas.current;
      target.width = viewport.width;
      target.height = viewport.height;
      task = page.render({ canvas: target, viewport });
      task.promise.then(() => drawWatermark(target, watermark)).catch(() => {});
    });

    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [visible, doc, number, width, watermark]);

  return (
    <div ref={holder} className="w-full max-w-[900px] mx-auto bg-white shadow-lg" style={visible ? undefined : { aspectRatio: "1 / 1.414" }}>
      <canvas ref={canvas} className="block w-full" aria-label={`Halaman ${number} dari ${doc.numPages}`} />
    </div>
  );
}
