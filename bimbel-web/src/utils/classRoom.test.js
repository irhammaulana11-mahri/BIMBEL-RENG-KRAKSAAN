import { describe, expect, it } from "vitest";
import { assignTentor, isFinishedClass, qualifiedTentors } from "./classRoom";

const tentors = [
  { id: "t1", name: "Ana", subjects: [{ id: "mtk" }] },
  { id: "t2", name: "Budi", subjects: [{ id: "ipa" }, { id: "mtk" }] },
];

describe("qualifiedTentors", () => {
  it("hanya tentor yang menguasai mapel tersebut", () => {
    expect(qualifiedTentors(tentors, "ipa").map((t) => t.id)).toEqual(["t2"]);
    expect(qualifiedTentors(tentors, "bing")).toEqual([]);
  });
});

describe("assignTentor", () => {
  const subjects = [
    { subject_id: "mtk", tentor_id: "", tentor_name: "" },
    { subject_id: "ipa", tentor_id: "t2", tentor_name: "Budi" },
  ];

  it("mengubah hanya mapel yang dipilih", () => {
    const result = assignTentor(subjects, "mtk", tentors[0]);

    expect(result[0]).toMatchObject({ tentor_id: "t1", tentor_name: "Ana" });
    expect(result[1]).toEqual(subjects[1]);
  });

  it("mengosongkan tentor bila tidak ada yang dipilih", () => {
    expect(assignTentor(subjects, "ipa", undefined)[1]).toMatchObject({ tentor_id: "", tentor_name: "" });
  });
});

describe("isFinishedClass", () => {
  it("mengenali status kelas yang sudah berakhir", () => {
    expect(isFinishedClass({ status: "SELESAI" })).toBe(true);
    expect(isFinishedClass({ status: "COMPLETED" })).toBe(true);
    expect(isFinishedClass({ status: "ON_PROGRESS" })).toBe(false);
    expect(isFinishedClass({})).toBe(false);
  });
});
