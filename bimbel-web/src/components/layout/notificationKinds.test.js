import { describe, expect, it } from "vitest";
import { NOTIFICATION_KINDS } from "./notificationKinds";

describe("NOTIFICATION_KINDS", () => {
  const payment = ["invoice_issued", "invoice_due_soon", "invoice_overdue", "invoice_cancelled", "payment_submitted", "payment_approved", "payment_recorded", "payment_rejected", "payment_reversed"];

  it("memberi tiap notifikasi pembayaran ikonnya sendiri", () => {
    expect(payment.filter((kind) => !NOTIFICATION_KINDS[kind])).toEqual([]);
  });

  // Diterima dan ditolak tidak boleh terlihat sama
  it("membedakan pembayaran diterima dan ditolak", () => {
    expect(NOTIFICATION_KINDS.payment_approved.icon).not.toBe(NOTIFICATION_KINDS.payment_rejected.icon);
    expect(NOTIFICATION_KINDS.payment_approved.cls).not.toBe(NOTIFICATION_KINDS.payment_rejected.cls);
  });
});
