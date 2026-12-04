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

/** Galat validasi Laravel -> { isian: pesan pertama }. */
export function toFieldErrors(error) {
  const errors = error?.response?.data?.errors ?? {};

  return Object.fromEntries(Object.entries(errors).map(([field, messages]) => [field, messages[0]]));
}

// Tanpa i, l, o, O, I, 0, 1 agar mudah dibacakan ke tentor
const PASSWORD_CHARS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generatePassword(length = 10) {
  const random = crypto.getRandomValues(new Uint32Array(length));

  return Array.from(random, (n) => PASSWORD_CHARS[n % PASSWORD_CHARS.length]).join("");
}
