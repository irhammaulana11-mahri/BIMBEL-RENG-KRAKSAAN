import { formatRupiah } from "./format";

const RELATIONSHIP = { orang_tua: "Orang Tua", ayah: "Ayah", ibu: "Ibu", wali: "Wali" };

export const relationshipLabel = (value) => RELATIONSHIP[value] || value || "Wali Murid";

/** Nomor lokal "08..." -> tautan WhatsApp berkode negara; null bila nomor kosong. */
export function whatsappLink(phone) {
  const digits = String(phone ?? "").replace(/\D/g, "");
  return digits ? `https://wa.me/${digits.replace(/^0/, "62")}` : null;
}

export function billingSummary({ total_count, open_count, outstanding }) {
  if (outstanding > 0) return { value: formatRupiah(outstanding), hint: `${open_count} tagihan terbuka`, due: true };
  if (!total_count) return { value: "Belum ada", hint: "Belum pernah ditagih", due: false };
  return { value: "Lunas", hint: `${total_count} tagihan`, due: false };
}

export const formatScore = (value) => (value === null || value === undefined ? "-" : Number(value).toLocaleString("id-ID"));

export const monthAttendanceLabel = ({ total, hadir, rate }) =>
  total ? `Bulan ini: ${rate}% (${hadir}/${total})` : "Bulan ini: belum ada";

export const monthExamLabel = ({ count, average }) =>
  count ? `Bulan ini: ${formatScore(average)} (${count} ujian)` : "Bulan ini: belum ada";
