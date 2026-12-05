import { describe, expect, it } from "vitest";
import { fromHm, fromIsoDate, fromYm, toHm, toIsoDate, toYm } from "./date";

describe("konversi tanggal date picker", () => {
  it("membaca YYYY-MM-DD sebagai tanggal lokal tanpa bergeser zona waktu", () => {
    const date = fromIsoDate("1998-03-01");

    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([1998, 2, 1]);
  });

  it("menulis kembali tanggal lokal sebagai YYYY-MM-DD", () => {
    expect(toIsoDate(new Date(1998, 2, 1))).toBe("1998-03-01");
  });

  it("nilai kosong tetap kosong", () => {
    expect(fromIsoDate("")).toBeNull();
    expect(toIsoDate(null)).toBe("");
  });
});

describe("konversi jam 24 jam", () => {
  it("membaca HH:MM (juga dengan detik) dan menulisnya kembali", () => {
    expect(toHm(fromHm("15:00"))).toBe("15:00");
    expect(toHm(fromHm("08:05:00"))).toBe("08:05");
    expect(fromHm("23:45").getHours()).toBe(23);
  });

  it("nilai kosong tetap kosong", () => {
    expect(fromHm("")).toBeNull();
    expect(toHm(null)).toBe("");
  });
});

describe("konversi bulan", () => {
  it("membaca YYYY-MM tanpa bergeser dan menulisnya kembali", () => {
    expect([fromYm("2026-12").getFullYear(), fromYm("2026-12").getMonth()]).toEqual([2026, 11]);
    expect(toYm(new Date(2027, 0, 31))).toBe("2027-01");
    expect(fromYm("")).toBeNull();
    expect(toYm(null)).toBe("");
  });
});
