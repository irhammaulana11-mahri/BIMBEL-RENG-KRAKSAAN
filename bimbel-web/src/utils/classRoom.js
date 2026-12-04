// Sama dengan ClassRoom::FINISHED_STATUSES di API
const FINISHED_STATUSES = ["SELESAI", "COMPLETED", "ARCHIVED"];

export const isFinishedClass = (item) => FINISHED_STATUSES.includes(item?.status);

export const qualifiedTentors = (tentors, subjectId) =>
  tentors.filter((t) => t.subjects?.some((s) => String(s.id) === String(subjectId)));

/** Menautkan (atau mengosongkan) tentor pada satu mapel saja. */
export const assignTentor = (subjects, subjectId, tentor) =>
  subjects.map((s) =>
    String(s.subject_id) === String(subjectId)
      ? { ...s, tentor_id: tentor?.id ?? "", tentor_name: tentor?.name ?? "" }
      : s
  );
