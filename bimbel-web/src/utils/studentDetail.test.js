import { describe, expect, it } from "vitest";
import { billingSummary, formatScore, monthAttendanceLabel, monthExamLabel, relationshipLabel, whatsappLink } from "./studentDetail";

describe("relationshipLabel", () => {
  it("menampilkan hubungan dalam bentuk terbaca", () => {
    expect(relationshipLabel("orang_tua")).toBe("Orang Tua");
    expect(relationshipLabel("wali")).toBe("Wali");
    expect(relationshipLabel("")).toBe("Wali Murid");
    expect(relationshipLabel(null)).toBe("Wali Murid");
  });
});

describe("whatsappLink", () => {
  it("mengubah nomor lokal menjadi tautan wa.me berkode 62", () => {
    expect(whatsappLink("0813-3644 2084")).toBe("https://wa.me/6281336442084");
    expect(whatsappLink("+62 813 3644 2084")).toBe("https://wa.me/6281336442084");
  });

  it("tidak membuat tautan bila nomor kosong", () => {
    expect(whatsappLink("")).toBeNull();
    expect(whatsappLink(undefined)).toBeNull();
  });
});

describe("billingSummary", () => {
  it("membedakan belum pernah ditagih, lunas, dan masih ada sisa", () => {
    expect(billingSummary({ total_count: 0, open_count: 0, outstanding: 0 }))
      .toEqual({ value: "Belum ada", hint: "Belum pernah ditagih", due: false });
    expect(billingSummary({ total_count: 3, open_count: 0, outstanding: 0 }))
      .toEqual({ value: "Lunas", hint: "3 tagihan", due: false });
    expect(billingSummary({ total_count: 3, open_count: 2, outstanding: 310800 }))
      .toEqual({ value: "Rp 310.800", hint: "2 tagihan terbuka", due: true });
  });
});

describe("angka bulan ini", () => {
  it("menulis kehadiran bulan berjalan", () => {
    expect(monthAttendanceLabel({ total: 3, hadir: 2, rate: 67 })).toBe("Bulan ini: 67% (2/3)");
    expect(monthAttendanceLabel({ total: 0, hadir: 0, rate: null })).toBe("Bulan ini: belum ada");
  });

  it("menulis nilai bulan berjalan dengan desimal Indonesia", () => {
    expect(monthExamLabel({ count: 2, average: 82.5 })).toBe("Bulan ini: 82,5 (2 ujian)");
    expect(monthExamLabel({ count: 0, average: null })).toBe("Bulan ini: belum ada");
    expect(formatScore(null)).toBe("-");
    expect(formatScore(0)).toBe("0");
  });
});
