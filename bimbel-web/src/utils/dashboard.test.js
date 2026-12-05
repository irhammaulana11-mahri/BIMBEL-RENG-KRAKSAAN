import { describe, expect, it } from "vitest";
import { actionLabel, dueNote, openActions, sessionWhen, shortRupiah } from "./dashboard";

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

  it("tombol sesuai jenis pekerjaan", () => {
    expect(actionLabel("payments")).toBe("Verifikasi");
    expect(actionLabel("essays")).toBe("Nilai");
    expect(actionLabel("reschedule")).toBe("Tinjau");
    expect(actionLabel("overdue")).toBe("Lihat");
  });

  it("rupiah ringkas untuk sumbu grafik", () => {
    expect(shortRupiah(0)).toBe("Rp0");
    expect(shortRupiah(750)).toBe("Rp750");
    expect(shortRupiah(100000)).toBe("Rp100rb");
    expect(shortRupiah(1500000)).toBe("Rp1,5jt");
    expect(shortRupiah(-200000)).toBe("-Rp200rb");
  });
});
