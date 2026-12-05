import { describe, expect, it } from "vitest";
import { isCloseKey, nextFocusIndex, visibleItems } from "./modal";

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

describe("nextFocusIndex", () => {
  it("memutar fokus di dalam dialog", () => {
    expect(nextFocusIndex(2, 3, false)).toBe(0);
    expect(nextFocusIndex(0, 3, true)).toBe(2);
    expect(nextFocusIndex(-1, 3, false)).toBe(0);
    expect(nextFocusIndex(-1, 3, true)).toBe(2);
    expect(nextFocusIndex(0, 0, false)).toBe(-1);
  });
});

describe("visibleItems", () => {
  // Elemen di panel yang disembunyikan (display:none) tidak punya kotak dan tidak bisa difokuskan
  it("membuang elemen tersembunyi", () => {
    const shown = { getClientRects: () => [{}] };
    const hidden = { getClientRects: () => [] };
    expect(visibleItems([hidden, shown, hidden])).toEqual([shown]);
  });
});
