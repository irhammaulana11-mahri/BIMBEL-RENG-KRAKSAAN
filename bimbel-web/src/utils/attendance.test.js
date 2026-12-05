import { describe, expect, it } from "vitest";
import { countStatuses, hasUnsaved, mergeDraft, periodSummary, recapByChild, sessionState, shortDuration, tentorSummary } from "./attendance";

describe("sessionState", () => {
  const row = (extra) => ({ session_status: "SCHEDULED", is_upcoming: false, ...extra });

  it("membedakan sesi yang lewat tetapi tidak pernah dimulai", () => {
    expect(sessionState(row({})).label).toBe("Belum dimulai");
    expect(sessionState(row({ is_upcoming: true })).label).toBe("Akan datang");
    expect(sessionState(row({ session_status: "IN_PROGRESS" })).label).toBe("Berlangsung");
    expect(sessionState(row({ session_status: "COMPLETED" })).label).toBe("Selesai");
    expect(sessionState(row({ session_status: "CANCELLED" })).label).toBe("Dibatalkan");
  });
});

describe("tentorSummary", () => {
  it("tidak menghitung sesi batal dan sesi mendatang", () => {
    const rows = [
      { session_status: "COMPLETED", attendance_status: "HADIR", late_minutes: 5, teaching_minutes: 90 },
      { session_status: "COMPLETED", attendance_status: "BELUM ABSEN" },
      { session_status: "CANCELLED", attendance_status: "BELUM ABSEN" },
      { session_status: "SCHEDULED", is_upcoming: true, attendance_status: "BELUM ABSEN" },
    ];

    expect(tentorSummary(rows)).toEqual({ held: 2, present: 1, late: 1, missing: 1, minutes: 90 });
  });
});

describe("countStatuses", () => {
  it("menghitung per status dan mengabaikan yang belum diisi", () => {
    expect(countStatuses(["HADIR", "HADIR", "ALPA", null, "BELUM"])).toEqual({ HADIR: 2, IZIN: 0, SAKIT: 0, ALPA: 1, total: 3 });
  });
});

describe("draf absensi", () => {
  const saved = [{ id: "a", attendance_status: "BELUM", note: "" }, { id: "b", attendance_status: "HADIR", note: "" }];

  it("tahu ada perubahan yang belum disimpan", () => {
    expect(hasUnsaved(saved, { a: "BELUM", b: "HADIR" }, { a: "", b: "" })).toBe(false);
    expect(hasUnsaved(saved, { a: "IZIN", b: "HADIR" }, { a: "", b: "" })).toBe(true);
    expect(hasUnsaved(saved, { a: "BELUM", b: "HADIR" }, { a: "sakit", b: "" })).toBe(true);
  });

  it("mempertahankan pilihan yang belum disimpan saat data dimuat ulang", () => {
    const fresh = [{ id: "a", attendance_status: "BELUM", note: "" }, { id: "b", attendance_status: "ALPA", note: "x" }, { id: "c", attendance_status: "HADIR", note: null }];
    const merged = mergeDraft(saved, fresh, { a: "IZIN", b: "HADIR" }, { a: "acara", b: "" });

    // a diubah di layar → dipertahankan; b tidak diubah → ikut data server; c siswa baru
    expect(merged.data).toEqual({ a: "IZIN", b: "ALPA", c: "HADIR" });
    expect(merged.notes).toEqual({ a: "acara", b: "x", c: "" });
  });
});

describe("recapByChild", () => {
  it("merekap kehadiran per anak dan melewati yang belum diabsen", () => {
    const sessions = [
      { children: [{ id: "1", name: "Ani", attendance_status: "HADIR" }, { id: "2", name: "Bayu", attendance_status: null }] },
      { children: [{ id: "1", name: "Ani", attendance_status: "SAKIT" }] },
    ];

    expect(recapByChild(sessions)).toEqual([{ id: "1", name: "Ani", HADIR: 1, IZIN: 0, SAKIT: 1, ALPA: 0, total: 2 }]);
  });
});

describe("shortDuration", () => {
  it("cukup pendek untuk kartu ringkasan", () => {
    expect([shortDuration(0), shortDuration(45), shortDuration(120), shortDuration(90)]).toEqual(["0m", "45m", "2j", "1j 30m"]);
  });
});

describe("periodSummary", () => {
  const row = (extra) => ({ session_status: "COMPLETED", is_upcoming: false, attendance_status: "HADIR", late_minutes: 0, present_count: 0, students_filled: 0, ...extra });

  it("hanya menghitung sesi yang sudah berlangsung dan siswa yang sudah diabsen", () => {
    const rows = [
      row({ present_count: 5, students_filled: 6, late_minutes: 10 }),
      row({ attendance_status: "BELUM ABSEN", present_count: 2, students_filled: 2 }),
      row({ session_status: "CANCELLED", attendance_status: "BELUM ABSEN" }),
      row({ session_status: "SCHEDULED", is_upcoming: true, attendance_status: "BELUM ABSEN" }),
    ];

    expect(periodSummary(rows)).toEqual({
      total: 4, held: 2, cancelled: 1, studentsPresent: 7, studentsFilled: 8, studentRate: 88,
      tentorPresent: 1, lateCount: 1, lateMinutes: 10,
    });
  });

  it("tidak mengarang persentase bila belum ada yang diabsen", () => {
    expect(periodSummary([row({})]).studentRate).toBeNull();
  });
});
