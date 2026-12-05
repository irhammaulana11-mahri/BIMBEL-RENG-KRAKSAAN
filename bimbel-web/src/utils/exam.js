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

// Cakupan "ambil soal lama": mapel yang dipilih menentukan jenjang & tingkatnya
function resolveImportScope(subjects, scope) {
  const subject = subjects.find((s) => s.id === scope.subject_id);
  return {
    education_level: subject ? subject.education_level || "" : scope.education_level || "",
    education_level_id: subject ? subject.education_level_id || "" : scope.education_level_id || "",
    subject_id: scope.subject_id || "",
  };
}

/** Pilihan dropdown jenjang, tingkat, mapel; urutan mengikuti data API. */
export function importScopeChoices(subjects, scope) {
  const value = resolveImportScope(subjects, scope);
  const inLevel = subjects.filter((s) => !value.education_level || s.education_level === value.education_level);
  const grades = new Map(inLevel.filter((s) => s.education_level_id).map((s) => [s.education_level_id, s.level_name]));

  return {
    value,
    levels: [...new Set(subjects.map((s) => s.education_level).filter(Boolean))],
    grades: [...grades].map(([id, name]) => ({ id, name })),
    subjects: inLevel
      .filter((s) => !value.education_level_id || s.education_level_id === value.education_level_id)
      .map((s) => ({ id: s.id, name: value.education_level_id || !s.level_name ? s.name : `${s.name} · ${s.level_name}` })),
  };
}

/** Cakupan baru setelah satu dropdown diubah; pilihan di bawahnya dikosongkan. */
export function pickImportScope(subjects, scope, field, chosen) {
  const current = resolveImportScope(subjects, scope);

  if (field === "education_level") return { education_level: chosen, education_level_id: "", subject_id: "" };
  if (field === "education_level_id") {
    const match = subjects.find((s) => s.education_level_id === chosen);
    return { education_level: match?.education_level ?? current.education_level, education_level_id: chosen, subject_id: "" };
  }
  return chosen ? resolveImportScope(subjects, { subject_id: chosen }) : { ...current, subject_id: "" };
}

/** Saring daftar "belum mengumpulkan": judul cocok menampilkan semua siswanya, selain itu hanya nama yang cocok. */
export const filterNotSubmitted = (groups, keyword) => {
  const q = keyword.trim().toLowerCase();
  if (!q) return groups;
  return groups
    .map((g) => (g.exam_title.toLowerCase().includes(q) ? g : { ...g, students: g.students.filter((s) => s.student_name.toLowerCase().includes(q)) }))
    .filter((g) => g.students.length > 0);
};
