// Format angka ke Rupiah tanpa desimal, contoh: Rp 310.800
export const formatRupiah = (value) =>
  "Rp " + Math.round(Number(value) || 0).toLocaleString("id-ID");

// "2026-10" -> "Oktober 2026"
export const formatPeriod = (period) => {
  if (!period) return "-";
  const [year, month] = period.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
};

// Periode bulan berjalan (YYYY-MM) menurut waktu perangkat
export const currentPeriod = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

// Tanggal hari ini (YYYY-MM-DD) menurut waktu perangkat, untuk default input date
export const todayDate = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

// Format tanggal ISO / YYYY-MM-DD ke format Indonesia singkat, contoh: "19 Jun 2026"
export const formatDateId = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
};

/** "2026-12-04 08:15" (sudah WIB dari API) → "4 Des 2026 08:15". */
export const formatDateTimeId = (value) => {
  if (!value) return "-";
  const [date, time = ""] = String(value).split(" ");
  return `${formatDateId(date)} ${time}`.trim();
};
