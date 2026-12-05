import { afterEach, describe, expect, it, vi } from "vitest";
import { currentPeriod, formatDateId, formatDateTimeId, formatPeriod, formatRupiah, todayDate } from "./format";

afterEach(() => vi.useRealTimers());

describe("format", () => {
  it("rupiah dibulatkan tanpa desimal dan aman untuk nilai kosong", () => {
    expect(formatRupiah(310800)).toBe("Rp 310.800");
    expect(formatRupiah("1500.6")).toBe("Rp 1.501");
    expect(formatRupiah(null)).toBe("Rp 0");
    expect(formatRupiah("abc")).toBe("Rp 0");
  });

  it("tanggal beserta jam, tanpa mengubah jam kiriman API", () => {
    expect(formatDateTimeId("2026-12-04 08:15")).toBe("4 Des 2026 08:15");
    expect(formatDateTimeId(null)).toBe("-");
  });

  it("periode dan tanggal berbahasa Indonesia", () => {
    expect(formatPeriod("2026-10")).toBe("Oktober 2026");
    expect(formatPeriod("")).toBe("-");
    expect(formatDateId("2026-06-19")).toBe("19 Jun 2026");
    expect(formatDateId("bukan-tanggal")).toBe("");
  });

  it("periode dan tanggal hari ini mengikuti waktu perangkat", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 5, 23, 30));
    expect(currentPeriod()).toBe("2026-01");
    expect(todayDate()).toBe("2026-01-05");
  });
});
