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
