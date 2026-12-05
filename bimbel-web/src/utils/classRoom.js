// Sama dengan ClassRoom::FINISHED_STATUSES di API
const FINISHED_STATUSES = ["SELESAI", "COMPLETED", "ARCHIVED"];
const text = (value) => (value === null || value === undefined ? "" : String(value));

export const isFinishedClass = (item) => FINISHED_STATUSES.includes(item?.status);

export function classStatusLabel(status) {
  if (status === "ARCHIVED") return "Diarsipkan";
  if (status === "DRAFT") return "Draf";
  return FINISHED_STATUSES.includes(status) ? "Selesai" : "Berjalan";
}

export const qualifiedTentors = (tentors, subjectId) =>
  tentors.filter((t) => t.subjects?.some((s) => String(s.id) === String(subjectId)));

function normalizeClassType(type) {
  const value = (type || "REGULER").toUpperCase();
  if (value === "BIMBEL") return "REGULER";
  return value === "RUMAH" ? "PRIVATE" : value;
}

/** Isian form kelas dari detail kelas (GET /admin/classes/{id}); kosong berarti kelas baru. */
export function toClassForm(detail) {
  return {
    code: detail ? text(detail.code) : `CLS-${Math.floor(100 + Math.random() * 900)}`,
    name: text(detail?.name),
    package_id: text(detail?.package_id),
    class_type: detail ? normalizeClassType(detail.class_type) : "",
    education_level: text(detail?.education_level),
    education_level_id: text(detail?.education_level_id),
    meeting_per_month: text(detail?.meeting_per_month),
    duration_minutes: text(detail?.duration_minutes),
    learning_location_id: text(detail?.learning_location_id),
    max_students: detail ? text(detail.max_students) : "10",
    description: text(detail?.description),
    is_active: detail?.is_active ?? true,
    status: detail?.status || "ON_PROGRESS",
    subjects: (detail?.class_subjects || []).map((cs) => ({
      subject_id: cs.subject_id,
      subject_name: cs.subject_name,
      tentor_id: text(cs.tentor_id),
      tentor_name: text(cs.tentor_name),
      meeting_target: cs.meeting_target,
    })),
    student_ids: (detail?.students || []).map((s) => String(s.id)),
    // Bantuan wizard (tidak dikirim): tingkat asal pilihan mapel dan mapel yang dilepas
    subjects_level: text(detail?.education_level_id),
    released_subjects: [],
  };
}

/** Jenis, jenjang, pertemuan, dan durasi mengikuti paket yang dipilih. */
export function applyPackage(form, pkg, levels) {
  if (!pkg) return { ...form, package_id: "" };

  const classType = normalizeClassType(pkg.class_type);
  const jenjang = pkg.education_level || form.education_level;
  const level = levels.find((l) => String(l.id) === form.education_level_id);
  const sameJenjang = level && String(level.education_level).toUpperCase() === String(jenjang).toUpperCase();

  return {
    ...form,
    package_id: String(pkg.id),
    class_type: classType,
    education_level: text(jenjang),
    education_level_id: sameJenjang ? form.education_level_id : "",
    meeting_per_month: text(pkg.meeting_per_month),
    duration_minutes: text(pkg.duration_minutes),
    learning_location_id: classType === "REGULER" ? form.learning_location_id : "",
  };
}

export function toClassPayload(form) {
  const orNull = (value) => (value === "" ? null : value);
  const classType = form.class_type || "REGULER";

  const { subjects_level: _level, released_subjects: _released, ...data } = form;

  return {
    ...data,
    class_type: classType,
    package_id: orNull(form.package_id),
    meeting_per_month: orNull(form.meeting_per_month),
    duration_minutes: orNull(form.duration_minutes),
    learning_location_id: classType === "REGULER" ? orNull(form.learning_location_id) : null,
  };
}

export function studentLimit(form) {
  if (form.class_type === "PRIVATE") return 2;
  return Number(form.max_students) > 0 ? Number(form.max_students) : Infinity;
}

/** Daftar pilihan ditambah yang sudah tersimpan tetapi di luar daftar (ditandai outside). */
export function mergeById(list, saved) {
  const known = new Set(list.map((item) => String(item.id)));
  return [...list, ...saved.filter((item) => !known.has(String(item.id))).map((item) => ({ ...item, outside: true }))];
}

// Langkah wizard: 1 info, 2 mapel, 3 tentor, 4 siswa, 5 ringkasan
const stepOfKey = (key) => {
  if (key.startsWith("student_ids")) return 4;
  if (key.startsWith("subjects")) return key.endsWith("tentor_id") ? 3 : 2;
  return 1;
};

/** Langkah paling awal yang memuat isian salah; null bila tidak ada. */
export function stepOfError(errors) {
  const steps = Object.keys(errors).map(stepOfKey);
  return steps.length ? Math.min(...steps) : null;
}

/** Pemeriksaan sebelum meninggalkan langkah pertama; pemeriksaan penuh tetap di API. */
export function infoStepErrors(form, isNew) {
  const errors = {};
  const empty = (value) => !String(value ?? "").trim();
  if (isNew && empty(form.package_id)) errors.package_id = "Paket belajar wajib dipilih.";
  if (empty(form.code)) errors.code = "Kode kelas wajib diisi.";
  if (empty(form.name)) errors.name = "Nama kelas wajib diisi.";
  if (empty(form.education_level_id)) errors.education_level_id = "Tingkat kelas wajib dipilih.";
  if (form.class_type === "REGULER" && empty(form.learning_location_id)) errors.learning_location_id = "Lokasi wajib dipilih untuk kelas reguler.";
  if (empty(form.max_students)) errors.max_students = "Kapasitas wajib diisi.";
  return errors;
}

export function classWarnings(overview) {
  const warnings = [];
  const missing = overview.subjects.filter((s) => !s.tentor_name).length;
  if (overview.subjects.length === 0) warnings.push("Kelas belum punya mata pelajaran.");
  else if (missing > 0) warnings.push(`${missing} mapel belum punya tentor.`);
  if (overview.schedules.length === 0) warnings.push("Kelas belum dijadwalkan.");
  return warnings;
}

/** Menambahkan mapel yang belum dipilih; pilihan yang sudah ada (beserta tentornya) tidak berubah. */
export function addSubjects(current, rows, meetingPerMonth) {
  const chosen = new Set(current.map((s) => String(s.subject_id)));
  const added = rows
    .filter((row) => !chosen.has(String(row.id)))
    .map((row) => ({ subject_id: row.id, subject_name: row.name, tentor_id: "", tentor_name: "", meeting_target: Number(meetingPerMonth) || null }));

  return [...current, ...added];
}

export function filterByName(rows, term) {
  const needle = term.trim().toLowerCase();
  return needle ? rows.filter((row) => String(row.name).toLowerCase().includes(needle)) : rows;
}

export const tentorCountLabel = (count) => (count > 0 ? `${count} tentor tersedia` : "Belum ada tentor");

const withTentor = (subject, tentor) => ({ ...subject, tentor_id: tentor.id, tentor_name: tentor.name });

/** Mengisi mapel yang masih kosong dan hanya punya satu tentor yang menguasai. */
export const autoAssignTentors = (subjects, tentors) =>
  subjects.map((s) => {
    const options = qualifiedTentors(tentors, s.subject_id);
    return !s.tentor_id && options.length === 1 ? withTentor(s, options[0]) : s;
  });

export function filterTentorRows(subjects, tentors, term) {
  const needle = term.trim().toLowerCase();
  if (!needle) return subjects;

  return subjects.filter((s) =>
    [s.subject_name, ...qualifiedTentors(tentors, s.subject_id).map((t) => t.name)].some((v) => String(v ?? "").toLowerCase().includes(needle))
  );
}

/** "Pilih semua": menambah dari daftar sampai batas kapasitas; pilihan lama tidak dikurangi. */
export function selectUpTo(selectedIds, rows, limit) {
  const result = [...selectedIds];
  for (const row of rows) {
    if (result.length >= limit) break;
    if (!result.includes(String(row.id))) result.push(String(row.id));
  }
  return result;
}

export function filterStudents(rows, term) {
  const needle = term.trim().toLowerCase();
  return needle
    ? rows.filter((s) => [s.full_name, s.nis, s.school_name].some((v) => String(v ?? "").toLowerCase().includes(needle)))
    : rows;
}

const union = (current, extra) => {
  const known = new Set(current.map((s) => String(s.subject_id)));
  return [...current, ...extra.filter((s) => !known.has(String(s.subject_id)))];
};

/** Tingkat diganti: hanya mapel milik tingkat baru yang dipertahankan; sisanya bisa dikembalikan. */
export function releaseSubjects(chosen, released, levelRows) {
  const valid = new Set(levelRows.map((row) => String(row.id)));
  const all = union(chosen, released);

  return {
    subjects: all.filter((s) => valid.has(String(s.subject_id))),
    released_subjects: all.filter((s) => !valid.has(String(s.subject_id))),
  };
}

export const restoreSubjects = (chosen, released) => ({ subjects: union(chosen, released), released_subjects: [] });

/** Penanda siswa terpilih yang tidak sesuai tingkat kelas; sengaja tidak dilepas otomatis. */
export function studentFlag(student, level) {
  if (student.education_level_id && String(student.education_level_id) !== String(level)) return "Beda tingkat";
  return student.outside ? "Di luar daftar" : null;
}
