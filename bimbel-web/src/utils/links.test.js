import { describe, expect, it } from "vitest";
import { internalLink } from "./links";

describe("internalLink", () => {
  it.each(["/parent/billing", "/admin/finance?tab=payment"])("menerima alamat dalam aplikasi: %s", (link) => {
    expect(internalLink(link)).toBe(link);
  });

  it.each(["https://contoh.test", "//contoh.test", "/\\contoh.test", "javascript:alert(1)", "parent/billing", "", null, undefined, 5])(
    "menolak: %s",
    (link) => expect(internalLink(link)).toBeNull()
  );
});
