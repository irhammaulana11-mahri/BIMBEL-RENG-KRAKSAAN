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

/** Rencana sesi mingguan per pola, mulai hari yang cocok pertama sejak tanggal mulai. */
export function generateSessions(patterns, startDate) {
  if (!startDate) return [];

  return patterns
    .filter((p) => p.day_of_week !== "" && p.day_of_week != null)
    .flatMap((p) => {
      // Dihitung dalam UTC supaya tanggal tidak bergeser mengikuti zona waktu perangkat
      const date = new Date(`${startDate}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + ((Number(p.day_of_week) - date.getUTCDay() + 7) % 7));

      return Array.from({ length: Number(p.meeting_target) || 0 }, (_, i) => {
        const day = new Date(date);
        day.setUTCDate(day.getUTCDate() + i * 7);
        return {
          id: `${p.subject_id}_${i + 1}`,
          subject_id: p.subject_id,
          subject_name: p.subject_name,
          tentor_id: p.tentor_id,
          tentor_name: p.tentor_name,
          meeting_no: i + 1,
          session_date: day.toISOString().slice(0, 10),
          start_time: p.start_time,
          end_time: p.end_time,
        };
      });
    })
    .sort((a, b) => `${a.session_date}T${a.start_time}`.localeCompare(`${b.session_date}T${b.start_time}`));
}

/** Penanda isian pembentuk sesi: bila berubah, rencana sesi harus dibuat ulang. */
export function sessionsKey(patterns, startDate) {
  return JSON.stringify([startDate, patterns.map((p) => [p.subject_id, p.tentor_id, String(p.day_of_week), p.start_time, p.end_time, p.meeting_target])]);
}

export function deactivatePatternMessage(master, upcoming) {
  const head = `Pola ${master.subject_name} di ${master.class_name} akan dinonaktifkan`;

  return upcoming
    ? `${head} dan ${upcoming} sesi mendatang dibatalkan. Sesi yang dibatalkan tidak kembali saat pola diaktifkan lagi.`
    : `${head}. Tidak ada sesi mendatang yang terdampak.`;
}
