// Pilihan yang harus diputuskan admin sengaja kosong agar tidak tersimpan tanpa disadari
export const EMPTY_TENTOR = {
  name: "",
  nik: "",
  birth_date: "",
  gender: "",
  phone: "",
  address: "",
  education: "",
  specialization: "",
  email: "",
  password: "",
  is_active: true,
  selectedSubjects: [],
};

export function buildTentorPayload({ selectedSubjects, ...form }) {
  const payload = { ...form, subject_ids: selectedSubjects.map((s) => s.id) };

  for (const key of ["name", "nik", "phone", "address", "education", "email"]) payload[key] = payload[key].trim();

  return payload;
}

// Tanpa i, l, o, O, I, 0, 1 agar mudah dibacakan ke tentor
const PASSWORD_CHARS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generatePassword(length = 10) {
  const random = crypto.getRandomValues(new Uint32Array(length));

  return Array.from(random, (n) => PASSWORD_CHARS[n % PASSWORD_CHARS.length]).join("");
}

export const SPECIALIZATIONS = [
  { value: "SAINTEK", label: "Saintek (IPA/MTK/Sains)" },
  { value: "SOSHUM", label: "Soshum (IPS/Sosial)" },
  { value: "BAHASA", label: "Bahasa & Literasi" },
  { value: "UMUM", label: "Umum / Semua Jenjang" },
];

/** Isian awal form ubah tentor; data kosong dibiarkan kosong agar admin yang memutuskan. */
export function toTentorEditForm(tentor) {
  return {
    name: tentor.user?.name || tentor.name || "",
    email: tentor.user?.email || tentor.email || "",
    phone: tentor.user?.phone || tentor.phone || "",
    nik: tentor.nik || "",
    gender: tentor.gender || "",
    birth_date: tentor.birth_date?.slice(0, 10) || "",
    joining_date: tentor.joining_date?.slice(0, 10) || "",
    education: tentor.education || "",
    specialization: tentor.specialization || "",
    address: tentor.address || "",
    is_active: tentor.user?.is_active ?? tentor.is_active ?? true,
  };
}
