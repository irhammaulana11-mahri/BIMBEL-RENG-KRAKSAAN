/** Logika menu Modul & Materi (tanpa DOM agar bisa diuji). */

export const hasContent = (m) => Boolean(m?.file_path || m?.video_url || m?.external_url);

/** "PDF" dipakai data lama untuk dokumen. */
export const materialTypeKey = (type) => (type === "PDF" ? "DOCUMENT" : type);

export const subjectOptions = (subjects) =>
  subjects.map((s) => ({ value: String(s.id), label: [s.name, s.education_level_name].filter(Boolean).join(" • ") }));

/** meta paginasi Laravel -> bentuk yang dipakai TablePagination. */
export const toPagination = (meta) => ({
  page: meta?.current_page ?? 1,
  perPage: meta?.per_page ?? 10,
  lastPage: meta?.last_page ?? 1,
  total: meta?.total ?? 0,
  from: meta?.from ?? 0,
  to: meta?.to ?? 0,
});

const FILE_TYPES = ["DOCUMENT", "PDF", "PRESENTATION", "IMAGE"];
const MAX_UPLOAD = 20 * 1024 * 1024; // sama dengan batas API
const text = (value) => (value === null || value === undefined ? "" : String(value));
const isWebUrl = (value) => /^https?:\/\/\S+$/i.test(value.trim());

export const needsFile = (type) => FILE_TYPES.includes(type);

export const toMaterialForm = (material) => ({
  title: material?.title ?? "",
  description: material?.description ?? "",
  file_path: material?.file_path ?? "",
  video_url: material?.video_url ?? "",
  external_url: material?.external_url ?? "",
  duration_minutes: text(material?.duration_minutes),
  sort_order: text(material?.sort_order),
  is_active: Boolean(material?.is_active ?? true),
});

/** saved = materi yang sedang diubah; berkas lama yang tidak diganti tidak diperiksa ulang. */
export function materialErrors(form, type, saved = null) {
  const errors = {};
  if (!form.title.trim()) errors.title = "Judul materi wajib diisi.";

  if (needsFile(type)) {
    const image = type === "IMAGE";
    if (!form.file_path) errors.file_path = "Unggah berkas materi.";
    else if (form.file_path !== saved?.file_path && !(image ? /\.(png|jpe?g|webp)$/i : /\.pdf$/i).test(form.file_path)) {
      errors.file_path = image ? "Jenis Gambar memerlukan berkas gambar." : "Jenis ini memerlukan berkas PDF.";
    }
  }

  const link = { VIDEO: ["video_url", "Alamat video wajib diisi."], LINK: ["external_url", "Tautan wajib diisi."] }[type];
  if (link) {
    const [field, required] = link;
    if (!form[field].trim()) {
      if (!saved?.file_path) errors[field] = required;
    } else if (!isWebUrl(form[field])) errors[field] = "Alamat harus diawali http:// atau https://.";
  }

  for (const field of ["duration_minutes", "sort_order"]) {
    if (form[field] !== "" && !/^[1-9]\d*$/.test(form[field])) errors[field] = "Isi angka bulat minimal 1.";
  }
  return errors;
}

export function toMaterialPayload(form, curriculumId, type, isEdit = false) {
  // Materi baru hanya membawa isi milik jenisnya; sisa pilihan jenis sebelumnya dibuang
  const keep = (value, relevant) => (isEdit || relevant ? value.trim() || null : null);

  return {
    curriculum_id: curriculumId,
    material_type: type,
    title: form.title.trim(),
    description: form.description.trim() || null,
    file_path: keep(form.file_path, needsFile(type)),
    video_url: keep(form.video_url, type === "VIDEO"),
    external_url: keep(form.external_url, type === "LINK"),
    duration_minutes: form.duration_minutes === "" ? null : Number(form.duration_minutes),
    sort_order: form.sort_order === "" ? null : Number(form.sort_order),
    is_active: form.is_active,
  };
}

/** Diperiksa di browser agar tidak menunggu unggahan yang pasti ditolak (termasuk berkas yang diseret). */
export function uploadError(file, accept) {
  const allowed = accept.split(",");
  if (!allowed.some((ext) => file.name.toLowerCase().endsWith(ext))) {
    return `Format berkas harus ${allowed.map((ext) => ext.slice(1).toUpperCase()).join(", ")}.`;
  }
  return file.size > MAX_UPLOAD ? "Ukuran berkas maksimal 20 MB." : "";
}

/** Cara membuka materi: { file: true } lewat penampil terlindungi, { url } di tab baru, atau null. */
export function materialTarget(material) {
  if (!material) return null;
  const { material_type: type, file_path: file, video_url: video, external_url: external } = material;
  const web = (url) => (url && isWebUrl(url) ? { url } : null);

  if (type === "VIDEO" && video) return web(video);
  if (type === "LINK" && external) return web(external);
  return file ? { file: true } : web(video || external);
}

const JENJANG_ORDER = ["TK", "SD", "SMP", "SMA", "SMK"];
const rank = (jenjang) => {
  const index = JENJANG_ORDER.indexOf(jenjang);
  return index === -1 ? JENJANG_ORDER.length : index;
};

export const activeOnly = (rows) => rows.filter((r) => r.is_active !== false);

export const jenjangList = (levels) =>
  [...new Set(activeOnly(levels).map((l) => l.education_level))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));

export const levelsOfJenjang = (levels, jenjang) =>
  activeOnly(levels)
    .filter((l) => l.education_level === jenjang)
    .sort((a, b) => a.display_name.localeCompare(b.display_name, "id", { numeric: true }));

/** Baris ringkasan sebelum disimpan. place: nama tingkat, mapel, bab, jenis (yang tidak diketahui dilewati). */
export function reviewItems(payload, place, fileName = "") {
  const link = payload.video_url || payload.external_url;

  return [
    ["Tingkat", place.level],
    ["Mata pelajaran", place.subject],
    ["Bab", place.chapter],
    ["Jenis", place.type],
    ["Judul", payload.title],
    ["Deskripsi", payload.description || "-"],
    ["Berkas", payload.file_path && (fileName || "Berkas tersimpan")],
    ["Tautan", link],
    ["Estimasi belajar", payload.duration_minutes ? `${payload.duration_minutes} menit` : "-"],
    ["Urutan", payload.sort_order ? String(payload.sort_order) : "Otomatis di akhir"],
    ["Tampil ke siswa", payload.is_active ? "Ya" : "Tidak"],
  ].filter(([, value]) => value).map(([label, value]) => ({ label, value }));
}

/** Keterangan di bawah isian menit; kosong bila belum sampai satu jam. */
export function durationHint(minutes) {
  const total = Number(minutes);
  if (!Number.isInteger(total) || total < 60) return "";
  const rest = total % 60;
  return `= ${Math.floor(total / 60)} jam${rest ? ` ${rest} menit` : ""}`;
}

/** Nama berkas di penyimpanan acak dan nama aslinya tidak dicatat, jadi cukup sebut jenisnya. */
export function savedFileLabel(path) {
  if (/\.pdf$/i.test(path)) return "PDF tersimpan";
  return /\.(png|jpe?g|webp)$/i.test(path) ? "Gambar tersimpan" : "Berkas tersimpan";
}

/** Isian yang berbeda dari materi tersimpan. places: jalur bab lama & baru; fileName: nama berkas yang baru diunggah. */
export function materialChanges(payload, saved, { places = {}, fileName = "" } = {}) {
  const moved = payload.curriculum_id !== saved.curriculum_id;
  const rows = [];
  const add = (label, before, after, show = (v) => v || "-") => {
    if ((before ?? null) !== (after ?? null)) rows.push({ label, from: show(before), to: show(after) });
  };
  const minutes = (v) => (v ? `${v} menit` : "-");

  if (moved) rows.push({ label: "Bab", from: places.from, to: places.to });
  add("Judul", saved.title, payload.title);
  add("Deskripsi", saved.description || null, payload.description);
  if ((saved.file_path || null) !== payload.file_path) {
    rows.push({ label: "Berkas", from: saved.file_path ? "Berkas lama (dihapus)" : "-", to: fileName || "Berkas baru" });
  }
  add("Tautan video", saved.video_url || null, payload.video_url);
  add("Tautan", saved.external_url || null, payload.external_url);
  add("Estimasi belajar", saved.duration_minutes, payload.duration_minutes, minutes);
  // Urutan kosong: tetap yang lama, kecuali pindah bab
  if (moved || payload.sort_order !== null) {
    add("Urutan", saved.sort_order, payload.sort_order, (v) => (v ? String(v) : "Otomatis di akhir"));
  }
  add("Tampil ke siswa", Boolean(saved.is_active ?? true), payload.is_active, (v) => (v ? "Ya" : "Tidak"));
  return rows;
}
