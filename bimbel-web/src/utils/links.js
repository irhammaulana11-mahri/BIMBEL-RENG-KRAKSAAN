// Hanya alamat di dalam aplikasi yang boleh dibuka (mis. dari notifikasi).
// Garis miring terbalik ditolak karena browser memperlakukannya seperti "/".
export const internalLink = (link) =>
  typeof link === "string" && link.startsWith("/") && !link.startsWith("//") && !link.includes("\\") ? link : null;

// Notifikasi rapor terbit membuka tab Rapor Semester; alamat dari server tidak diubah (dipakai juga Android)
export const notificationTarget = (n) => {
  const link = internalLink(n.link);
  return link && n.kind === "report_published" ? `${link}?tab=semester` : link;
};
