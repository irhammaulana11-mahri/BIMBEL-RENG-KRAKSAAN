/** Menyaring jenjang di sisi web; cakupan kata kunci sama dengan pencarian di API. */
export function filterLevels(levels, { keyword = "", status = "" } = {}) {
  const term = keyword.trim().toLowerCase();

  return levels.filter((level) => {
    if (status !== "" && Boolean(level.is_active) !== (status === "1")) return false;
    if (!term) return true;

    return [level.level_code, level.display_name, level.education_level].some((value) =>
      String(value ?? "").toLowerCase().includes(term)
    );
  });
}

/** Mengelompokkan per jenjang; urutan kelompok mengikuti urutan data dari API. */
export function groupByJenjang(levels) {
  const groups = new Map();

  for (const level of levels) {
    const jenjang = level.education_level || "-";
    if (!groups.has(jenjang)) groups.set(jenjang, { jenjang, items: [], activeCount: 0 });

    const group = groups.get(jenjang);
    group.items.push(level);
    if (level.is_active) group.activeCount += 1;
  }

  return [...groups.values()];
}

/** Jenjang yang dibuka otomatis: tanpa filter semua tertutup, saat difilter yang cocok terbuka. */
export function openedByFilter(levels, { keyword = "", status = "" } = {}) {
  if (!keyword.trim() && status === "") return new Set();

  return new Set(groupByJenjang(filterLevels(levels, { keyword, status })).map((g) => g.jenjang));
}
