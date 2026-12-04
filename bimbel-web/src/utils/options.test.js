import { describe, expect, it } from "vitest";
import { filterOptions } from "./options";

const options = [
  { value: "1", label: "SD Kelas 1" },
  { value: "8", label: "SMP Kelas 8" },
];
const values = (rows) => rows.map((o) => o.value);

describe("filterOptions", () => {
  it("mengembalikan semua pilihan bila kata kunci kosong", () => {
    expect(values(filterOptions(options, "  "))).toEqual(["1", "8"]);
  });

  it("mencocokkan setiap kata tanpa peduli urutan dan huruf besar", () => {
    expect(values(filterOptions(options, "8 smp"))).toEqual(["8"]);
    expect(values(filterOptions(options, "kelas 1"))).toEqual(["1"]);
    expect(filterOptions(options, "sma")).toEqual([]);
  });
});
