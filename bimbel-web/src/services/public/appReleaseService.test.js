import { afterEach, describe, expect, it, vi } from "vitest";
import { getAppRelease, parseRelease } from "./appReleaseService";

const manifest = {
  versi: "0.2.0",
  build: 2,
  tanggal: "2026-12-03T10:00:00+07:00",
  berkas: [
    { nama: "app-0.2.0-armeabi-v7a.apk", arsitektur: "armeabi-v7a", ukuran: 1, sha256: "a" },
    { nama: "app-0.2.0-arm64-v8a.apk", arsitektur: "arm64-v8a", ukuran: 2, sha256: "b", utama: true },
  ],
};

const jawab = (status, body) =>
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body, { status })));

afterEach(() => vi.unstubAllGlobals());

describe("rilis aplikasi", () => {
  it("memilih berkas utama dan membentuk alamat unduhan", () => {
    const rilis = parseRelease(manifest);

    expect(rilis.utama.url).toBe("/apk/app-0.2.0-arm64-v8a.apk");
    expect(rilis.lainnya.map((b) => b.arsitektur)).toEqual(["armeabi-v7a"]);
  });

  it("menolak nama berkas yang bukan APK di folder rilis", () => {
    const jahat = ["../x.apk", "https://contoh.test/x.apk", "x.exe"].map((nama) => ({ nama }));

    expect(parseRelease({ versi: "1", berkas: jahat })).toBeNull();
  });

  it("belum tersedia bila server menjawab 404 atau halaman HTML", async () => {
    jawab(404, "");
    expect(await getAppRelease()).toBeNull();

    jawab(200, "<!doctype html><html></html>");
    expect(await getAppRelease()).toBeNull();
  });

  it("melempar error bila server bermasalah", async () => {
    jawab(502, "");

    await expect(getAppRelease()).rejects.toThrow("502");
  });
});
