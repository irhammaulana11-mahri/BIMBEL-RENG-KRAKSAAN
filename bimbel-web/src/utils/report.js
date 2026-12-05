/** Tambahan kalimat konfirmasi terbit bila ada suntingan yang belum disimpan. */
export const publishWarning = (unsaved) => (unsaved ? " Perubahan yang belum disimpan akan diabaikan." : "");

/** Rekomendasi tanpa satu pun isian tidak perlu ditampilkan. */
export const hasRecommendation = (recommendation) =>
  Object.values(recommendation ?? {}).some((value) => value?.length > 0);

export const recommendationDisclaimer = (fromAi) =>
  fromAi
    ? "Disusun dengan bantuan AI berdasarkan kehadiran, nilai ujian, dan catatan tentor, lalu ditinjau pihak bimbel. Bukan diagnosis psikologis."
    : "Disusun oleh bimbel. Bukan diagnosis psikologis.";

const TEXT_FIELDS = ["summary", "developmental_note"];
const LIST_FIELDS = ["strengths", "growth_areas", "learning_recommendations", "parent_tips"];
const TEMPLATE_FIELDS = ["learning_recommendations", "parent_tips", "developmental_note"];
const asText = (value) => (Array.isArray(value) ? value.join("\n") : value || "");

/** Rekomendasi dari API menjadi isian teks (daftar = satu butir per baris). */
export const recommendationForm = (value) =>
  Object.fromEntries([...TEXT_FIELDS, ...LIST_FIELDS].map((key) => [key, asText(value?.[key])]));

export const recommendationPayload = (form) => ({
  ...Object.fromEntries(TEXT_FIELDS.map((key) => [key, form[key].trim()])),
  ...Object.fromEntries(LIST_FIELDS.map((key) => [key, form[key].split("\n").map((line) => line.trim()).filter(Boolean)])),
});

/** Template tumbuh kembang hanya mengisi bagian yang bergantung usia. */
export const applyTemplate = (form, template) => ({
  ...form,
  ...Object.fromEntries(TEMPLATE_FIELDS.map((key) => [key, asText(template[key])])),
});

export const templateOverwrites = (form, template) =>
  TEMPLATE_FIELDS.some((key) => form[key].trim() !== "" && form[key].trim() !== asText(template[key]));

/** "2026-12-02" (boleh diikuti jam) menjadi "2 Des 2026". */
export const reportDate = (value) =>
  value ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "-";

/** Kekurangan satu rapor draft pada daftar Admin. */
export const completenessLabels = (row) => {
  if (row.status === "PUBLISHED") return [];
  if (!row.has_data) return ["Belum ada data"];
  return [
    row.pending_exams > 0 && `${row.pending_exams} essay belum dinilai`,
    row.not_recorded > 0 && `${row.not_recorded} sesi belum diabsen`,
    row.notes_missing > 0 && `${row.notes_missing} catatan tentor belum diisi`,
  ].filter(Boolean);
};

/** Isi konfirmasi "terbitkan semua": berapa terbit, apa yang kurang, berapa dilewati. */
export const publishSummary = (rows, ongoing = false) => {
  const drafts = rows.filter((r) => r.status !== "PUBLISHED");
  const ready = drafts.filter((r) => r.has_data);
  const count = (field) => ready.filter((r) => r[field] > 0).length;
  const missing = [
    [count("pending_exams"), "menunggu nilai essay"],
    [count("not_recorded"), "absensi belum dicatat"],
    [count("notes_missing"), "catatan tentor kurang"],
  ].filter(([total]) => total > 0).map(([total, text]) => `${total} ${text}`);
  const empty = drafts.length - ready.length;

  return [
    `${ready.length} rapor akan diterbitkan.`,
    missing.length && `Belum lengkap: ${missing.join(", ")}.`,
    empty && `${empty} tanpa data akan dilewati.`,
    ongoing && "Semester belum berakhir, angka akan dibekukan sampai hari ini.",
  ].filter(Boolean).join(" ");
};

/** Setelah muat ulang karena menyimpan satu kelas-mapel, ketikan kelas lain tidak boleh hilang. */
export const mergeDrafts = (drafts, previous, next, savedKey) => {
  const saved = Object.fromEntries(
    previous.flatMap((g) => g.students.map((s) => [`${g.class_id}|${g.subject_id}|${s.student_id}`, s.note || ""]))
  );

  return Object.fromEntries(next.map((g) => {
    const key = `${g.class_id}|${g.subject_id}`;
    return [key, Object.fromEntries(g.students.map((s) => {
      const typed = drafts[key]?.[s.student_id];
      const unsaved = key !== savedKey && typed !== undefined && typed !== saved[`${key}|${s.student_id}`];
      return [s.student_id, unsaved ? typed : s.note || ""];
    }))];
  }));
};

/** Tab rapor orang tua & siswa dari alamat halaman; Arsip hanya bila ada isinya. */
export const portalTab = (value, hasArchive) =>
  value === "semester" || (value === "archive" && hasArchive) ? value : "recap";

/** Pilihan saringan bertingkat dari daftar kelas milik API: jenjang → kelas → mata pelajaran. */
export const classFilterOptions = (classes, { education_level, class_id }) => ({
  levels: [...new Set(classes.map((c) => c.education_level).filter(Boolean))].sort(),
  classes: education_level ? classes.filter((c) => c.education_level === education_level) : classes,
  subjects: classes.find((c) => c.id === class_id)?.subjects ?? [],
});

/** Mengubah satu saringan; pilihan di bawahnya dikosongkan agar tidak tertinggal. */
export const changeFilter = (filters, key, value) => ({
  ...filters,
  [key]: value,
  ...(key === "education_level" && { class_id: "", subject_id: "" }),
  ...(key === "class_id" && { subject_id: "" }),
});

/** Sesi yang absensinya tercatat; rapor yang dibekukan sebelum aturan ini tidak menyimpannya. */
export const recordedSessions = (row) => row.recorded_sessions ?? row.recorded ?? row.held_sessions ?? row.held ?? 0;

/** Sesi yang belum dicatat tidak dianggap tidak hadir, jadi ditulis terpisah. */
export const attendanceText = (row) => {
  const held = row.held_sessions ?? row.held ?? 0;
  const recorded = recordedSessions(row);
  if (!held) return "Belum ada sesi";
  if (!recorded) return `Absensi belum dicatat (${held} sesi)`;
  const missing = held - recorded;
  return `Hadir ${row.hadir} dari ${recorded} sesi${missing > 0 ? ` • ${missing} belum dicatat` : ""}`;
};

/** Rata-rata ujian yang sudah dinilai dalam persen, karena skala tiap ujian berbeda. */
export const averagePercent = (results) => {
  const graded = results.filter((r) => r.status === "GRADED");
  if (!graded.length) return null;
  const total = graded.reduce((sum, r) => sum + (Number(r.score) / (r.total_score || 100)) * 100, 0);
  return Math.round((total / graded.length) * 10) / 10;
};
