// Murid disimpan sebagai teks "SD" + "5A"; API mencocokkannya ke master tingkat (Student::resolveEducationLevelId)
export const LEGACY_LEVEL = "legacy";

const isTk = (level) => String(level?.education_level).toUpperCase() === "TK";
const TK_LETTERS = { 1: "A", 2: "B" };

export function toStudentLevel(levels, levelId, rombel = "", student = {}) {
  const level = levels.find((l) => l.id === levelId);
  if (!level) return { education_level: student.education_level ?? "", grade: student.grade ?? "" };

  if (isTk(level)) return { education_level: level.education_level, grade: TK_LETTERS[level.grade_level] ?? String(level.grade_level) };

  const suffix = rombel.trim().toUpperCase();
  const separator = suffix.length > 1 ? " " : "";

  return { education_level: level.education_level, grade: suffix ? `${level.grade_level}${separator}${suffix}` : String(level.grade_level) };
}

export function fromStudentLevel(levels, student) {
  const grade = String(student.grade ?? "").trim().toUpperCase();
  const [, digits = "", rest = ""] = grade.match(/^(\d*)\s*(.*)$/);
  const number = digits ? Number(digits) : { A: 1, B: 2 }[grade[0]];
  const jenjang = String(student.education_level ?? "").trim().toUpperCase();

  const level =
    levels.find((l) => l.id === student.education_level_id) ??
    levels.find((l) => String(l.education_level).toUpperCase() === jenjang && l.grade_level === number);

  if (!level) return { levelId: jenjang || grade ? LEGACY_LEVEL : "", rombel: "" };

  return { levelId: level.id, rombel: isTk(level) ? "" : rest };
}
