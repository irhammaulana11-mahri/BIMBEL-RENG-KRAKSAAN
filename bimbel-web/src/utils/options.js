/** Menyaring pilihan dropdown: setiap kata kunci harus ada di label, urutan bebas. */
export function filterOptions(options, query = "") {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);

  return options.filter((option) => words.every((word) => option.label.toLowerCase().includes(word)));
}
