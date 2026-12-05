import { getApiErrorMessage } from "./apiError";

/** Tambahan kalimat konfirmasi terbit bila ada suntingan yang belum disimpan. */
export const publishWarning = ({ note = false, recommendation = false }) => {
  const unsaved = [note && "catatan umum", recommendation && "rekomendasi"].filter(Boolean);
  return unsaved.length ? ` Perubahan ${unsaved.join(" dan ")} yang belum disimpan akan diabaikan.` : "";
};

/** Rekomendasi tanpa satu pun isian tidak perlu ditampilkan. */
export const hasRecommendation = (recommendation) =>
  Object.values(recommendation ?? {}).some((value) => value?.length > 0);

export const recommendationDisclaimer = (fromAi) =>
  fromAi
    ? "Disusun dengan bantuan AI berdasarkan kehadiran, nilai ujian, dan catatan tentor, lalu ditinjau pihak bimbel. Bukan diagnosis psikologis."
    : "Disusun oleh pihak bimbel. Bukan diagnosis psikologis.";

/** Habis waktu (web atau Cloudflare) belum tentu gagal: server tetap menyelesaikan dan menyimpan hasilnya. */
export const generateErrorMessage = (error) => {
  if (error?.code === "ECONNABORTED" || [504, 524].includes(error?.response?.status)) {
    return "Penyusunan memakan waktu lebih lama. Tutup lalu buka kembali detail rapor beberapa menit lagi untuk melihat hasilnya.";
  }
  return getApiErrorMessage(error, "Gagal menyusun rekomendasi.");
};

/** Kekurangan satu rapor draft pada daftar Admin. */
export const completenessLabels = (row) => {
  if (row.status === "PUBLISHED") return [];
  if (!row.has_data) return ["Belum ada data"];
  return [
    row.pending_exams > 0 && `${row.pending_exams} essay belum dinilai`,
    row.not_recorded > 0 && `${row.not_recorded} sesi belum diabsen`,
    row.notes_missing > 0 && `${row.notes_missing} mapel tanpa catatan`,
  ].filter(Boolean);
};

/** Isi konfirmasi "terbitkan semua": berapa terbit, apa yang kurang, berapa dilewati. */
export const publishSummary = (rows) => {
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
