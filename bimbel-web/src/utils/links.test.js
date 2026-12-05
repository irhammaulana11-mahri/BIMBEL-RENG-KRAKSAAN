import { describe, expect, it } from "vitest";
import { internalLink, notificationTarget } from "./links";

describe("internalLink", () => {
  it.each(["/parent/billing", "/admin/finance?tab=payment"])("menerima alamat dalam aplikasi: %s", (link) => {
    expect(internalLink(link)).toBe(link);
  });

  it.each(["https://contoh.test", "//contoh.test", "/\\contoh.test", "javascript:alert(1)", "parent/billing", "", null, undefined, 5])(
    "menolak: %s",
    (link) => expect(internalLink(link)).toBeNull()
  );
});

describe("notificationTarget", () => {
  it("membuka tab Rapor Semester untuk notifikasi rapor terbit", () => {
    expect(notificationTarget({ kind: "report_published", link: "/parent/grades" })).toBe("/parent/grades?tab=semester");
    expect(notificationTarget({ kind: "report_published", link: "/student/reports" })).toBe("/student/reports?tab=semester");
  });

  it("membiarkan tautan lain dan tetap menolak alamat luar", () => {
    expect(notificationTarget({ kind: "invoice_issued", link: "/parent/billing" })).toBe("/parent/billing");
    expect(notificationTarget({ kind: "report_published", link: "https://contoh.test" })).toBeNull();
    expect(notificationTarget({ kind: "report_published" })).toBeNull();
  });
});
