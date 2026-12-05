import { describe, expect, it } from "vitest";
import {
  barHeight, classChoices, noteSummary, pickRecapRow, scoreChange, shiftPeriod, studentChoices, trendEndPeriod, visibleNoteGroups,
} from "./progress";

describe("periode", () => {
  it("bergeser antar bulan dan tahun", () => {
    expect(shiftPeriod("2026-01", -1)).toBe("2025-12");
    expect(shiftPeriod("2026-12", 1)).toBe("2027-01");
  });

  it("jendela grafik tetap berujung bulan ini selama bulan terpilih masih di dalamnya", () => {
    expect(trendEndPeriod("2026-12", "2026-12")).toBe("2026-12");
    expect(trendEndPeriod("2026-07", "2026-12")).toBe("2026-12");
    expect(trendEndPeriod("2026-06", "2026-12")).toBe("2026-06");
  });
});

describe("batang grafik", () => {
  it("tanpa data tidak digambar, nilai nol tetap terlihat sebagai garis tipis", () => {
    expect(barHeight(null)).toBe(0);
    expect(barHeight(0)).toBe(2);
    expect(barHeight(72)).toBe(72);
    expect(barHeight(130)).toBe(100);
  });
});

describe("selisih nilai", () => {
  it("dibulatkan satu desimal dan kosong bila salah satu tidak ada", () => {
    expect(scoreChange(74, 66)).toBe(8);
    expect(scoreChange(70.2, 72)).toBe(-1.8);
    expect(scoreChange(74, null)).toBeNull();
    expect(scoreChange(null, 66)).toBeNull();
  });
});

const rows = [
  { student_id: "a", student_name: "Ani", class_id: "1", class_name: "5A", has_data: false },
  { student_id: "a", student_name: "Ani", class_id: "2", class_name: "Olimpiade", has_data: true },
  { student_id: "b", student_name: "Bima", class_id: "1", class_name: "5A", has_data: true },
];

describe("pilihan anak dan kelas", () => {
  it("tiap anak dan kelasnya muncul sekali", () => {
    expect(studentChoices(rows)).toEqual([{ id: "a", name: "Ani" }, { id: "b", name: "Bima" }]);
    expect(classChoices(rows, "a")).toEqual([{ id: "1", name: "5A" }, { id: "2", name: "Olimpiade" }]);
  });

  it("memakai pilihan, lalu jatuh ke baris yang ada datanya", () => {
    expect(pickRecapRow(rows, "b", "")).toBe(rows[2]);
    expect(pickRecapRow(rows, "a", "1")).toBe(rows[0]);
    expect(pickRecapRow(rows, "", "")).toBe(rows[1]);
    expect(pickRecapRow(rows, "a", "9")).toBe(rows[1]);
    expect(pickRecapRow([], "a", "1")).toBeNull();
  });
});

const groups = [
  { class_id: "1", subject_id: "m", students: [
    { student_id: "a", note: "Baik", locked: false },
    { student_id: "b", note: null, locked: false },
    { student_id: "c", note: null, locked: true },
  ] },
  { class_id: "2", subject_id: "m", students: [{ student_id: "d", note: "Rajin", locked: false }] },
  { class_id: "3", subject_id: "m", students: [] },
];

describe("catatan tentor", () => {
  it("menghitung catatan terisi dan yang masih bisa diisi", () => {
    expect(noteSummary(groups)).toEqual({ total: 4, filled: 2, empty: 1 });
  });

  it("menyembunyikan kelas tanpa siswa", () => {
    expect(visibleNoteGroups(groups, false).map((g) => g.class_id)).toEqual(["1", "2"]);
  });

  it("saringan belum diisi tidak menyertakan yang terkunci rapor", () => {
    const filtered = visibleNoteGroups(groups, true);
    expect(filtered).toHaveLength(1);
    expect(filtered[0].shown.map((s) => s.student_id)).toEqual(["b"]);
    // Daftar lengkap tetap ada untuk menyimpan ketikan
    expect(filtered[0].students).toHaveLength(3);
  });
});
