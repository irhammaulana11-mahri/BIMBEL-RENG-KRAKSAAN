import { formatDateId, formatRupiah } from "./format";

/** Total uang yang benar-benar diterima: pembayaran yang dibatalkan (reversal) tidak dihitung. */
export const paidTotal = (payments) =>
  payments.filter((p) => p.status === "CONFIRMED" && !p.reversed).reduce((sum, p) => sum + p.total_amount, 0);

/** Jatuh tempo bawaan generate: tanggal 10 periode; bila sudah lewat, 7 hari dari hari ini. */
export const defaultDueDate = (period, today) => {
  const tenth = `${period}-10`;
  if (tenth >= today) return tenth;
  const [year, month, day] = today.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + 7)).toISOString().slice(0, 10);
};

const OPEN = ["UNPAID", "PARTIAL"];
const days = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);

/** Keterangan jatuh tempo satu tagihan; tone: overdue | soon (≤ 3 hari, sama dengan pengingat) | normal. */
export const dueLabel = (bill, today) => {
  const left = days(today, bill.due_date);
  if (OPEN.includes(bill.status) && left <= 3) {
    if (left < 0) return { text: `Lewat ${-left} hari`, tone: "overdue" };
    return { text: left === 0 ? "Jatuh tempo hari ini" : `Jatuh tempo ${left} hari lagi`, tone: "soon" };
  }
  return { text: `Jatuh tempo ${formatDateId(bill.due_date)}`, tone: "normal" };
};

/** Belum lunas dulu (paling lama jatuh tempo di atas), lalu riwayat dari yang terbaru. */
export const sortBills = (bills) =>
  [...bills].sort((a, b) => {
    const aOpen = OPEN.includes(a.status);
    if (aOpen !== OPEN.includes(b.status)) return aOpen ? -1 : 1;
    return aOpen ? a.due_date.localeCompare(b.due_date) : b.due_date.localeCompare(a.due_date);
  });

/** Alasan penolakan bila kiriman terakhir ditolak dan belum diganti; payments sudah urut terbaru dulu. */
export const lastRejection = (bill) => {
  const last = bill.payments?.[0];
  return OPEN.includes(bill.status) && !bill.has_pending_payment && last?.status === "REJECTED" ? last.reject_reason : null;
};

export const amountMatch = (amount, remaining) => {
  if (remaining === null || remaining === undefined) return null;
  const gap = amount - remaining;
  if (gap === 0) return { tone: "match", text: "Sama dengan sisa tagihan" };
  return gap < 0
    ? { tone: "less", text: `Sebagian: kurang ${formatRupiah(-gap)} dari sisa` }
    : { tone: "more", text: `Melebihi sisa ${formatRupiah(gap)}` };
};

/** Bukti menunggu berikutnya setelah yang sedang dibuka. */
export const nextInQueue = (rows, currentId) => {
  const at = rows.findIndex((r) => r.id === currentId);
  const ordered = [...rows.slice(at + 1), ...rows.slice(0, Math.max(at, 0))];
  return ordered.find((r) => r.status === "PENDING" && r.id !== currentId) ?? null;
};
