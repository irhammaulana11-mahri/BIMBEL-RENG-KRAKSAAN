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
