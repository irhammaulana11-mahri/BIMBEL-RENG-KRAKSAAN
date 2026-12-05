import { describe, expect, it } from "vitest";
import { isBlockedShortcut, previewKind, renderScale, watermarkPositions, watermarkText } from "./materialPreview";

describe("previewKind", () => {
  it("mengenali PDF, gambar, video, dan selain itu", () => {
    expect(previewKind("application/pdf")).toBe("pdf");
    expect(previewKind("image/webp")).toBe("image");
    expect(previewKind("video/mp4")).toBe("video");
    expect(previewKind("application/msword")).toBe("other");
    expect(previewKind(undefined)).toBe("other");
  });
});

describe("watermarkText", () => {
  it("memakai akun yang login, bukan isian dari alamat halaman", () => {
    expect(watermarkText({ name: "Citra", email: "citra@x.id" }, "5/12/2026 10.00"))
      .toBe("RENG KRAKSAAN · Citra · citra@x.id · 5/12/2026 10.00");
    expect(watermarkText({ email: "a@x.id" }, "w")).toBe("RENG KRAKSAAN · a@x.id · w");
  });
});

describe("isBlockedShortcut", () => {
  it("memblokir cetak, simpan, salin, lihat sumber, dan pilih semua", () => {
    for (const key of ["p", "S", "c", "u", "a"]) expect(isBlockedShortcut({ key, ctrlKey: true })).toBe(true);
    expect(isBlockedShortcut({ key: "p", metaKey: true })).toBe(true);
  });

  it("membiarkan tombol biasa dan perbesaran", () => {
    expect(isBlockedShortcut({ key: "p" })).toBe(false);
    expect(isBlockedShortcut({ key: "+", ctrlKey: true })).toBe(false);
  });
});

describe("renderScale", () => {
  it("mengisi lebar wadah sampai batas 900px dan membatasi ketajaman", () => {
    expect(renderScale(600, 300, 1)).toBe(0.5);
    expect(renderScale(600, 2000, 1)).toBe(1.5);
    expect(renderScale(600, 600, 3)).toBe(2);
  });
});

describe("watermarkPositions", () => {
  it("mengulang watermark menutupi seluruh halaman", () => {
    const points = watermarkPositions(800, 1200, 400, 200);

    expect(points.length).toBeGreaterThanOrEqual(12);
    expect(Math.max(...points.map((p) => p.y))).toBeGreaterThanOrEqual(1000);
    expect(Math.max(...points.map((p) => p.x))).toBeGreaterThanOrEqual(400);
  });
});
