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

/** Isian wizard saat kelas dipilih: hanya mapel yang belum berpola; lokasi kelas reguler ikut terisi. */
export function wizardClassForm(cls) {
  const classType = (cls.class_type || "REGULER").toUpperCase();
  const scheduled = new Set(cls.scheduled_subject_ids || []);

  return {
    class_id: cls.id,
    class_type: classType,
    duration_minutes: cls.duration_minutes || null,
    location_id: classType === "REGULER" ? cls.learning_location_id || "" : "",
    patterns: (cls.class_subjects || [])
      .filter((cs) => !scheduled.has(cs.subject_id))
      .map((cs) => ({
        subject_id: cs.subject_id,
        subject_name: cs.subject_name,
        tentor_id: cs.tentor_id,
        tentor_name: cs.tentor_name,
        needs_tentor: !cs.tentor_id,
        meeting_target: cs.meeting_target || 16,
        day_of_week: "",
        start_time: "",
        end_time: "",
      })),
  };
}

/** Langkah lokasi & tanggal: tanggal mulai belum lewat, lokasi wajib untuk kelas reguler. */
export function locationStepReady(form, today) {
  return Boolean(form.start_date) && form.start_date >= today && (form.class_type !== "REGULER" || Boolean(form.location_id));
}

export function sessionsReady(sessions, today) {
  return sessions.length > 0 && sessions.every((s) => s.session_date >= today);
}

export function deletePatternMessage(master, upcoming) {
  const head = `Pola ${master.subject_name} di ${master.class_name} beserta seluruh sesinya akan dihapus permanen.`;

  return upcoming ? `${head} ${upcoming} sesi mendatang hilang; siswa, orang tua, dan tentor akan diberi tahu.` : head;
}

function addMinutes(time, minutes) {
  if (!time || !minutes) return "";
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + Number(minutes);

  return total < 24 * 60 ? `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}` : "";
}

/** Isian pola di wizard: jam selesai mengikuti durasi kelas selama belum diisi sendiri. */
export function applyPatternTime(pattern, field, value, duration) {
  const next = { ...pattern, [field]: value };
  if (field === "start_time" && (!pattern.end_time || pattern.end_time === addMinutes(pattern.start_time, duration))) {
    next.end_time = addMinutes(value, duration) || pattern.end_time;
  }

  return next;
}

export function patternsReady(patterns) {
  return patterns.length > 0 && patterns.every((p) => p.day_of_week !== "" && p.start_time && p.end_time && p.tentor_id);
}

export function tentorChoices(tentors, subjectId) {
  const matching = tentors.filter((t) => t.subjects?.some((s) => s.id === subjectId));

  return (matching.length ? matching : tentors).map((t) => ({ id: t.id, name: t.user?.name || t.name || t.full_name || "Tentor" }));
}

export function summaryPlace(form, locations) {
  if (form.class_type === "ONLINE") return form.meeting_url || "Link belum diisi";
  if (form.class_type === "PRIVATE") return "Rumah siswa";
  const branch = locations.find((l) => l.id === form.location_id)?.location_name;

  return [branch, form.room_name].filter(Boolean).join(" • ") || "Lokasi belum diatur";
}

export function sessionRange(sessions) {
  const dates = sessions.map((s) => s.session_date).filter(Boolean).sort();

  return dates.length ? `${formatDay(dates[0])} – ${formatDay(dates[dates.length - 1])}` : "-";
}

const JENJANG = ["TK", "SD", "SMP", "SMA", "SMK", "UMUM"];
const rank = (name) => (name === "Lainnya" ? 99 : JENJANG.indexOf(name) + 1 || 50);

/** Pilihan wizard: jenjang -> tingkat -> kelas yang masih perlu dijadwalkan. Yang tanpa kelas tidak ikut. */
export function classTree(classes, levels) {
  const tree = new Map();
  const levelOf = (jenjang, id, name, order) => {
    if (!tree.has(jenjang)) tree.set(jenjang, new Map());
    const rows = tree.get(jenjang);
    if (!rows.has(id)) rows.set(id, { id, name, order, classes: [] });
    return rows.get(id);
  };

  classes.forEach((c) => {
    const master = levels.find((l) => l.id === c.education_level_id);
    const jenjang = master?.education_level || c.education_level || "Lainnya";
    levelOf(jenjang, c.education_level_id || "none", master?.display_name || c.display_name || "Tanpa tingkat", master?.grade_level ?? 999).classes.push(c);
  });

  return [...tree.entries()]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([name, rows]) => ({
      name,
      count: [...rows.values()].reduce((total, level) => total + level.classes.length, 0),
      levels: [...rows.values()]
        .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "id", { numeric: true }))
        .map(({ id, name: label, classes: list }) => ({ id, name: label, classes: list })),
    }));
}

const STATUSES = {
  SCHEDULED: ["Terjadwal", "bg-slate-100 text-slate-700 border-slate-200", "bg-slate-300"],
  PREPARING: ["Persiapan", "bg-sky-50 text-sky-700 border-sky-200", "bg-sky-400"],
  IN_PROGRESS: ["Berlangsung", "bg-blue-100 text-blue-800 border-blue-200", "bg-blue-500"],
  COMPLETED: ["Selesai", "bg-emerald-100 text-emerald-800 border-emerald-200", "bg-emerald-500"],
  RESCHEDULED: ["Dipindah", "bg-amber-100 text-amber-800 border-amber-200", "bg-amber-500"],
  CANCELLED: ["Dibatalkan", "bg-rose-100 text-rose-800 border-rose-200", "bg-rose-500"],
  ACTIVE: ["Aktif", "bg-emerald-100 text-emerald-800 border-emerald-200", "bg-emerald-500"],
  INACTIVE: ["Nonaktif", "bg-slate-100 text-slate-500 border-slate-200", "bg-slate-300"],
};

/** Label, kelas badge, dan warna pita untuk status sesi/pola. */
export function statusInfo(status) {
  const [label, badge, ribbon] = STATUSES[status] || [status || "-", STATUSES.SCHEDULED[1], STATUSES.SCHEDULED[2]];
  return { label, badge, ribbon };
}

// Tanggal sesi berupa YYYY-MM-DD tanpa jam, jadi dihitung dalam UTC agar tidak bergeser
const toDate = (iso) => new Date(`${String(iso).slice(0, 10)}T00:00:00Z`);

export function formatDay(iso, options = { weekday: "short", day: "numeric", month: "short", year: "numeric" }) {
  const date = toDate(iso);
  return /^\d{4}-\d{2}-\d{2}/.test(String(iso)) ? date.toLocaleDateString("id-ID", { ...options, timeZone: "UTC" }) : "-";
}

export function addDays(iso, days) {
  const date = toDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Senin sampai Minggu pada minggu tanggal tersebut. */
export function weekDays(iso) {
  const monday = addDays(iso, -((toDate(iso).getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Parameter daftar sesi untuk pilihan periode di halaman Jadwal. */
export function periodParams(period, today) {
  if (period === "today") return { date_from: today, date_to: today };
  if (period === "week") return { date_from: weekDays(today)[0], date_to: weekDays(today)[6] };
  if (period === "upcoming") return { date_from: today };
  if (period === "history") return { date_to: addDays(today, -1), order: "desc" };
  return {};
}
