import { describe, expect, it } from "vitest";
import { amountMatch, defaultDueDate, dueLabel, lastRejection, nextInQueue, paidTotal, sortBills } from "./billing";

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

describe("dueLabel", () => {
  const bill = (due_date, status = "UNPAID") => ({ due_date, status });

  it("menyebut keterlambatan atau sisa waktu tagihan yang belum lunas", () => {
    expect(dueLabel(bill("2026-11-10"), "2026-12-05")).toEqual({ text: "Lewat 25 hari", tone: "overdue" });
    expect(dueLabel(bill("2026-12-05"), "2026-12-05")).toEqual({ text: "Jatuh tempo hari ini", tone: "soon" });
    expect(dueLabel(bill("2026-12-08"), "2026-12-05")).toEqual({ text: "Jatuh tempo 3 hari lagi", tone: "soon" });
    expect(dueLabel(bill("2026-12-20", "PARTIAL"), "2026-12-05")).toEqual({ text: "Jatuh tempo 20 Des 2026", tone: "normal" });
  });

  it("hanya menyebut tanggal untuk tagihan yang sudah selesai", () => {
    expect(dueLabel(bill("2026-11-10", "PAID"), "2026-12-05")).toEqual({ text: "Jatuh tempo 10 Nov 2026", tone: "normal" });
  });
});

describe("sortBills", () => {
  it("mendahulukan yang belum lunas, dari yang paling lama jatuh tempo, lalu riwayat terbaru", () => {
    const bills = [
      { id: "lunasLama", status: "PAID", due_date: "2026-09-10" },
      { id: "des", status: "UNPAID", due_date: "2026-12-10" },
      { id: "lunasBaru", status: "PAID", due_date: "2026-10-10" },
      { id: "nov", status: "PARTIAL", due_date: "2026-11-10" },
    ];
    expect(sortBills(bills).map((b) => b.id)).toEqual(["nov", "des", "lunasBaru", "lunasLama"]);
  });
});

describe("lastRejection", () => {
  const rejected = { status: "REJECTED", reject_reason: "Buram" };

  it("memberi alasan bila pengiriman terakhir ditolak dan belum diganti", () => {
    expect(lastRejection({ status: "UNPAID", has_pending_payment: false, payments: [rejected] })).toBe("Buram");
  });

  it("kosong bila sudah ada bukti baru, sudah lunas, atau tidak ditolak", () => {
    expect(lastRejection({ status: "UNPAID", has_pending_payment: true, payments: [rejected] })).toBeNull();
    expect(lastRejection({ status: "PAID", payments: [rejected] })).toBeNull();
    expect(lastRejection({ status: "UNPAID", payments: [{ status: "CONFIRMED" }, rejected] })).toBeNull();
    expect(lastRejection({ status: "UNPAID" })).toBeNull();
  });
});

describe("amountMatch", () => {
  it("membandingkan nominal bukti dengan sisa tagihan", () => {
    expect(amountMatch(200000, 200000)).toEqual({ tone: "match", text: "Sama dengan sisa tagihan" });
    expect(amountMatch(150000, 200000)).toEqual({ tone: "less", text: "Sebagian: kurang Rp 50.000 dari sisa" });
    expect(amountMatch(250000, 200000)).toEqual({ tone: "more", text: "Melebihi sisa Rp 50.000" });
  });

  it("tidak menilai bila sisa tidak diketahui", () => {
    expect(amountMatch(200000, null)).toBeNull();
  });
});

describe("nextInQueue", () => {
  const rows = [{ id: "a", status: "PENDING" }, { id: "b", status: "CONFIRMED" }, { id: "c", status: "PENDING" }];

  it("memberi bukti menunggu berikutnya, berputar ke awal", () => {
    expect(nextInQueue(rows, "a").id).toBe("c");
    expect(nextInQueue(rows, "c").id).toBe("a");
  });

  it("kosong bila tidak ada lagi", () => {
    expect(nextInQueue([rows[0]], "a")).toBeNull();
    expect(nextInQueue(rows, "tidak-ada").id).toBe("a");
  });
});
