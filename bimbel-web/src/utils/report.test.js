import { describe, expect, it } from "vitest";
import {
  completenessLabels, generateErrorMessage, hasRecommendation, mergeDrafts, publishSummary, publishWarning, recommendationDisclaimer,
} from "./report";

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

const complete = { status: "DRAFT", has_data: true, pending_exams: 0, not_recorded: 0, notes_missing: 0 };

describe("completenessLabels", () => {
  it("kosong bila lengkap atau sudah terbit", () => {
    expect(completenessLabels(complete)).toEqual([]);
    expect(completenessLabels({ ...complete, status: "PUBLISHED", pending_exams: 2 })).toEqual([]);
  });

  it("menyebut tiap kekurangan", () => {
    expect(completenessLabels({ ...complete, pending_exams: 1, not_recorded: 2, notes_missing: 3 }))
      .toEqual(["1 essay belum dinilai", "2 sesi belum diabsen", "3 mapel tanpa catatan"]);
  });

  it("hanya menyebut belum ada data bila memang kosong", () => {
    expect(completenessLabels({ ...complete, has_data: false })).toEqual(["Belum ada data"]);
  });
});

describe("publishSummary", () => {
  it("merangkum rapor draft yang akan terbit, kurang, dan dilewati", () => {
    const rows = [
      complete,
      { ...complete, pending_exams: 1, notes_missing: 1 },
      { ...complete, notes_missing: 2, not_recorded: 1 },
      { ...complete, has_data: false },
      { ...complete, status: "PUBLISHED" },
    ];

    expect(publishSummary(rows)).toBe(
      "3 rapor akan diterbitkan. Belum lengkap: 1 menunggu nilai essay, 1 absensi belum dicatat, 2 catatan tentor kurang. 1 tanpa data akan dilewati."
    );
  });

  it("singkat bila semua lengkap", () => {
    expect(publishSummary([complete])).toBe("1 rapor akan diterbitkan.");
  });
});

describe("mergeDrafts", () => {
  const groups = (notes) => [
    { class_id: "c", subject_id: "m", students: [{ student_id: "a", note: notes[0] }] },
    { class_id: "c", subject_id: "i", students: [{ student_id: "a", note: notes[1] }] },
  ];

  it("mempertahankan ketikan kelas lain setelah satu kelas disimpan", () => {
    const drafts = { "c|m": { a: "baru disimpan" }, "c|i": { a: "belum disimpan" } };

    expect(mergeDrafts(drafts, groups(["", ""]), groups(["baru disimpan", ""]), "c|m"))
      .toEqual({ "c|m": { a: "baru disimpan" }, "c|i": { a: "belum disimpan" } });
  });

  it("memakai isi server untuk isian yang tidak diubah", () => {
    const drafts = { "c|m": { a: "" }, "c|i": { a: "" } };

    expect(mergeDrafts(drafts, groups(["", ""]), groups(["", "diisi tentor lain"]), "c|m")["c|i"].a).toBe("diisi tentor lain");
  });
});
