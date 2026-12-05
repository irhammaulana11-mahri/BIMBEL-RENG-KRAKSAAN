/** Logika menu Modul & Materi (tanpa DOM agar bisa diuji). */

export const hasContent = (m) => Boolean(m?.file_path || m?.video_url || m?.external_url);

/** "PDF" dipakai data lama untuk dokumen. */
export const materialTypeKey = (type) => (type === "PDF" ? "DOCUMENT" : type);

export const subjectOptions = (subjects) =>
  subjects.map((s) => ({ value: String(s.id), label: [s.name, s.education_level_name].filter(Boolean).join(" • ") }));

/** meta paginasi Laravel -> bentuk yang dipakai TablePagination. */
export const toPagination = (meta) => ({
  page: meta?.current_page ?? 1,
  perPage: meta?.per_page ?? 10,
  lastPage: meta?.last_page ?? 1,
  total: meta?.total ?? 0,
  from: meta?.from ?? 0,
  to: meta?.to ?? 0,
});
