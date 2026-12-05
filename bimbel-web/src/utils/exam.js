import { formatDateId } from "./format";

/** Penjelasan untuk siswa mengapa kunci & pembahasan belum tampil; kosong bila sudah terbuka. */
export function reviewNotice({ status, review_locked: locked, review_available_at: availableAt }) {
  if (status !== "GRADED") {
    return "Jawaban Anda sudah diterima. Nilai dan pembahasan akan tampil setelah tentor menilai jawaban essay.";
  }
  if (!locked) return "";
  if (!availableAt) return "Kunci dan pembahasan tampil setelah ujian ditutup.";

  return `Kunci dan pembahasan tampil setelah ujian ditutup (${formatExamTime(availableAt)}).`;
}

/** Konfirmasi aksi aktivitas sesi. Menutup aktivitas ujian ikut mengumpulkan jawaban siswa. */
export function activityConfirmMessage(activity, action, verb) {
  const message = `Anda yakin ingin ${verb} aktivitas ini?`;
  const closesExam = activity?.type === "EXAM" && (action === "complete" || action === "cancel");
  return closesExam ? `${message} Jawaban siswa yang masih mengerjakan ujian akan langsung dikumpulkan.` : message;
}

/** Server tidak menerima jawaban lagi: sudah dikumpulkan, waktu habis, atau percobaannya diulang Admin. */
export function isExamClosed(error) {
  const status = error?.response?.status;
  if (status === 404) return true;
  const message = Object.values(error?.response?.data?.errors || {}).flat().join(" ");
  return status === 422 && /habis|dikumpulkan/i.test(message);
}

/** "2027-03-10 12:00" atau "2027-03-10T12:00" (WIB) -> "10 Mar 2027, 12.00 WIB". */
export function formatExamTime(value) {
  const { date, time } = splitDateTime(value);
  return date ? `${formatDateId(date)}, ${time.replace(":", ".")} WIB` : "-";
}

export function splitDateTime(value) {
  const [date = "", time = ""] = String(value || "").split(/[ T]/);
  return { date, time: time.slice(0, 5) };
}

export function joinDateTime({ date, time }) {
  return date && time ? `${date}T${time}` : "";
}
