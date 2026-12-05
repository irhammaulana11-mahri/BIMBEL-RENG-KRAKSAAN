import { describe, expect, it } from "vitest";
import { dueNote, openActions, sessionWhen } from "./dashboard";

describe("dashboard", () => {
  it("perlu tindakan hanya yang jumlahnya lebih dari nol", () => {
    expect(openActions([{ key: "a", count: 0 }, { key: "b", count: 2 }])).toEqual([{ key: "b", count: 2 }]);
  });

  it("keterangan tagihan dan tombolnya", () => {
    expect(dueNote({ open_invoices_count: 0 })).toBeNull();
    expect(dueNote({ open_invoices_count: 4, overdue_count: 2, pending_proof_count: 1 }))
      .toEqual({ text: "2 dari 4 tagihan lewat jatuh tempo • 1 bukti sedang diperiksa", action: "Bayar", overdue: true });
    expect(dueNote({ open_invoices_count: 1, overdue_count: 0, pending_proof_count: 0 }))
      .toEqual({ text: "1 tagihan belum lunas", action: "Bayar", overdue: false });
    expect(dueNote({ open_invoices_count: 2, overdue_count: 0, pending_proof_count: 2 }))
      .toEqual({ text: "2 bukti sedang diperiksa", action: "Lihat status", overdue: false });
  });

  it("waktu les berikutnya", () => {
    const at = (session_date) => sessionWhen({ session_date, start_time: "15:00" }, "2026-12-05");
    expect(at("2026-12-05")).toBe("Hari ini 15:00");
    expect(at("2026-12-06")).toBe("Besok 15:00");
    expect(at("2026-12-07")).toBe("Sen, 7 Des 15:00");
  });
});
