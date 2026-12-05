/** Hanya pekerjaan yang benar-benar menunggu. */
export const openActions = (inbox) => inbox.filter((item) => item.count > 0);

/** Keterangan kartu "Harus dibayar" orang tua; null bila tidak ada tagihan terbuka. */
export const dueNote = ({ open_invoices_count: open = 0, overdue_count: overdue = 0, pending_proof_count: pending = 0 }) => {
  if (!open) return null;
  const waiting = pending > 0 && `${pending} bukti sedang diperiksa`;
  // Semua sudah dikirim buktinya: tidak ada lagi yang perlu dibayar sekarang
  if (pending >= open) return { text: waiting, action: "Lihat status", overdue: overdue > 0 };
  const main = overdue > 0 ? `${overdue} dari ${open} tagihan lewat jatuh tempo` : `${open} tagihan belum lunas`;
  return { text: [main, waiting].filter(Boolean).join(" • "), action: "Bayar", overdue: overdue > 0 };
};

/** "Hari ini 15:00", "Besok 15:00", atau "Sen, 7 Des 15:00". Tanggal API sudah WIB. */
export const sessionWhen = (session, today) => {
  const gap = Math.round((Date.parse(session.session_date) - Date.parse(today)) / 86400000);
  const day = gap === 0 ? "Hari ini" : gap === 1 ? "Besok"
    : new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${session.session_date}T00:00:00Z`));
  return `${day} ${session.start_time}`;
};

const ACTIONS = { payments: "Verifikasi", essays: "Nilai", leads: "Hubungi", reschedule: "Tinjau", locations: "Tinjau", registrations: "Tinjau" };

/** Tulisan tombol pada daftar pekerjaan. */
export const actionLabel = (key) => ACTIONS[key] ?? "Lihat";

/** "Rp100rb", "Rp1,5jt": cukup untuk label grafik. */
export const shortRupiah = (value) => {
  const n = Math.abs(Number(value) || 0);
  const [divider, unit] = n >= 1e9 ? [1e9, "M"] : n >= 1e6 ? [1e6, "jt"] : n >= 1e3 ? [1e3, "rb"] : [1, ""];
  const amount = (n / divider).toLocaleString("id-ID", { maximumFractionDigits: 1 });
  return `${value < 0 ? "-" : ""}Rp${amount}${unit}`;
};
