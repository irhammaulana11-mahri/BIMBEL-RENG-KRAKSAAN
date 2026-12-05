import { describe, expect, it } from "vitest";
import { defaultDueDate, paidTotal } from "./billing";

describe("paidTotal", () => {
  // Pembayaran yang di-reversal tetap berstatus CONFIRMED, tetapi bukan uang yang diterima
  it("hanya menghitung pembayaran diterima yang tidak dibatalkan", () => {
    expect(paidTotal([
      { status: "CONFIRMED", total_amount: 100000, reversed: false },
      { status: "CONFIRMED", total_amount: 200000, reversed: true },
      { status: "PENDING", total_amount: 200000 },
      { status: "REJECTED", total_amount: 200000 },
    ])).toBe(100000);
  });
});

describe("defaultDueDate", () => {
  it("memakai tanggal 10 periode bila belum lewat", () => {
    expect(defaultDueDate("2026-12", "2026-12-05")).toBe("2026-12-10");
    expect(defaultDueDate("2026-12", "2026-12-10")).toBe("2026-12-10");
  });

  // Server menolak jatuh tempo sebelum tanggal tagihan (hari ini)
  it("memakai 7 hari dari hari ini bila tanggal 10 sudah lewat", () => {
    expect(defaultDueDate("2026-11", "2026-12-05")).toBe("2026-12-12");
    expect(defaultDueDate("2026-12", "2026-12-28")).toBe("2027-01-04");
  });
});
