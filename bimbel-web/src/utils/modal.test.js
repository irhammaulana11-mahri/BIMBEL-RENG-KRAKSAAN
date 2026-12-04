import { describe, expect, it } from "vitest";
import { isCloseKey } from "./modal";

describe("isCloseKey", () => {
  it("menutup jendela saat Esc ditekan", () => {
    expect(isCloseKey({ key: "Escape", defaultPrevented: false })).toBe(true);
    expect(isCloseKey({ key: "Enter", defaultPrevented: false })).toBe(false);
  });

  // Dropdown dan pemilih tanggal memakai Esc untuk menutup daftarnya sendiri
  it("mengabaikan Esc yang sudah dipakai isian di dalam jendela", () => {
    expect(isCloseKey({ key: "Escape", defaultPrevented: true })).toBe(false);
  });
});
