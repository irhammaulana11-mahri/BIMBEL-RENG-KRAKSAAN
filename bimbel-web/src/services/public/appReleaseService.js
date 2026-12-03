// Rilis aplikasi Android: berkas statis di /apk/ pada domain web (bukan lewat API),
// diterbitkan oleh scripts/publish-apk.sh.
const BASE = "/apk/";
const NAMA_APK = /^[A-Za-z0-9._-]+\.apk$/;

// Kembalikan null bila isi tidak sah, termasuk saat server menjawab dengan index.html (rilis belum ada).
export function parseRelease(data) {
  if (!data || typeof data !== "object" || !data.versi || !Array.isArray(data.berkas)) return null;

  const berkas = data.berkas
    .filter((b) => b && NAMA_APK.test(b.nama ?? ""))
    .map((b) => ({ ...b, url: BASE + b.nama }));
  const utama = berkas.find((b) => b.utama) ?? berkas[0];
  if (!utama) return null;

  return {
    versi: String(data.versi),
    build: data.build,
    tanggal: data.tanggal,
    utama,
    lainnya: berkas.filter((b) => b !== utama),
  };
}

export async function getAppRelease() {
  const res = await fetch(`${BASE}aplikasi.json`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  try {
    return parseRelease(await res.json());
  } catch {
    return null;
  }
}
