// toISOString() memakai UTC sehingga di WIB tanggalnya mundur sehari; karena itu dipakai komponen lokal
export const fromIsoDate = (value) => {
  if (!value) return null;
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day);
};

export const toIsoDate = (date) => {
  if (!date) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

// Jam 24 jam "HH:MM" <-> Date; hanya jam dan menitnya yang dipakai
export const fromHm = (value) => {
  if (!value) return null;
  const [hour, minute] = value.split(":").map(Number);
  return new Date(2000, 0, 1, hour, minute);
};

export const toHm = (date) => (date ? `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}` : "");

export const fromYm = (value) => (value ? fromIsoDate(`${value}-01`) : null);

export const toYm = (date) => toIsoDate(date).slice(0, 7);
