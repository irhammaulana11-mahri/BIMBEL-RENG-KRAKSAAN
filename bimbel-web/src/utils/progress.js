/** Hitungan tampilan perkembangan: grafik enam bulan, pilihan anak/kelas, dan catatan tentor. */

export const shiftPeriod = (period, delta) => {
  const [year, month] = period.split("-").map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

/** Grafik tidak ikut bergeser saat batangnya diklik; baru mundur bila bulan terpilih di luar jendela. */
export const trendEndPeriod = (selected, current) => (selected >= shiftPeriod(current, -5) ? current : selected);

/** Tinggi batang dalam persen. Tanpa data = tidak digambar; nol tetap tampak sebagai garis tipis. */
export const barHeight = (value) => (value === null || value === undefined ? 0 : Math.min(100, Math.max(2, Number(value))));

export const scoreChange = (current, previous) =>
  current === null || current === undefined || previous === null || previous === undefined
    ? null
    : Math.round((current - previous) * 10) / 10;

const unique = (rows, idKey, nameKey) =>
  [...new Map(rows.map((r) => [r[idKey], { id: r[idKey], name: r[nameKey] }])).values()];

export const studentChoices = (rows) => unique(rows, "student_id", "student_name");

export const classChoices = (rows, studentId) => unique(rows.filter((r) => r.student_id === studentId), "class_id", "class_name");

/** Baris rekap yang ditampilkan: sesuai pilihan, kalau tidak ada yang punya data lebih dulu. */
export const pickRecapRow = (rows, studentId, classId) => {
  const mine = rows.filter((r) => !studentId || r.student_id === studentId);
  const pool = mine.length > 0 ? mine : rows;
  return pool.find((r) => r.class_id === classId) ?? pool.find((r) => r.has_data) ?? pool[0] ?? null;
};

const unfilled = (student) => !student.note && !student.locked;

export const noteSummary = (groups) => {
  const students = groups.flatMap((g) => g.students);
  return {
    total: students.length,
    filled: students.filter((s) => s.note).length,
    empty: students.filter(unfilled).length,
  };
};

/** `shown` = siswa yang digambar; `students` tetap lengkap agar ketikan yang tersaring tidak hilang. */
export const visibleNoteGroups = (groups, onlyEmpty) =>
  groups
    .map((g) => ({ ...g, shown: onlyEmpty ? g.students.filter(unfilled) : g.students }))
    .filter((g) => g.shown.length > 0);
