/** Esc menutup jendela, kecuali sudah dipakai isian di dalamnya (dropdown, pemilih tanggal). */
export const isCloseKey = (event) => event.key === "Escape" && !event.defaultPrevented;

/** Tab di dalam dialog berputar: indeks elemen berikutnya, -1 bila tidak ada yang bisa difokuskan. */
export const nextFocusIndex = (current, total, backwards) => {
  if (total === 0) return -1;
  if (current < 0) return backwards ? total - 1 : 0;
  return (current + (backwards ? total - 1 : 1)) % total;
};

/** Elemen yang benar-benar tampil; yang disembunyikan tidak bisa menerima fokus. */
export const visibleItems = (items) => items.filter((el) => el.getClientRects().length > 0);
