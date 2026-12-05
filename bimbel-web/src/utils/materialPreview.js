/** Logika penampil materi terlindungi (tanpa DOM agar bisa diuji). */

const MAX_WIDTH = 900; // lebar tampilan terbesar sebuah halaman (px CSS)
const MAX_RATIO = 2; // ketajaman di atas ini hanya memboroskan memori

export function previewKind(mime = "") {
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  return "other";
}

export const watermarkText = (user, time) =>
  ["RENG KRAKSAAN", user?.name, user?.email, time].filter(Boolean).join(" · ");

export const isBlockedShortcut = (e) =>
  Boolean(e.ctrlKey || e.metaKey) && ["p", "s", "c", "u", "a"].includes(String(e.key).toLowerCase());

/** Skala dari ukuran asli ke piksel canvas. */
export const renderScale = (pageWidth, containerWidth, pixelRatio = 1) =>
  (Math.min(containerWidth, MAX_WIDTH) / pageWidth) * Math.min(pixelRatio, MAX_RATIO);

/** Titik awal tiap tulisan watermark; baris berselang digeser setengah langkah. */
export function watermarkPositions(width, height, stepX, stepY) {
  const points = [];
  for (let row = 0, y = stepY / 2; y < height + stepY / 2; row++, y += stepY) {
    for (let x = row % 2 ? -stepX / 2 : 0; x < width; x += stepX) points.push({ x, y });
  }
  return points;
}
