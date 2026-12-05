// Logika tampilan daftar pengajuan Admin (pindah jadwal & lokasi sementara)

const wib = (date, time) => new Date(`${date}T${time}:00+07:00`);
const wibDate = (value) => new Date(value.getTime() + 7 * 3600000).toISOString().slice(0, 10);

/** Satu baris status untuk pengajuan yang menunggu; null bila sudah diputuskan. */
export function requestState(request) {
  if (request.status !== "PENDING") return null;
  if (!request.can_approve) return { tone: "muted", label: "Sesi sudah berlangsung atau selesai" };
  if (request.proposal_passed) return { tone: "warn", label: "Jam usulan sudah lewat, pilih waktu lain" };
  if (request.conflicts?.length) return { tone: "danger", label: "Bentrok", details: request.conflicts };

  return { tone: "ok", label: "Jadwal usulan kosong" };
}

/** Baris status pengajuan lokasi yang menunggu; null bila sudah diputuskan. */
export function locationState(request) {
  if (request.status !== "PENDING") return null;
  if (!request.can_approve) return { tone: "muted", label: "Sesi sudah dimulai atau selesai" };

  const students = request.session?.students_count ?? 0;
  return students > 1 ? { tone: "warn", label: `Berlaku untuk seluruh ${students} siswa kelas` } : { tone: "ok", label: "Lokasi bisa disetujui" };
}

export function distanceLabel(meter) {
  if (meter === null || meter === undefined) return null;

  const distance = meter < 1000 ? `${meter} m` : `${(meter / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} km`;
  return `± ${distance} dari tempat semula`;
}

/** Seberapa dekat sesi yang diajukan pindah. */
export function sessionDue(date, time, now = new Date()) {
  if (!date || !time) return null;

  const left = wib(date, time) - now;
  if (left <= 0) return { label: "Sesi sudah lewat", urgent: false };

  const days = Math.round((Date.parse(date) - Date.parse(wibDate(now))) / 86400000);
  const label = days === 0 ? `Sesi hari ini ${time}` : days === 1 ? `Sesi besok ${time}` : `Sesi ${days} hari lagi`;

  return { label, urgent: left <= 86400000 };
}

/** "YYYY-MM-DD HH:mm" (WIB) menjadi "3 jam lalu". */
export function timeAgo(stamp, now = new Date()) {
  if (!stamp) return "-";

  const [date, time] = stamp.split(" ");
  const minutes = Math.floor((now - wib(date, time)) / 60000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} jam lalu`;

  return `${Math.floor(minutes / 1440)} hari lalu`;
}

export function filterRequests(items, requester = "ALL", keyword = "") {
  const needle = keyword.trim().toLowerCase();

  return items.filter((r) => {
    if (requester !== "ALL" && r.requester_type !== requester) return false;
    if (!needle) return true;

    return [r.requester_name, r.student_name, r.session?.class_name, r.session?.subject_name, r.session?.tentor_name, r.location_name]
      .some((text) => text?.toLowerCase().includes(needle));
  });
}
