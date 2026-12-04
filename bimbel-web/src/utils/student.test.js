import { describe, expect, it } from "vitest";
import { LEGACY_LEVEL, fromStudentLevel, toStudentLevel } from "./student";

const levels = [
  { id: "tkb", education_level: "TK", grade_level: 2 },
  { id: "sd5", education_level: "SD", grade_level: 5 },
  { id: "sma12", education_level: "SMA", grade_level: 12 },
];

describe("toStudentLevel (isian form -> teks yang dibaca API)", () => {
  it("menggabungkan tingkat dan rombel", () => {
    expect(toStudentLevel(levels, "sd5", "a")).toEqual({ education_level: "SD", grade: "5A" });
    expect(toStudentLevel(levels, "sd5", "")).toEqual({ education_level: "SD", grade: "5" });
    expect(toStudentLevel(levels, "sma12", "IPA")).toEqual({ education_level: "SMA", grade: "12 IPA" });
  });

  it("menulis TK sebagai A/B tanpa rombel", () => {
    expect(toStudentLevel(levels, "tkb", "x")).toEqual({ education_level: "TK", grade: "B" });
  });

  it("mempertahankan teks lama yang tidak punya tingkat di master", () => {
    const student = { education_level: "UMUM", grade: "2" };

    expect(toStudentLevel(levels, LEGACY_LEVEL, "", student)).toEqual({ education_level: "UMUM", grade: "2" });
  });
});

describe("fromStudentLevel (data murid -> isian form)", () => {
  it("memakai education_level_id dan memisahkan rombel", () => {
    expect(fromStudentLevel(levels, { education_level_id: "sd5", education_level: "SD", grade: "5A" })).toEqual({ levelId: "sd5", rombel: "A" });
    expect(fromStudentLevel(levels, { education_level_id: "sma12", grade: "12 IPA" })).toEqual({ levelId: "sma12", rombel: "IPA" });
  });

  it("mencocokkan teks bila id belum ada, termasuk TK B", () => {
    expect(fromStudentLevel(levels, { education_level: "tk", grade: "B" })).toEqual({ levelId: "tkb", rombel: "" });
    expect(fromStudentLevel(levels, { education_level: "SD", grade: "5" })).toEqual({ levelId: "sd5", rombel: "" });
  });

  it("menandai data lama yang tidak cocok, dan kosong bila belum diisi", () => {
    expect(fromStudentLevel(levels, { education_level: "UMUM", grade: "2" })).toEqual({ levelId: LEGACY_LEVEL, rombel: "" });
    expect(fromStudentLevel(levels, { education_level: "", grade: "" })).toEqual({ levelId: "", rombel: "" });
  });
});
