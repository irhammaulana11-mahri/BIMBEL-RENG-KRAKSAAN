import { useEffect, useRef, useState } from "react";
import { renderScale } from "@/utils/materialPreview";
import { drawWatermark } from "./watermark";

export default function ImageDocument({ blob, width, watermark }) {
  const canvas = useRef(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    createImageBitmap(blob)
      .then((image) => {
        if (cancelled) return;
        const target = canvas.current;
        // Gambar kecil tidak diperbesar melebihi ukuran aslinya
        const scale = Math.min(renderScale(image.width, width, window.devicePixelRatio), 1);
        target.width = image.width * scale;
        target.height = image.height * scale;
        target.getContext("2d").drawImage(image, 0, 0, target.width, target.height);
        drawWatermark(target, watermark);
        image.close();
      })
      .catch(() => !cancelled && setError("Gambar tidak dapat dibaca."));

    return () => {
      cancelled = true;
    };
  }, [blob, width, watermark]);

  if (error) return <p className="text-sm font-bold text-red-400 text-center py-10">{error}</p>;

  return <canvas ref={canvas} className="block mx-auto w-full max-w-[900px] bg-white shadow-lg" />;
}
