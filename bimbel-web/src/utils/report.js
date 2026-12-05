import { getApiErrorMessage } from "./apiError";

/** Tambahan kalimat konfirmasi terbit bila ada suntingan yang belum disimpan. */
export const publishWarning = ({ note = false, recommendation = false }) => {
  const unsaved = [note && "catatan umum", recommendation && "rekomendasi"].filter(Boolean);
  return unsaved.length ? ` Perubahan ${unsaved.join(" dan ")} yang belum disimpan akan diabaikan.` : "";
};

/** Rekomendasi tanpa satu pun isian tidak perlu ditampilkan. */
export const hasRecommendation = (recommendation) =>
  Object.values(recommendation ?? {}).some((value) => value?.length > 0);

export const recommendationDisclaimer = (fromAi) =>
  fromAi
    ? "Disusun dengan bantuan AI berdasarkan kehadiran, nilai ujian, dan catatan tentor, lalu ditinjau pihak bimbel. Bukan diagnosis psikologis."
    : "Disusun oleh pihak bimbel. Bukan diagnosis psikologis.";

/** Habis waktu (web atau Cloudflare) belum tentu gagal: server tetap menyelesaikan dan menyimpan hasilnya. */
export const generateErrorMessage = (error) => {
  if (error?.code === "ECONNABORTED" || [504, 524].includes(error?.response?.status)) {
    return "Penyusunan memakan waktu lebih lama. Tutup lalu buka kembali detail rapor beberapa menit lagi untuk melihat hasilnya.";
  }
  return getApiErrorMessage(error, "Gagal menyusun rekomendasi.");
};
