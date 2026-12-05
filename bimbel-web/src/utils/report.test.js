import { describe, expect, it } from "vitest";
import { generateErrorMessage, hasRecommendation, publishWarning, recommendationDisclaimer } from "./report";

describe("publishWarning", () => {
  it("kosong bila tidak ada yang belum disimpan", () => {
    expect(publishWarning({})).toBe("");
  });

  it("menyebut isian yang belum disimpan", () => {
    expect(publishWarning({ note: true })).toBe(" Perubahan catatan umum yang belum disimpan akan diabaikan.");
    expect(publishWarning({ recommendation: true })).toBe(" Perubahan rekomendasi yang belum disimpan akan diabaikan.");
    expect(publishWarning({ note: true, recommendation: true })).toBe(" Perubahan catatan umum dan rekomendasi yang belum disimpan akan diabaikan.");
  });
});

describe("hasRecommendation", () => {
  it("salah bila tidak ada isi sama sekali", () => {
    expect(hasRecommendation(null)).toBe(false);
    expect(hasRecommendation({ summary: "", strengths: [], parent_tips: [], developmental_note: "" })).toBe(false);
  });

  it("benar bila ada satu isian", () => {
    expect(hasRecommendation({ summary: "", parent_tips: ["Baca 10 menit"] })).toBe(true);
  });
});

describe("recommendationDisclaimer", () => {
  it("menyebut AI hanya bila memang disusun AI", () => {
    expect(recommendationDisclaimer(true)).toContain("bantuan AI");
    expect(recommendationDisclaimer(false)).toBe("Disusun oleh pihak bimbel. Bukan diagnosis psikologis.");
  });
});

describe("generateErrorMessage", () => {
  const late = "Penyusunan memakan waktu lebih lama. Tutup lalu buka kembali detail rapor beberapa menit lagi untuk melihat hasilnya.";

  it("memberi tahu cara melihat hasil bila sambungan habis waktu", () => {
    expect(generateErrorMessage({ code: "ECONNABORTED" })).toBe(late);
    expect(generateErrorMessage({ response: { status: 524 } })).toBe(late);
    expect(generateErrorMessage({ response: { status: 504 } })).toBe(late);
  });

  it("meneruskan pesan API untuk kesalahan lain", () => {
    expect(generateErrorMessage({ response: { status: 422, data: { message: "API key tidak valid." } } })).toBe("API key tidak valid.");
  });
});
