import { describe, expect, it } from "vitest";
import { activityConfirmMessage, formatExamTime, isExamClosed, joinDateTime, reviewNotice, splitDateTime, importScopeChoices, pickImportScope, filterNotSubmitted } from "./exam";

describe("reviewNotice", () => {
  it("menyebut jam buka pembahasan untuk ujian terjadwal", () => {
    expect(reviewNotice({ status: "GRADED", review_locked: true, review_available_at: "2027-03-10 12:00" }))
      .toBe("Kunci dan pembahasan tampil setelah ujian ditutup (10 Mar 2027, 12.00 WIB).");
  });

  it("tanpa jam bila ujian ditutup oleh tentor", () => {
    expect(reviewNotice({ status: "GRADED", review_locked: true, review_available_at: null }))
      .toBe("Kunci dan pembahasan tampil setelah ujian ditutup.");
  });

  it("menunggu penilaian bila essay belum dinilai", () => {
    expect(reviewNotice({ status: "SUBMITTED" }))
      .toBe("Jawaban Anda sudah diterima. Nilai dan pembahasan akan tampil setelah tentor menilai jawaban essay.");
  });

  it("kosong bila pembahasan sudah terbuka", () => {
    expect(reviewNotice({ status: "GRADED", review_locked: false })).toBe("");
  });
});

describe("activityConfirmMessage", () => {
  it("memperingatkan bahwa menutup ujian mengumpulkan jawaban siswa", () => {
    for (const action of ["complete", "cancel"]) {
      expect(activityConfirmMessage({ type: "EXAM" }, action, "menyelesaikan"))
        .toBe("Anda yakin ingin menyelesaikan aktivitas ini? Jawaban siswa yang masih mengerjakan ujian akan langsung dikumpulkan.");
    }
  });

  it("bertanya biasa untuk aktivitas lain", () => {
    expect(activityConfirmMessage({ type: "MATERIAL" }, "complete", "menyelesaikan"))
      .toBe("Anda yakin ingin menyelesaikan aktivitas ini?");
    expect(activityConfirmMessage({ type: "EXAM" }, "start", "memulai"))
      .toBe("Anda yakin ingin memulai aktivitas ini?");
  });
});

describe("isExamClosed", () => {
  const error = (status, message) => ({ response: { status, data: { errors: { answer: [message] } } } });

  it("mengenali penolakan karena ujian sudah dikumpulkan", () => {
    expect(isExamClosed(error(422, "Ujian sudah dikumpulkan."))).toBe(true);
    expect(isExamClosed(error(422, "Waktu ujian sudah habis. Jawaban Anda telah dikumpulkan otomatis."))).toBe(true);
    expect(isExamClosed(error(404, "tidak ada"))).toBe(true);
  });

  it("bukan untuk gangguan jaringan atau isian yang ditolak", () => {
    expect(isExamClosed(new Error("Network Error"))).toBe(false);
    expect(isExamClosed(error(500, "dikumpulkan"))).toBe(false);
    expect(isExamClosed(error(422, "Pilihan jawaban tidak valid."))).toBe(false);
  });
});

describe("formatExamTime", () => {
  it("menampilkan tanggal Indonesia dan jam, dari kedua bentuk kiriman API", () => {
    expect(formatExamTime("2027-03-10 12:05")).toBe("10 Mar 2027, 12.05 WIB");
    expect(formatExamTime("2027-03-10T07:00")).toBe("10 Mar 2027, 07.00 WIB");
  });

  it("tanda '-' bila kosong", () => {
    expect(formatExamTime(null)).toBe("-");
    expect(formatExamTime("")).toBe("-");
  });
});

describe("isian jadwal ujian", () => {
  it("memecah menjadi tanggal dan jam lalu menyatukannya lagi", () => {
    expect(splitDateTime("2027-03-10T07:00")).toEqual({ date: "2027-03-10", time: "07:00" });
    expect(splitDateTime("")).toEqual({ date: "", time: "" });
    expect(joinDateTime({ date: "2027-03-10", time: "07:00" })).toBe("2027-03-10T07:00");
  });

  it("belum lengkap dianggap kosong agar jadwal tidak diam-diam hilang di server", () => {
    expect(joinDateTime({ date: "2027-03-10", time: "" })).toBe("");
    expect(joinDateTime({ date: "", time: "07:00" })).toBe("");
  });
});

const importSubjects = [
  { id: "m5", name: "Matematika", education_level: "SD", education_level_id: "sd5", level_name: "SD Kelas 5" },
  { id: "i5", name: "IPA", education_level: "SD", education_level_id: "sd5", level_name: "SD Kelas 5" },
  { id: "m6", name: "Matematika", education_level: "SD", education_level_id: "sd6", level_name: "SD Kelas 6" },
  { id: "m7", name: "Matematika", education_level: "SMP", education_level_id: "smp7", level_name: "SMP Kelas 7" },
];

describe("importScopeChoices", () => {
  it("mengisi jenjang dan tingkat dari mapel yang dipilih", () => {
    const choices = importScopeChoices(importSubjects, { subject_id: "m5" });

    expect(choices.value).toEqual({ education_level: "SD", education_level_id: "sd5", subject_id: "m5" });
    expect(choices.levels).toEqual(["SD", "SMP"]);
    expect(choices.grades.map((g) => g.id)).toEqual(["sd5", "sd6"]);
    expect(choices.subjects).toEqual([{ id: "m5", name: "Matematika" }, { id: "i5", name: "IPA" }]);
  });

  it("menyebut tingkat pada nama mapel bila tingkat belum dipilih", () => {
    const choices = importScopeChoices(importSubjects, { education_level: "SD" });

    expect(choices.subjects.map((s) => s.name)).toEqual(["Matematika · SD Kelas 5", "IPA · SD Kelas 5", "Matematika · SD Kelas 6"]);
  });
});

describe("pickImportScope", () => {
  const start = { subject_id: "m5" };

  it("mengganti jenjang mengosongkan tingkat dan mapel", () => {
    expect(pickImportScope(importSubjects, start, "education_level", "SMP")).toEqual({ education_level: "SMP", education_level_id: "", subject_id: "" });
  });

  it("mengganti tingkat mengosongkan mapel dan menyesuaikan jenjang", () => {
    expect(pickImportScope(importSubjects, start, "education_level_id", "smp7")).toEqual({ education_level: "SMP", education_level_id: "smp7", subject_id: "" });
  });

  it("memilih semua mapel mempertahankan jenjang dan tingkat", () => {
    expect(pickImportScope(importSubjects, start, "subject_id", "")).toEqual({ education_level: "SD", education_level_id: "sd5", subject_id: "" });
  });

  it("memilih semua tingkat mempertahankan jenjang", () => {
    expect(pickImportScope(importSubjects, start, "education_level_id", "")).toEqual({ education_level: "SD", education_level_id: "", subject_id: "" });
  });
});

describe("daftar belum mengumpulkan", () => {
  const groups = [
    { exam_id: "a", exam_title: "Kuis Pecahan", students: [{ student_name: "Rani" }, { student_name: "Doni" }] },
    { exam_id: "b", exam_title: "Ulangan IPA", students: [{ student_name: "Doni" }] },
  ];

  it("mencari nama siswa atau judul ujian", () => {
    expect(filterNotSubmitted(groups, "")).toEqual(groups);
    expect(filterNotSubmitted(groups, "rani")).toEqual([{ ...groups[0], students: [{ student_name: "Rani" }] }]);
    expect(filterNotSubmitted(groups, "ipa")).toEqual([groups[1]]);
    expect(filterNotSubmitted(groups, "zzz")).toEqual([]);
  });
});
