// Logika tampilan absensi (Admin, tentor, orang tua, siswa)

export const STUDENT_STATUSES = ["HADIR", "IZIN", "SAKIT", "ALPA"];
export const STATUS_TEXT = { HADIR: "Hadir", IZIN: "Izin", SAKIT: "Sakit", ALPA: "Alpa", BELUM: "Belum diisi", "BELUM ABSEN": "Belum absen" };

export const STATUS_TONE = {
  HADIR: "bg-emerald-50 text-emerald-700",
  IZIN: "bg-blue-50 text-blue-700",
  SAKIT: "bg-amber-50 text-amber-700",
  ALPA: "bg-rose-50 text-rose-700",
};
export const statusTone = (status) => STATUS_TONE[status] || "bg-gray-100 text-gray-600";

/** Keadaan sesi untuk ditampilkan; yang lewat tanpa pernah dimulai disebut terpisah. */
export function sessionState(row) {
  if (row.session_status === "CANCELLED") return { label: "Dibatalkan", className: "bg-gray-100 text-gray-500" };
  if (row.session_status === "COMPLETED") return { label: "Selesai", className: "bg-emerald-50 text-emerald-700" };
  if (row.session_status === "IN_PROGRESS") return { label: "Berlangsung", className: "bg-blue-50 text-blue-700" };
  if (row.is_upcoming) return { label: "Akan datang", className: "bg-slate-100 text-slate-600" };
  return { label: "Belum dimulai", className: "bg-amber-50 text-amber-700" };
}

/** Ringkasan kehadiran tentor; sesi batal dan yang belum waktunya tidak dihitung. */
export function tentorSummary(rows) {
  const held = rows.filter((r) => r.session_status !== "CANCELLED" && !r.is_upcoming);
  const present = held.filter((r) => r.attendance_status === "HADIR");

  return {
    held: held.length,
    present: present.length,
    late: present.filter((r) => r.late_minutes > 0).length,
    missing: held.filter((r) => r.attendance_status === "BELUM ABSEN").length,
    minutes: present.reduce((sum, r) => sum + (r.teaching_minutes || 0), 0),
  };
}

export function countStatuses(statuses) {
  const count = Object.fromEntries(STUDENT_STATUSES.map((s) => [s, 0]));
  statuses.forEach((s) => { if (s in count) count[s] += 1; });
  return { ...count, total: STUDENT_STATUSES.reduce((sum, s) => sum + count[s], 0) };
}

const changed = (student, data, notes) =>
  (data[student.id] ?? "BELUM") !== (student.attendance_status || "BELUM") || (notes[student.id] ?? "") !== (student.note || "");

export const hasUnsaved = (students, data, notes) => students.some((s) => changed(s, data, notes));

/** Muat ulang data tanpa membuang pilihan yang belum disimpan. previous: data server sebelumnya. */
export function mergeDraft(previous, students, data, notes) {
  const dirty = new Set(previous.filter((s) => changed(s, data, notes)).map((s) => s.id));

  return {
    data: Object.fromEntries(students.map((s) => [s.id, dirty.has(s.id) ? data[s.id] : s.attendance_status || "BELUM"])),
    notes: Object.fromEntries(students.map((s) => [s.id, dirty.has(s.id) ? notes[s.id] : s.note || ""])),
  };
}

/** Rekap per anak dari daftar sesi portal orang tua; anak tanpa absensi pada rentang itu tidak ditampilkan. */
export function recapByChild(sessions) {
  const children = new Map();
  sessions.forEach((s) => (s.children || []).forEach((c) => {
    const entry = children.get(c.id) || { id: c.id, name: c.name, statuses: [] };
    entry.statuses.push(c.attendance_status);
    children.set(c.id, entry);
  }));

  return [...children.values()]
    .map(({ id, name, statuses }) => ({ id, name, ...countStatuses(statuses) }))
    .filter((c) => c.total > 0);
}

export function shortDuration(minutes) {
  const hours = Math.floor((minutes || 0) / 60);
  const rest = (minutes || 0) % 60;
  if (!hours) return `${rest}m`;
  return rest ? `${hours}j ${rest}m` : `${hours}j`;
}

/** Ringkasan satu periode untuk Admin; sesi batal dan yang belum waktunya tidak ikut dihitung. */
export function periodSummary(rows) {
  const held = rows.filter((r) => r.session_status !== "CANCELLED" && !r.is_upcoming);
  const sum = (list, value) => list.reduce((total, r) => total + value(r), 0);
  const studentsFilled = sum(held, (r) => r.students_filled || 0);
  const studentsPresent = sum(held, (r) => Math.min(r.present_count || 0, r.students_filled || 0));
  const present = held.filter((r) => r.attendance_status === "HADIR");
  const late = present.filter((r) => r.late_minutes > 0);

  return {
    total: rows.length,
    held: held.length,
    cancelled: rows.filter((r) => r.session_status === "CANCELLED").length,
    studentsPresent,
    studentsFilled,
    // Yang belum diisi tidak dianggap alpa
    studentRate: studentsFilled ? Math.round((studentsPresent / studentsFilled) * 100) : null,
    tentorPresent: present.length,
    lateCount: late.length,
    lateMinutes: sum(late, (r) => r.late_minutes),
  };
}
