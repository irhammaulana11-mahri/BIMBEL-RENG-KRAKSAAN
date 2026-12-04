import { describe, expect, it } from "vitest";
import { fromIsoDate, toIsoDate } from "./date";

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
