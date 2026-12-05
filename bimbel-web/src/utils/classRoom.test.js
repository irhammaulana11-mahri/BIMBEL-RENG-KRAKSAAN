import { describe, expect, it } from "vitest";
import {
  addSubjects, applyPackage, autoAssignTentors, classStatusLabel, classWarnings, filterByName, filterStudents,
  filterTentorRows, selectUpTo, tentorCountLabel, isFinishedClass, mergeById, qualifiedTentors,
  infoStepErrors, stepOfError, studentLimit, toClassForm, toClassPayload, releaseSubjects, restoreSubjects, studentFlag } from "./classRoom";

const levels = [
  { id: "sd1", education_level: "SD" },
  { id: "smp1", education_level: "SMP" },
];

describe("qualifiedTentors", () => {
  it("hanya tentor yang menguasai mapel tersebut", () => {
    const tentors = [{ id: "t1", subjects: [{ id: "mtk" }] }, { id: "t2", subjects: [{ id: "ipa" }] }];

    expect(qualifiedTentors(tentors, "ipa").map((t) => t.id)).toEqual(["t2"]);
  });
});

describe("status kelas", () => {
  it("mengenali status kelas yang sudah berakhir", () => {
    expect(isFinishedClass({ status: "COMPLETED" })).toBe(true);
    expect(isFinishedClass({ status: "ON_PROGRESS" })).toBe(false);
  });

  it("menampilkan status dalam bahasa Indonesia", () => {
    expect(classStatusLabel("ON_PROGRESS")).toBe("Berjalan");
    expect(classStatusLabel(null)).toBe("Berjalan");
    expect(classStatusLabel("SELESAI")).toBe("Selesai");
    expect(classStatusLabel("DRAFT")).toBe("Draf");
    expect(classStatusLabel("ARCHIVED")).toBe("Diarsipkan");
  });
});

describe("toClassForm", () => {
  it("memberi isian awal untuk kelas baru", () => {
    const form = toClassForm(null);

    expect(form.code).toMatch(/^CLS-\d{3}$/);
    expect(form).toMatchObject({ name: "", package_id: "", max_students: "10", is_active: true, subjects: [], student_ids: [] });
  });

  it("membawa mapel, tentor, dan siswa kelas yang ada", () => {
    const form = toClassForm({
      code: "K1", name: "Kelas", class_type: "reguler", max_students: 4, meeting_per_month: 8, duration_minutes: 90,
      class_subjects: [{ subject_id: "mtk", subject_name: "Matematika", tentor_id: null, tentor_name: null, meeting_target: 8 }],
      students: [{ id: "s1" }],
    });

    expect(form).toMatchObject({ class_type: "REGULER", max_students: "4", student_ids: ["s1"] });
    expect(form.subjects).toEqual([{ subject_id: "mtk", subject_name: "Matematika", tentor_id: "", tentor_name: "", meeting_target: 8 }]);
  });
});

describe("applyPackage", () => {
  const form = { ...toClassForm(null), education_level: "SD", education_level_id: "sd1", learning_location_id: "g1" };

  it("mengosongkan tingkat bila jenjang paket berbeda", () => {
    const result = applyPackage(form, { id: "p", class_type: "bimbel", education_level: "SMP", meeting_per_month: 8, duration_minutes: 90 }, levels);

    expect(result).toMatchObject({ package_id: "p", class_type: "REGULER", education_level: "SMP", education_level_id: "", learning_location_id: "g1" });
  });

  it("mempertahankan tingkat sejenjang dan mengosongkan lokasi kelas private", () => {
    const result = applyPackage(form, { id: "p", class_type: "rumah", education_level: "SD" }, levels);

    expect(result).toMatchObject({ class_type: "PRIVATE", education_level_id: "sd1", learning_location_id: "" });
  });
});

describe("toClassPayload", () => {
  it("mengirim nilai kosong sebagai null dan lokasi hanya untuk kelas reguler", () => {
    const payload = toClassPayload({ ...toClassForm(null), class_type: "ONLINE", learning_location_id: "g1", package_id: "", meeting_per_month: "" });

    expect(payload).toMatchObject({ learning_location_id: null, package_id: null, meeting_per_month: null });
  });
});

describe("studentLimit", () => {
  it("membatasi kelas private pada dua siswa", () => {
    expect(studentLimit({ class_type: "PRIVATE", max_students: "10" })).toBe(2);
    expect(studentLimit({ class_type: "REGULER", max_students: "10" })).toBe(10);
    expect(studentLimit({ class_type: "REGULER", max_students: "" })).toBe(Infinity);
  });
});

describe("mergeById", () => {
  it("menambahkan yang sudah terpilih tetapi tidak ada di daftar, tanpa menggandakan", () => {
    expect(mergeById([{ id: "a" }], [{ id: "a" }, { id: "b" }])).toEqual([{ id: "a" }, { id: "b", outside: true }]);
  });
});

describe("stepOfError", () => {
  it("menentukan langkah wizard tempat isian yang salah", () => {
    expect(stepOfError({ "subjects.0.tentor_id": "x" })).toBe(3);
    expect(stepOfError({ "subjects.0.subject_id": "x" })).toBe(2);
    expect(stepOfError({ student_ids: "x" })).toBe(4);
    expect(stepOfError({ code: "x", student_ids: "x" })).toBe(1);
    expect(stepOfError({})).toBeNull();
  });
});

describe("infoStepErrors", () => {
  const filled = { package_id: "p", code: "K1", name: "Kelas", education_level_id: "l", class_type: "REGULER", learning_location_id: "g", max_students: "5" };

  it("lolos bila isian langkah pertama lengkap", () => {
    expect(infoStepErrors(filled, true)).toEqual({});
  });

  it("menunjuk isian wajib yang kosong", () => {
    const errors = infoStepErrors({ ...filled, name: " ", learning_location_id: "", max_students: "" }, true);

    expect(Object.keys(errors)).toEqual(["name", "learning_location_id", "max_students"]);
  });

  it("tidak mewajibkan paket saat mengubah kelas lama, dan lokasi hanya untuk reguler", () => {
    expect(infoStepErrors({ ...filled, package_id: "", class_type: "ONLINE", learning_location_id: "" }, false)).toEqual({});
    expect(infoStepErrors({ ...filled, package_id: "" }, true)).toHaveProperty("package_id");
  });
});

describe("classWarnings", () => {
  it("memperingatkan mapel tanpa tentor dan kelas belum dijadwalkan", () => {
    const overview = { subjects: [{ tentor_name: null }, { tentor_name: "Ana" }], schedules: [] };

    expect(classWarnings(overview)).toEqual(["1 mapel belum punya tentor.", "Kelas belum dijadwalkan."]);
  });

  it("memperingatkan kelas tanpa mapel", () => {
    expect(classWarnings({ subjects: [], schedules: [{}] })).toEqual(["Kelas belum punya mata pelajaran."]);
  });
});

describe("addSubjects", () => {
  it("menambah mapel yang belum dipilih tanpa mengubah yang sudah ada", () => {
    const current = [{ subject_id: "m", subject_name: "Matematika", tentor_id: "t1", tentor_name: "Ana", meeting_target: 4 }];
    const result = addSubjects(current, [{ id: "m", name: "Matematika" }, { id: "i", name: "IPA" }], "8");

    expect(result).toEqual([current[0], { subject_id: "i", subject_name: "IPA", tentor_id: "", tentor_name: "", meeting_target: 8 }]);
  });
});

describe("filterByName", () => {
  it("mencari tanpa membedakan huruf besar", () => {
    const rows = [{ name: "Matematika" }, { name: "IPA" }];

    expect(filterByName(rows, " mate ")).toEqual([rows[0]]);
    expect(filterByName(rows, "")).toEqual(rows);
  });
});

describe("tentorCountLabel", () => {
  it("merangkum jumlah tentor yang menguasai mapel", () => {
    expect(tentorCountLabel(2)).toBe("2 tentor tersedia");
    expect(tentorCountLabel(0)).toBe("Belum ada tentor");
  });
});

const people = [
  { id: "t1", name: "Ana", subjects: [{ id: "m" }] },
  { id: "t2", name: "Budi", subjects: [{ id: "m" }, { id: "i" }] },
];
const picked = [
  { subject_id: "m", subject_name: "Matematika", tentor_id: "", tentor_name: "" },
  { subject_id: "i", subject_name: "IPA", tentor_id: "", tentor_name: "" },
];

describe("autoAssignTentors", () => {
  it("mengisi hanya mapel kosong yang punya tepat satu tentor", () => {
    const result = autoAssignTentors(picked, people);

    expect(result[0]).toEqual(picked[0]);
    expect(result[1]).toMatchObject({ tentor_id: "t2", tentor_name: "Budi" });
  });

  it("tidak menimpa tentor yang sudah dipilih", () => {
    const chosen = [{ ...picked[1], tentor_id: "lama", tentor_name: "Lama" }];

    expect(autoAssignTentors(chosen, people)).toEqual(chosen);
  });
});

describe("filterTentorRows", () => {
  it("mencari pada nama mapel dan nama tentor yang menguasainya", () => {
    expect(filterTentorRows(picked, people, "ipa").map((s) => s.subject_id)).toEqual(["i"]);
    expect(filterTentorRows(picked, people, "ana").map((s) => s.subject_id)).toEqual(["m"]);
    expect(filterTentorRows(picked, people, "")).toEqual(picked);
  });
});

describe("selectUpTo", () => {
  it("menambah pilihan hanya sampai batas kapasitas, tanpa menggandakan", () => {
    const rows = [{ id: "a" }, { id: "b" }, { id: "c" }];

    expect(selectUpTo(["a"], rows, 2)).toEqual(["a", "b"]);
    expect(selectUpTo([], rows, Infinity)).toEqual(["a", "b", "c"]);
    expect(selectUpTo(["x", "y"], rows, 1)).toEqual(["x", "y"]);
  });
});

describe("filterStudents", () => {
  it("mencari pada nama, NIS, dan sekolah", () => {
    const rows = [{ full_name: "Citra", nis: "24001", school_name: "SDN 1" }, { full_name: "Dimas", nis: "24002", school_name: "MI Huda" }];

    expect(filterStudents(rows, "huda")).toEqual([rows[1]]);
    expect(filterStudents(rows, "24001")).toEqual([rows[0]]);
    expect(filterStudents(rows, " ")).toEqual(rows);
  });
});

describe("ganti tingkat", () => {
  const ing = { subject_id: "s1", subject_name: "Bahasa Inggris", tentor_id: "t1" };
  const ipa = { subject_id: "s2", subject_name: "IPA", tentor_id: "" };

  it("melepas mapel yang bukan milik tingkat baru dan mempertahankan yang masih berlaku", () => {
    expect(releaseSubjects([ing, ipa], [], [{ id: "s2" }])).toEqual({ subjects: [ipa], released_subjects: [ing] });
  });

  it("mengembalikan mapel (beserta tentornya) saat kembali ke tingkat semula", () => {
    expect(releaseSubjects([], [ing], [{ id: "s1" }, { id: "s2" }])).toEqual({ subjects: [ing], released_subjects: [] });
  });

  it("menggabungkan lagi yang dilepas tanpa menggandakan pilihan", () => {
    expect(restoreSubjects([ipa], [ing, ipa])).toEqual({ subjects: [ipa, ing], released_subjects: [] });
  });

  it("mencatat tingkat asal pilihan mapel dan tidak mengirimnya ke API", () => {
    const form = toClassForm({ education_level_id: 7 });
    expect(form).toMatchObject({ subjects_level: "7", released_subjects: [] });
    expect(toClassForm(null)).toMatchObject({ subjects_level: "", released_subjects: [] });

    const payload = toClassPayload({ ...form, released_subjects: [ing] });
    expect(payload).not.toHaveProperty("subjects_level");
    expect(payload).not.toHaveProperty("released_subjects");
  });

  it("menandai siswa beda tingkat atau di luar daftar", () => {
    expect(studentFlag({ education_level_id: "a" }, "b")).toBe("Beda tingkat");
    expect(studentFlag({ education_level_id: "a", outside: true }, "b")).toBe("Beda tingkat");
    expect(studentFlag({ outside: true }, "b")).toBe("Di luar daftar");
    expect(studentFlag({ education_level_id: "b" }, "b")).toBeNull();
    expect(studentFlag({}, "b")).toBeNull();
  });
});
