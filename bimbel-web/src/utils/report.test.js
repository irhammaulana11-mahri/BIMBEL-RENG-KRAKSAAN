import { describe, expect, it } from "vitest";
import {
  applyTemplate, completenessLabels, hasRecommendation, mergeDrafts, publishSummary, publishWarning, recommendationDisclaimer,
  recommendationForm, recommendationPayload, reportDate, templateOverwrites, portalTab, changeFilter, classFilterOptions, attendanceText, averagePercent, recordedSessions } from "./report";

describe("publishWarning", () => {
  it("memperingatkan bila ada perubahan belum disimpan", () => {
    expect(publishWarning(true)).toBe(" Perubahan yang belum disimpan akan diabaikan.");
    expect(publishWarning(false)).toBe("");
  });
});

describe("hasRecommendation", () => {
  it("menganggap isian kosong sebagai tidak ada", () => {
    expect(hasRecommendation(null)).toBe(false);
    expect(hasRecommendation({ summary: "", strengths: [] })).toBe(false);
    expect(hasRecommendation({ summary: "", strengths: ["Teliti"] })).toBe(true);
  });
});

describe("recommendationDisclaimer", () => {
  it("hanya menyebut AI untuk arsip buatan AI", () => {
    expect(recommendationDisclaimer(false)).toBe("Disusun oleh bimbel. Bukan diagnosis psikologis.");
    expect(recommendationDisclaimer(true)).toContain("AI");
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
      .toEqual(["1 essay belum dinilai", "2 sesi belum diabsen", "3 catatan tentor belum diisi"]);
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

describe("publishSummary saat semester berjalan", () => {
  it("menambah peringatan angka dibekukan", () => {
    expect(publishSummary([complete], true))
      .toBe("1 rapor akan diterbitkan. Semester belum berakhir, angka akan dibekukan sampai hari ini.");
  });
});

describe("rekomendasi: form, template", () => {
  const template = {
    learning_recommendations: ["Beri contoh konkret."],
    parent_tips: ["Membaca bersama.", "Jadwal tetap."],
    developmental_note: "Pada usia ini anak umumnya ...",
  };

  it("mengubah daftar menjadi baris dan sebaliknya", () => {
    const form = recommendationForm({ summary: "Baik", strengths: ["Teliti", "Rajin"] });

    expect(form.strengths).toBe("Teliti\nRajin");
    expect(form.parent_tips).toBe("");
    expect(recommendationPayload({ ...form, strengths: " Teliti \n\nRajin " }).strengths).toEqual(["Teliti", "Rajin"]);
  });

  it("mengisi tiga bagian tanpa menyentuh yang lain", () => {
    const form = applyTemplate(recommendationForm({ summary: "Tulisan Admin" }), template);

    expect(form.summary).toBe("Tulisan Admin");
    expect(form.parent_tips).toBe("Membaca bersama.\nJadwal tetap.");
    expect(form.developmental_note).toBe(template.developmental_note);
  });

  it("minta konfirmasi hanya bila ada isian lain yang akan tertimpa", () => {
    expect(templateOverwrites(recommendationForm({ summary: "x" }), template)).toBe(false);
    expect(templateOverwrites(applyTemplate(recommendationForm(null), template), template)).toBe(false);
    expect(templateOverwrites(recommendationForm({ parent_tips: ["Punya Admin"] }), template)).toBe(true);
  });
});

describe("reportDate", () => {
  it("menulis tanggal ringkas berbahasa Indonesia", () => {
    expect(reportDate("2026-12-02")).toBe("2 Des 2026");
    expect(reportDate("2026-12-05 12:15")).toBe("5 Des 2026");
    expect(reportDate(null)).toBe("-");
  });
});

describe("portalTab", () => {
  it("bawaannya rekap bulanan", () => {
    expect(portalTab(null, true)).toBe("recap");
    expect(portalTab("acak", true)).toBe("recap");
    expect(portalTab("semester", false)).toBe("semester");
  });

  it("membuka arsip hanya bila ada isinya", () => {
    expect(portalTab("archive", true)).toBe("archive");
    expect(portalTab("archive", false)).toBe("recap");
  });
});

describe("saringan jenjang, kelas, mata pelajaran", () => {
  const classes = [
    { id: "a", name: "SD REG 02", education_level: "SD", subjects: [{ id: "m", name: "Matematika" }] },
    { id: "b", name: "PRIVATE ZIYAD", education_level: "SMP", subjects: [{ id: "i", name: "IPA" }] },
    { id: "c", name: "Tanpa jenjang", education_level: null, subjects: [] },
  ];
  const filters = { keyword: "an", education_level: "SD", class_id: "a", subject_id: "m", status: "DRAFT" };

  it("menyusun pilihan dari daftar kelas", () => {
    const all = classFilterOptions(classes, { education_level: "", class_id: "" });
    expect(all.levels).toEqual(["SD", "SMP"]);
    expect(all.classes.map((c) => c.id)).toEqual(["a", "b", "c"]);
    expect(all.subjects).toEqual([]);

    const sd = classFilterOptions(classes, { education_level: "SD", class_id: "a" });
    expect(sd.classes.map((c) => c.id)).toEqual(["a"]);
    expect(sd.subjects).toEqual([{ id: "m", name: "Matematika" }]);
  });

  it("mengosongkan pilihan di bawahnya saat pilihan di atasnya berubah", () => {
    expect(changeFilter(filters, "education_level", "SMP")).toEqual({ ...filters, education_level: "SMP", class_id: "", subject_id: "" });
    expect(changeFilter(filters, "class_id", "b")).toEqual({ ...filters, class_id: "b", subject_id: "" });
    expect(changeFilter(filters, "keyword", "bu")).toEqual({ ...filters, keyword: "bu" });
  });
});

describe("kehadiran dan nilai ringkas", () => {
  it("sesi belum dicatat ditulis terpisah, bukan dianggap tidak hadir", () => {
    expect(attendanceText({ hadir: 5, held_sessions: 8, recorded_sessions: 6 })).toBe("Hadir 5 dari 6 sesi • 2 belum dicatat");
    expect(attendanceText({ hadir: 1, held: 2, recorded: 2 })).toBe("Hadir 1 dari 2 sesi");
    expect(attendanceText({ hadir: 0, held: 8, recorded: 0 })).toBe("Absensi belum dicatat (8 sesi)");
    expect(attendanceText({ hadir: 0, held: 0, recorded: 0 })).toBe("Belum ada sesi");
  });

  it("rapor lama tanpa jumlah tercatat memakai jumlah sesi berlangsung", () => {
    expect(recordedSessions({ held_sessions: 4 })).toBe(4);
    expect(recordedSessions({ held_sessions: 4, recorded_sessions: 0 })).toBe(0);
  });

  it("rata-rata nilai dalam persen, hanya yang sudah dinilai", () => {
    expect(averagePercent([
      { status: "GRADED", score: 44, total_score: 50 },
      { status: "GRADED", score: 60, total_score: 100 },
      { status: "SUBMITTED", score: 0, total_score: 50 },
    ])).toBe(74);
    expect(averagePercent([])).toBeNull();
  });
});
