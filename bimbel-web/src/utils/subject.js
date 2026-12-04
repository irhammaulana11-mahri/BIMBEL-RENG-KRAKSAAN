const matchStatus = (isActive, status) => status === "" || Boolean(isActive) === (status === "1");

/** Menyaring mapel di sisi web; kata kunci dicocokkan ke kode, nama mapel, dan nama tingkat. */
export function filterSubjects(
  subjects,
  { keyword = "", status = "", onlyWithoutCurriculum = false } = {}
) {
  const term = keyword.trim().toLowerCase();

  return subjects.filter((subject) => {
    if (!matchStatus(subject.is_active, status)) return false;
    if (onlyWithoutCurriculum && subject.curriculums_count) return false;
    if (!term) return true;

    return [subject.code, subject.name, subject.education_level?.display_name].some((value) => String(value ?? "").toLowerCase().includes(term));
  });
}

const compareLevels = (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || (a.grade_level ?? 0) - (b.grade_level ?? 0);

const countOf = (items) => ({
  total: items.length,
  activeCount: items.filter((s) => s.is_active).length,
  withoutCurriculum: items.filter((s) => !s.curriculums_count).length,
});

const isContentFiltered = ({ keyword = "", status = "", onlyWithoutCurriculum = false }) =>
  Boolean(keyword.trim()) || status !== "" || onlyWithoutCurriculum;

/**
 * Menyusun Jenjang -> Tingkat -> Mapel.
 * Tingkat tanpa mapel ikut tampil agar kekosongan terlihat, kecuali saat mencari atau menyaring isi.
 * Kunci berawalan "j:" / "t:" supaya satu Set bisa menyimpan status buka kedua lapis.
 */
export function buildSubjectTree(subjects, levels, filters = {}) {
  const matched = filterSubjects(subjects, filters);
  const byLevel = new Map();

  if (!isContentFiltered(filters)) {
    for (const level of levels) byLevel.set(level.id, { level, items: [] });
  }
  for (const subject of matched) {
    const id = subject.education_level_id || "-";
    if (!byLevel.has(id)) byLevel.set(id, { level: subject.education_level ?? {}, items: [] });
    byLevel.get(id).items.push(subject);
  }

  const tree = new Map();
  for (const [id, { level, items }] of [...byLevel].sort(([, a], [, b]) => compareLevels(a.level, b.level))) {
    const jenjang = level.education_level || "-";
    if (!tree.has(jenjang)) tree.set(jenjang, { key: `j:${jenjang}`, label: jenjang, children: [] });

    const sorted = [...items].sort((a, b) => String(a.name ?? "").localeCompare(String(b.name ?? ""), "id"));
    tree.get(jenjang).children.push({ key: `t:${id}`, label: level.display_name || "-", items: sorted, ...countOf(sorted) });
  }

  return [...tree.values()].map((node) => ({ ...node, ...countOf(node.children.flatMap((c) => c.items)) }));
}

/** Semua kunci buka-tutup pada susunan: tiap jenjang diikuti tingkatnya. */
export const treeKeys = (tree) => tree.flatMap((node) => [node.key, ...node.children.map((c) => c.key)]);

/** Tanpa filter semua tertutup; saat difilter yang cocok terbuka sampai ke mapelnya. */
export function openedBySubjectFilter(subjects, levels, filters) {
  if (!isContentFiltered(filters)) return new Set();

  return new Set(treeKeys(buildSubjectTree(subjects, levels, filters)));
}

/** Daftar datar per tingkat (untuk pemilih mapel), tanpa tingkat kosong. */
export const groupByLevel = (subjects) => buildSubjectTree(subjects, []).flatMap((node) => node.children);
