import { watermarkPositions } from "@/utils/materialPreview";

/** Watermark digambar ke canvas yang sama dengan isi, sehingga tidak bisa dihapus lewat elemen halaman. */
export function drawWatermark(canvas, text) {
  const context = canvas.getContext("2d");
  const size = Math.max(12, Math.round(canvas.width / 45));

  context.save();
  context.font = `bold ${size}px sans-serif`;
  context.fillStyle = "rgba(15, 23, 42, 0.14)";
  const stepX = context.measureText(text).width + size * 3;
  for (const { x, y } of watermarkPositions(canvas.width, canvas.height, stepX, size * 9)) {
    context.save();
    context.translate(x, y);
    context.rotate(-Math.PI / 10);
    context.fillText(text, 0, 0);
    context.restore();
  }
  context.restore();
}
