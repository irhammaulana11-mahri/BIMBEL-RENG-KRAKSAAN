/** Logika agenda jadwal yang dipakai portal orang tua, tentor, dan siswa (tanpa DOM agar bisa diuji). */
import { addDays, formatDay } from "./schedule";

export const AGENDA_TABS = [
  { value: "upcoming", label: "Mendatang" },
  { value: "history", label: "Riwayat" },
  { value: "month", label: "Per Bulan" },
];

const AGENDA_DAYS = 30;

export function agendaRange(tab, month, today) {
  if (tab === "upcoming") return { from: today, to: addDays(today, AGENDA_DAYS) };
  if (tab === "history") return { from: addDays(today, -AGENDA_DAYS), to: addDays(today, -1) };
  const [year, m] = month.split("-").map(Number);
  return { from: `${month}-01`, to: `${month}-${String(new Date(Date.UTC(year, m, 0)).getUTCDate()).padStart(2, "0")}` };
}

/** [[tanggal, sesi[]]]: Riwayat dari tanggal terbaru, selebihnya dari terlama; dalam sehari urut jam. */
export function groupByDay(sessions, tab) {
  const days = new Map();
  [...sessions]
    .sort((a, b) => `${a.session_date} ${a.start_time}`.localeCompare(`${b.session_date} ${b.start_time}`))
    .forEach((s) => days.set(s.session_date, [...(days.get(s.session_date) || []), s]));
  const entries = [...days.entries()];
  return tab === "history" ? entries.reverse() : entries;
}

export function dayHeading(date, today) {
  const relative = { [today]: "Hari ini", [addDays(today, 1)]: "Besok", [addDays(today, -1)]: "Kemarin" }[date];
  const options = { weekday: "long", day: "numeric", month: "short" };
  if (date.slice(0, 4) !== today.slice(0, 4)) options.year = "numeric";
  const label = formatDay(date, options);
  return relative ? `${relative} · ${label}` : label;
}

/** Data tentor mengirim `location` yang sudah memuat ruang. */
export function sessionPlace(session) {
  if (String(session.class_type || "").toUpperCase() === "ONLINE") return "Online";
  if (session.location) return session.location;
  return [session.location_name, session.room_name].filter(Boolean).join(" • ");
}
