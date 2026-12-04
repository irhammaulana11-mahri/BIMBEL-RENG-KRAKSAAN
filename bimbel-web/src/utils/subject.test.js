import { describe, expect, it } from "vitest";
import { buildSubjectTree, filterSubjects, groupByLevel, openedBySubjectFilter, treeKeys } from "./subject";

const level = (id, education_level, grade_level, sort_order) => ({
  id, education_level, grade_level, sort_order, display_name: `${education_level} Kelas ${grade_level}`,
});
const sd1 = level("1", "SD", 1, 1);
const sd2 = level("2", "SD", 2, 2);
const sd5 = level("5", "SD", 5, 5);
const smp7 = level("7", "SMP", 7, 7);
const levels = [smp7, sd1, sd2, sd5];

const subject = (id, code, name, lvl, extra) => ({
  id, code, name, education_level_id: lvl.id, education_level: lvl, is_active: true, curriculums_count: 1, ...extra,
});
const subjects = [
  subject("a", "BIG-SMP-7", "Bahasa Inggris", smp7),
  subject("b", "MTK-SD-5", "Matematika", sd5, { curriculums_count: 0 }),
  subject("c", "IPA-SD-2", "IPA", sd2, { is_active: false }),
];
const none = { keyword: "", status: "", onlyWithoutCurriculum: false };
const ids = (rows) => rows.map((r) => r.id);
const childLabels = (node) => node.children.map((c) => c.label);

describe("filterSubjects", () => {
  it("mencari kode, nama, dan tingkat, disaring status dan kurikulum", () => {
    expect(ids(filterSubjects(subjects, { ...none, keyword: "mtk" }))).toEqual(["b"]);
    expect(ids(filterSubjects(subjects, { ...none, keyword: "inggris" }))).toEqual(["a"]);
    expect(ids(filterSubjects(subjects, { ...none, keyword: "sd kelas 2" }))).toEqual(["c"]);
    expect(ids(filterSubjects(subjects, { ...none, status: "1" }))).toEqual(["a", "b"]);
    expect(ids(filterSubjects(subjects, { ...none, onlyWithoutCurriculum: true }))).toEqual(["b"]);
  });
});

describe("buildSubjectTree", () => {
  it("menyusun jenjang lalu tingkat sesuai urutan, termasuk tingkat tanpa mapel", () => {
    const tree = buildSubjectTree(subjects, levels, none);

    expect(tree.map((n) => n.label)).toEqual(["SD", "SMP"]);
    expect(childLabels(tree[0])).toEqual(["SD Kelas 1", "SD Kelas 2", "SD Kelas 5"]);
    expect(tree[0].children[0].items).toEqual([]);
  });

  it("menghitung mapel, yang aktif, dan yang tanpa kurikulum", () => {
    const [sd] = buildSubjectTree(subjects, levels, none);

    expect([sd.total, sd.activeCount, sd.withoutCurriculum]).toEqual([2, 1, 1]);
    expect(sd.children[2].withoutCurriculum).toBe(1);
  });

  it("menyembunyikan tingkat kosong saat mencari atau menyaring isi", () => {
    const tree = buildSubjectTree(subjects, levels, { ...none, onlyWithoutCurriculum: true });

    expect(tree.map((n) => n.label)).toEqual(["SD"]);
    expect(childLabels(tree[0])).toEqual(["SD Kelas 5"]);
  });

  it("tetap menampilkan mapel pada tingkat yang tidak ada di daftar tingkat aktif", () => {
    const tree = buildSubjectTree(subjects, [sd1], none);

    expect(childLabels(tree[0])).toEqual(["SD Kelas 1", "SD Kelas 2", "SD Kelas 5"]);
    expect(tree.map((n) => n.label)).toEqual(["SD", "SMP"]);
  });
});

describe("openedBySubjectFilter", () => {
  it("tertutup tanpa filter", () => {
    expect(openedBySubjectFilter(subjects, levels, none).size).toBe(0);
  });

  it("membuka jenjang dan tingkat yang cocok saat difilter", () => {
    const opened = openedBySubjectFilter(subjects, levels, { ...none, keyword: "mtk" });

    expect([...opened]).toEqual(treeKeys(buildSubjectTree(subjects, levels, { ...none, keyword: "mtk" })));
    expect(opened.size).toBe(2);
  });
});

describe("groupByLevel", () => {
  it("mengelompokkan per tingkat, berurutan, tanpa tingkat kosong", () => {
    const groups = groupByLevel(subjects);

    expect(groups.map((g) => g.label)).toEqual(["SD Kelas 2", "SD Kelas 5", "SMP Kelas 7"]);
    expect(ids(groups[1].items)).toEqual(["b"]);
  });
});
