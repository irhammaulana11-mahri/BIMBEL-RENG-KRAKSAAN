/** Esc menutup jendela, kecuali sudah dipakai isian di dalamnya (dropdown, pemilih tanggal). */
export const isCloseKey = (event) => event.key === "Escape" && !event.defaultPrevented;
