// Hanya alamat di dalam aplikasi yang boleh dibuka (mis. dari notifikasi).
// Garis miring terbalik ditolak karena browser memperlakukannya seperti "/".
export const internalLink = (link) =>
  typeof link === "string" && link.startsWith("/") && !link.startsWith("//") && !link.includes("\\") ? link : null;
