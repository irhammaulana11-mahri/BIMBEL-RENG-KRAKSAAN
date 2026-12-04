const text = (value) => (value === null || value === undefined ? "" : String(value));

/** Isian form lokasi; data kosong berarti lokasi baru. */
export function toLocationForm(location) {
  return {
    code: location ? text(location.code) : `LOC${Math.floor(100 + Math.random() * 900)}`,
    location_name: text(location?.location_name),
    address: text(location?.address),
    latitude: text(location?.latitude),
    longitude: text(location?.longitude),
    radius_meter: location ? text(location.radius_meter) : "100",
    description: text(location?.description),
    is_active: location?.is_active ?? true,
  };
}

export const hasPoint = (location) => text(location?.latitude) !== "" && text(location?.longitude) !== "";

/** Pemakaian lokasi untuk tabel dan konfirmasi. */
export function usageSummary(location) {
  const classes = location?.classes_count;
  const schedules = location?.active_schedules_count;
  if (classes === undefined || schedules === undefined) return "-";
  if (!classes && !schedules) return "Belum dipakai";

  return `${classes} kelas · ${schedules} jadwal aktif`;
}

export function deactivateMessage(location) {
  if (!location.classes_count && !location.active_schedules_count) {
    return `Nonaktifkan lokasi "${location.location_name}"?`;
  }

  return `Lokasi "${location.location_name}" masih dipakai ${usageSummary(location)}. Jadwal yang sudah ada tidak ikut berubah. Tetap nonaktifkan?`;
}
