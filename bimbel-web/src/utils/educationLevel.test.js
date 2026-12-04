import { describe, expect, it } from "vitest";
import { filterLevels, groupByJenjang, openedByFilter } from "./educationLevel";

const levels = [
  { id: "1", level_code: "TK-A", education_level: "TK", display_name: "TK Kelas A", is_active: true },
  { id: "2", level_code: "SD-1", education_level: "SD", display_name: "SD Kelas 1", is_active: true },
  { id: "3", level_code: "TK-B", education_level: "TK", display_name: "TK Kelas B", is_active: false },
  { id: "4", level_code: "SMP-1", education_level: "SMP", display_name: "SMP Kelas 7", is_active: true },
];
const ids = (rows) => rows.map((r) => r.id);

describe("groupByJenjang", () => {
  it("mengelompokkan per jenjang dengan urutan kemunculan pertama", () => {
    const groups = groupByJenjang(levels);

    expect(groups.map((g) => g.jenjang)).toEqual(["TK", "SD", "SMP"]);
    expect(ids(groups[0].items)).toEqual(["1", "3"]);
  });

  it("menghitung tingkat aktif tiap jenjang", () => {
    expect(groupByJenjang(levels)[0].activeCount).toBe(1);
  });

  it("memberi nama '-' untuk jenjang kosong", () => {
    expect(groupByJenjang([{ id: "9", education_level: "" }])[0].jenjang).toBe("-");
  });
});

describe("filterLevels", () => {
  it("mengembalikan semua data tanpa filter", () => {
    expect(filterLevels(levels, { keyword: "", status: "" })).toHaveLength(4);
  });

  it("mencari pada kode, nama tampilan, dan jenjang tanpa membedakan huruf besar", () => {
    expect(ids(filterLevels(levels, { keyword: "tk-b" }))).toEqual(["3"]);
    expect(ids(filterLevels(levels, { keyword: " kelas 7 " }))).toEqual(["4"]);
    expect(ids(filterLevels(levels, { keyword: "smp" }))).toEqual(["4"]);
  });

  it("menyaring status aktif dan nonaktif, digabung dengan kata kunci", () => {
    expect(ids(filterLevels(levels, { status: "0" }))).toEqual(["3"]);
    expect(ids(filterLevels(levels, { keyword: "tk", status: "1" }))).toEqual(["1"]);
  });
});

describe("openedByFilter", () => {
  it("menutup semua jenjang bila tidak ada filter", () => {
    expect([...openedByFilter(levels, { keyword: "  ", status: "" })]).toEqual([]);
  });

  it("membuka hanya jenjang yang cocok dengan pencarian atau status", () => {
    expect([...openedByFilter(levels, { keyword: "kelas 7", status: "" })]).toEqual(["SMP"]);
    expect([...openedByFilter(levels, { keyword: "", status: "0" })]).toEqual(["TK"]);
  });
});
