import { describe, it, expect } from "vitest";
import { agendaRange, groupByDay, dayHeading, sessionPlace } from "./agenda";

const TODAY = "2026-12-05";

describe("rentang agenda", () => {
  it("Mendatang: hari ini sampai 30 hari ke depan", () => {
    expect(agendaRange("upcoming", "2026-12", TODAY)).toEqual({ from: "2026-12-05", to: "2027-01-04" });
  });
  it("Riwayat: 30 hari sebelum hari ini", () => {
    expect(agendaRange("history", "2026-12", TODAY)).toEqual({ from: "2026-11-05", to: "2026-12-04" });
  });
  it("Per Bulan: seluruh bulan yang dipilih", () => {
    expect(agendaRange("month", "2027-02", TODAY)).toEqual({ from: "2027-02-01", to: "2027-02-28" });
  });
});

describe("pengelompokan per hari", () => {
  const sessions = [
    { id: 1, session_date: "2026-12-03", start_time: "15:00" },
    { id: 2, session_date: "2026-12-04", start_time: "16:00" },
    { id: 3, session_date: "2026-12-04", start_time: "08:00" },
  ];
  const ids = (tab) => groupByDay(sessions, tab).map(([date, items]) => [date, items.map((s) => s.id)]);

  it("urut tanggal lalu jam", () => {
    expect(ids("upcoming")).toEqual([["2026-12-03", [1]], ["2026-12-04", [3, 2]]]);
  });
  it("Riwayat: tanggal terbaru dulu", () => {
    expect(ids("history")).toEqual([["2026-12-04", [3, 2]], ["2026-12-03", [1]]]);
  });
});

describe("judul tanggal", () => {
  it("menandai hari ini, besok, dan kemarin", () => {
    expect(dayHeading("2026-12-05", TODAY)).toBe("Hari ini · Sabtu, 5 Des");
    expect(dayHeading("2026-12-06", TODAY)).toBe("Besok · Minggu, 6 Des");
    expect(dayHeading("2026-12-04", TODAY)).toBe("Kemarin · Jumat, 4 Des");
    expect(dayHeading("2026-12-07", TODAY)).toBe("Senin, 7 Des");
  });
  it("menulis tahun bila berbeda", () => {
    expect(dayHeading("2027-01-04", TODAY)).toBe("Senin, 4 Jan 2027");
  });
});

describe("tempat sesi", () => {
  it("online, gedung + ruang, atau label lokasi dari data tentor", () => {
    expect(sessionPlace({ class_type: "ONLINE", location_name: "x" })).toBe("Online");
    expect(sessionPlace({ class_type: "REGULER", location_name: "Cabang Kraksaan", room_name: "R1" })).toBe("Cabang Kraksaan • R1");
    expect(sessionPlace({ class_type: "REGULER", location: "Cabang Kraksaan • R1" })).toBe("Cabang Kraksaan • R1");
    expect(sessionPlace({ class_type: "REGULER" })).toBe("");
  });
});
