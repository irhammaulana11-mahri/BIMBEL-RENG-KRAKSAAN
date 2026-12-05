/** Logika menu Jadwal (tanpa DOM agar bisa diuji). */

/**
 * Baris sesi/pola untuk tabel dan drawer. place_label hanya untuk ditampilkan;
 * room_name tetap nama ruang asli karena dipakai sebagai isian saat mengubah.
 */
export function toScheduleRow(item) {
  const classType = (item.class_type || item.classroom?.class_type || "REGULER").toUpperCase();
  const place = item.location_label
    || { ONLINE: "Online", PRIVATE: "Rumah siswa" }[classType]
    || [item.location?.location_name, item.room_name].filter(Boolean).join(" • ")
    || "Lokasi belum diatur";

  return {
    ...item,
    class_type: classType,
    class_name: item.class_name || item.classroom?.class_name || item.classroom?.name || "-",
    subject_name: item.subject_name || item.subject?.subject_name || item.subject?.name || "-",
    tentor_name: item.tentor_name || item.tentor?.tentor_name || item.tentor?.name || "Belum ditentukan",
    place_label: place,
    start_time: item.start_time?.substring(0, 5),
    end_time: item.end_time?.substring(0, 5),
    session_date: item.session_date ?? item.day_of_week, // pola: dikelompokkan per hari
    status: item.status || (item.is_active ? "ACTIVE" : "INACTIVE"),
  };
}
