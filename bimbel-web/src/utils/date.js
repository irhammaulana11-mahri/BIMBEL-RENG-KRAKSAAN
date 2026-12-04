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
